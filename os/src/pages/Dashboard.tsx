import { Link } from "react-router-dom";
import { must, supabase } from "../lib/supabase";
import { useData } from "../lib/useData";
import { LEAD_STATUSES, SOURCES, clientLabel, date, money, moneyMap, sumByCurrency, today } from "../lib/format";
import type { Currency, FollowUp, Lead, LeadSource, LeadStatus, Project, Quotation } from "../lib/types";
import { balance } from "./Projects";
import { Async, Card, Section } from "../ui";
import { InquiryItem } from "../BriefCard";

/** Every number here is computed from the database — nothing is hard-coded. */
export function Dashboard() {
  const state = useData(async () => {
    const monthStart = today().slice(0, 8) + "01";
    const sixMonthsAgo = (() => {
      const d = new Date();
      d.setDate(1);
      d.setMonth(d.getMonth() - 5);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
    })();
    const [leads, quotes, projects, followUps, payments] = await Promise.all([
      must(supabase.from("leads").select("id,ref,status,source,date,created_at,client_id,requested_service,brief,clients(name,brand,phone,email)").order("created_at", { ascending: false })),
      must(supabase.from("quotations").select("id,ref,status,currency,expiry_date,client_id,clients(name,brand),quotation_totals").eq("status", "sent")),
      must(supabase.from("projects").select("id,ref,name,status,budget,currency,due_date,clients(name,brand),payments(amount,currency)").not("status", "eq", "cancelled")),
      must(supabase.from("follow_ups").select("id,title,due_date,client_id,clients(name,phone)").is("done_at", null).lte("due_date", today()).order("due_date")),
      must(supabase.from("payments").select("amount,currency,paid_on").gte("paid_on", sixMonthsAgo)),
    ]);
    return {
      monthStart,
      leads: leads as unknown as Lead[],
      quotes: quotes as unknown as Quotation[],
      projects: projects as unknown as Project[],
      followUps: followUps as unknown as FollowUp[],
      payments: payments as { amount: number; currency: Currency; paid_on: string }[],
    };
  });

  return (
    <div className="os-dashboard">
      <header className="os-dashboard-hero mb-6 flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="text-sm text-muted"><time dateTime={today()}>{new Date().toLocaleDateString("ar-EG", { weekday: "long", day: "numeric", month: "long" })}</time></p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">لوحة الاستديو</h1>
          <p className="mt-2 text-sm text-muted">تابع العملاء وعروض الأسعار وسير المشاريع من مكان واحد.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link to="/leads?quick=1" className="os-action">+ إضافة طلب سريع</Link>
          <Link to="/quotations/new" className="os-action os-action-primary">+ عرض سعر</Link>
        </div>
      </header>
      <Async state={state}>
        {({ monthStart, leads, quotes, projects, followUps, payments }) => {
          const t = today();
          const weekStart = today(-6);
          const newLeads = leads.filter((l) => l.status === "new_inquiry");
          const recent = [...newLeads, ...leads.filter((l) => !["new_inquiry", "won", "lost"].includes(l.status))];
          const leadsThisWeek = leads.filter((l) => l.date >= weekStart && l.date <= t).length;
          const active = projects.filter((p) => !["completed", "cancelled"].includes(p.status));
          const overdue = followUps.filter((f) => f.due_date < t);
          const dueToday = followUps.filter((f) => f.due_date === t);
          const sortedQuotes = [...quotes].sort((a, b) => (a.expiry_date ?? "9999-12-31").localeCompare(b.expiry_date ?? "9999-12-31"));
          const activeByDeadline = [...active].sort((a, b) => (a.due_date ?? "9999-12-31").localeCompare(b.due_date ?? "9999-12-31"));
          const thisMonth = sumByCurrency(payments.filter((p) => p.paid_on >= monthStart));
          const outstanding = sumByCurrency(
            projects.map((p) => ({ amount: balance(p, p.payments ?? []).outstanding, currency: p.currency })).filter(({ amount }) => amount !== null && amount > 0),
          );
          const awaiting = sumByCurrency(quotes.map((q) => ({ amount: q.quotation_totals?.total ?? null, currency: q.currency })));

          const byStatus = countBy(leads.filter((l) => !["won", "lost"].includes(l.status)), (l) => l.status) as Record<LeadStatus, number>;
          const bySource = countBy(leads.filter((l) => l.date >= today(-30)), (l) => l.source) as Record<LeadSource, number>;
          const months = monthly(payments);

          return (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Kpi to="/leads?status=new_inquiry" label="الطلبات الجديدة" value={String(newLeads.length)} hint={`طلبات آخر ٧ أيام: ${leadsThisWeek}`} accent={newLeads.length > 0} />
                <Kpi to="/follow-ups" label="المتابعات المستحقة" value={String(followUps.length)} hint={overdue.length ? `المتابعات المتأخرة: ${overdue.length}` : "لا توجد متابعات متأخرة"} accent={overdue.length > 0} />
                <Kpi to="/quotations?status=sent" label="عروض بانتظار الرد" value={String(quotes.length)} hint={quotes.length ? moneyMap(awaiting) : "—"} />
                <Kpi to="/projects" label="المشاريع الجارية" value={String(active.length)} hint={`المشاريع المتأخرة: ${active.filter((p) => p.due_date && p.due_date < t).length}`} />
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <Section title="المتابعات المطلوبة" actions={<Link to="/follow-ups" className="os-text-link">كل المتابعات ←</Link>}>
                  {followUps.length ? (
                    <ul className="divide-y divide-line/60">
                      {[...overdue, ...dueToday].slice(0, 6).map((item) => (
                        <QueueItem key={item.id} to={`/follow-ups?open=${encodeURIComponent(item.id)}`} title={item.title} subtitle={item.clients?.name} note={item.due_date < t ? `متأخر · ${date(item.due_date)}` : "مستحق اليوم"} alert={item.due_date < t} />
                      ))}
                    </ul>
                  ) : <p className="text-sm text-muted">لا توجد متابعات مستحقة اليوم.</p>}
                </Section>
                <Section title="عروض بانتظار الرد" actions={<Link to="/quotations?status=sent" className="os-text-link">كل العروض المرسلة ←</Link>}>
                  {sortedQuotes.length ? (
                    <ul className="divide-y divide-line/60">
                      {sortedQuotes.slice(0, 6).map((quote) => (
                        <QueueItem key={quote.id} to={`/quotations/${quote.id}`} title={`${quote.ref} · ${clientLabel(quote.clients)}`} subtitle={money(quote.quotation_totals?.total, quote.currency)} note={quote.expiry_date ? `${quote.expiry_date < t ? "منتهي الصلاحية" : "ينتهي"} · ${date(quote.expiry_date)}` : "بانتظار الرد"} alert={!!quote.expiry_date && quote.expiry_date < t} />
                      ))}
                    </ul>
                  ) : <p className="text-sm text-muted">لا توجد عروض مرسلة بانتظار الرد.</p>}
                </Section>
              </div>

              <Section title={`الطلبات المفتوحة (${recent.length})`} actions={<Link to="/leads" className="os-text-link">كل الطلبات ←</Link>}>
                {recent.length === 0 ? (
                  <p className="text-sm text-muted">لا توجد طلبات بعد.</p>
                ) : (
                  <ul className="space-y-3">
                    {recent.slice(0, 5).map((l) => (
                      <InquiryItem key={l.id} lead={l} />
                    ))}
                  </ul>
                )}
              </Section>

              <div className="grid gap-3 md:grid-cols-2">
                <Card className="p-5">
                  <p className="text-xs text-muted">المبالغ المستلمة هذا الشهر</p>
                  <p className="mt-1 text-2xl font-semibold">{moneyMap(thisMonth)}</p>
                </Card>
                <Card className="p-5">
                  <p className="text-xs text-muted">المبالغ المتبقية على المشاريع</p>
                  <p className={`mt-1 text-2xl font-semibold ${outstanding.size ? "text-warning" : ""}`}>{moneyMap(outstanding)}</p>
                </Card>
              </div>

              <div className="grid gap-5 lg:grid-cols-2">
                <Section title="الطلبات المفتوحة حسب الحالة">
                  <Bars data={Object.entries(LEAD_STATUSES).filter(([k]) => !["won", "lost"].includes(k)).map(([k, label]) => [label, byStatus[k as LeadStatus] ?? 0])} />
                </Section>

                <Section title="مصادر الطلبات خلال آخر ٣٠ يومًا">
                  <Bars data={Object.entries(SOURCES).map(([k, label]) => [label, bySource[k as LeadSource] ?? 0])} />
                </Section>

                <Section title="المبالغ المستلمة خلال آخر ٦ شهور">
                  {months.every((m) => !m.total.size) ? (
                    <p className="text-sm text-muted">لا توجد دفعات مسجّلة بعد.</p>
                  ) : (
                    <ul className="space-y-2 text-sm">
                      {months.map((m) => (
                        <li key={m.key} className="flex justify-between gap-3">
                          <span className="text-muted">{m.label}</span>
                          <span>{moneyMap(m.total)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Section>

                <Section title="المشاريع الجارية" actions={<Link to="/projects" className="text-xs text-muted hover:text-fg">عرض الكل ←</Link>}>
                  {active.length === 0 ? (
                    <p className="text-sm text-muted">لا توجد مشاريع جارية.</p>
                  ) : (
                    <ul className="space-y-2 text-sm">
                      {activeByDeadline.slice(0, 6).map((p) => (
                        <li key={p.id} className="flex justify-between gap-3">
                          <Link to={`/projects/${p.id}`} className="hover:text-accent">
                            {p.name}
                          </Link>
                          <span className={`shrink-0 text-xs ${p.due_date && p.due_date < t ? "text-accent" : "text-muted"}`}>
                            {p.due_date ? `موعد التسليم ${date(p.due_date)}` : money(p.budget, p.currency)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Section>
              </div>
            </div>
          );
        }}
      </Async>
    </div>
  );
}

function QueueItem({ to, title, subtitle, note, alert }: { to: string; title: string; subtitle?: string | null; note: string; alert?: boolean }) {
  return (
    <li>
      <Link to={to} className="os-queue-link">
        <span className="min-w-0"><span className="block font-medium">{title}</span>{subtitle && <span className="mt-1 block text-xs text-muted">{subtitle}</span>}</span>
        <span className={`os-queue-note ${alert ? "text-warning" : "text-muted"}`}>{note}</span>
        <span aria-hidden="true">↗</span>
      </Link>
    </li>
  );
}

function countBy<T>(rows: T[], key: (r: T) => string) {
  const out: Record<string, number> = {};
  for (const r of rows) out[key(r)] = (out[key(r)] ?? 0) + 1;
  return out;
}

function monthly(payments: { amount: number; currency: Currency; paid_on: string }[]) {
  const out: { key: string; label: string; total: Map<Currency, number> }[] = [];
  const d = new Date();
  d.setDate(1);
  for (let i = 0; i < 6; i++) {
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    out.push({
      key,
      label: d.toLocaleDateString("ar-EG", { month: "long", year: "numeric" }),
      total: sumByCurrency(payments.filter((p) => p.paid_on.startsWith(key))),
    });
    d.setMonth(d.getMonth() - 1);
  }
  return out;
}

function Kpi({ to, label, value, hint, accent }: { to: string; label: string; value: string; hint: string; accent?: boolean }) {
  return (
    <Link to={to} className="block rounded-card border border-line/60 bg-surface p-5 transition hover:border-line">
      <p className="text-xs text-muted">{label}</p>
      <p className={`mt-1 text-3xl font-semibold ${accent ? "text-accent" : ""}`}>{value}</p>
      <p className="mt-1 text-xs text-muted">{hint}</p>
    </Link>
  );
}

function Bars({ data }: { data: [string, number][] }) {
  const max = Math.max(1, ...data.map(([, n]) => n));
  if (data.every(([, n]) => n === 0)) return <p className="text-sm text-muted">لا توجد بيانات بعد.</p>;
  return (
    <ul className="space-y-2.5">
      {data.map(([label, n]) => (
        <li key={label} className="grid grid-cols-[8.5rem_1fr_2rem] items-center gap-3 text-sm">
          <span className="truncate text-muted">{label}</span>
          <span className="h-2 overflow-hidden rounded-full bg-surface-2">
            <span className="block h-full rounded-full bg-accent" style={{ width: `${(n / max) * 100}%` }} />
          </span>
          <span className="text-end tabular-nums">{n}</span>
        </li>
      ))}
    </ul>
  );
}
