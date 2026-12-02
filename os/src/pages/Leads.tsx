import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { must, supabase } from "../lib/supabase";
import { useData } from "../lib/useData";
import { listedStatus, withoutParams } from "../lib/workspaceLinks";
import { CURRENCIES, LEAD_STATUSES, PRIORITIES, SOURCES, clientLabel, date, money, options, today, whatsappLink } from "../lib/format";
import type { Lead, LeadStatus } from "../lib/types";
import { Async, Badge, Button, Card, Empty, Modal, PageHeader, RecordForm, SearchInput, Table, confirmDelete, type FieldDef } from "../ui";
import { clientOptions } from "./Clients";

const leadFields = (clients: { value: string; label: string }[], services: { value: string; label: string }[]): FieldDef[] => [
  { name: "client_id", label: "العميل", type: "select", options: clients, required: true, full: true },
  { name: "date", label: "التاريخ", type: "date", required: true },
  { name: "source", label: "المصدر", type: "select", options: options(SOURCES), required: true },
  { name: "service_id", label: "الخدمة المطلوبة", type: "select", options: services },
  { name: "status", label: "الحالة", type: "select", options: options(LEAD_STATUSES), required: true },
  { name: "budget", label: "الميزانية", type: "number" },
  { name: "currency", label: "العملة", type: "select", options: CURRENCIES.map((c) => ({ value: c, label: c })) },
  { name: "desired_start", label: "موعد البدء المطلوب", type: "date" },
  { name: "priority", label: "الأولوية", type: "select", options: options(PRIORITIES), required: true },
  { name: "next_follow_up", label: "المتابعة التالية", type: "date" },
  { name: "brief", label: "ملخص الطلب", type: "textarea" },
  { name: "notes", label: "الملاحظات", type: "textarea" },
];

// Fast entry for inquiries that arrive in DMs: creates the client and the lead together.
const quickFields = (services: { value: string; label: string }[]): FieldDef[] => [
  { name: "name", label: "اسم العميل", required: true },
  { name: "phone", label: "الهاتف أو واتساب", type: "tel" },
  { name: "brand", label: "العلامة التجارية" },
  { name: "source", label: "مصدر الطلب", type: "select", options: options(SOURCES), required: true },
  { name: "service_id", label: "الخدمة", type: "select", options: services },
  { name: "next_follow_up", label: "موعد المتابعة", type: "date" },
  { name: "brief", label: "ماذا طلب العميل؟", type: "textarea" },
];

const SELECT = "*, clients(name,brand,phone,email), services(name)";

export function Leads() {
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const status = params.get("status") === "all" ? "" : listedStatus(params, LEAD_STATUSES) ?? "open";
  const [source, setSource] = useState<string>("");
  const [view, setView] = useState<"table" | "board">(() => {
    try { return localStorage.getItem("leads-view") === "board" ? "board" : "table"; }
    catch { return "table"; }
  });
  const [form, setForm] = useState<{ mode: "quick" | "full"; lead?: Partial<Lead> } | null>(null);
  const [updating, setUpdating] = useState<Set<string>>(new Set());
  const [statusError, setStatusError] = useState<string | null>(null);

  const state = useData(async () => {
    const [leads, clients, services] = await Promise.all([
      must(supabase.from("leads").select(SELECT).order("date", { ascending: false }).order("created_at", { ascending: false })),
      clientOptions(),
      must(supabase.from("services").select("id,name").order("sort")),
    ]);
    return { leads: leads as Lead[], clients, services: services.map((s) => ({ value: s.id, label: s.name })) };
  });

  useEffect(() => {
    if (!state.data) return;
    const newFor = params.get("new");
    const open = params.get("open");
    const quick = params.get("quick") === "1";
    if (quick) setForm({ mode: "quick" });
    if (newFor) setForm({ mode: "full", lead: { client_id: newFor } });
    if (open) {
      const l = state.data.leads.find((x) => x.id === open);
      if (l) setForm({ mode: "full", lead: l });
    }
    if (newFor || open || quick) {
      setParams(withoutParams(params, "new", "open", "quick"), { replace: true });
    }
  }, [state.data, params, setParams]);

  useEffect(() => {
    try {
      localStorage.setItem("leads-view", view);
    } catch {
      /* ignore */
    }
  }, [view]);

  const close = () => setForm(null);
  const save = async (v: Record<string, unknown>) => {
    const row = { ...v, requested_service: state.data?.services.find((s) => s.value === v.service_id)?.label ?? null };
    if (form?.lead?.id) await must(supabase.from("leads").update(row).eq("id", form.lead.id));
    else await must(supabase.from("leads").insert(row));
    close();
    state.reload();
  };
  const setLeadStatus = async (id: string, s: LeadStatus) => {
    setStatusError(null);
    setUpdating((previous) => new Set(previous).add(id));
    try {
      await must(supabase.from("leads").update({ status: s }).eq("id", id));
      state.setData((d) => d && { ...d, leads: d.leads.map((l) => (l.id === id ? { ...l, status: s } : l)) });
    } catch (error) {
      setStatusError(error instanceof Error ? error.message : "حاول مرة أخرى.");
    } finally {
      setUpdating((previous) => new Set([...previous].filter((item) => item !== id)));
    }
  };

  return (
    <>
      <PageHeader
        title="طلبات العملاء"
        actions={
          <>
            <Button onClick={() => setForm({ mode: "quick" })}>+ إضافة من المحادثات</Button>
            <Button kind="primary" onClick={() => setForm({ mode: "full", lead: {} })}>
              + طلب جديد
            </Button>
          </>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchInput value={q} onChange={setQ} placeholder="ابحث بالعميل أو التفاصيل أو رقم الطلب" />
        <select className="input w-auto" value={status} onChange={(e) => {
          const next = new URLSearchParams(params);
          if (e.target.value === "open") next.delete("status");
          else next.set("status", e.target.value || "all");
          setParams(next, { replace: true });
        }} aria-label="الحالة">
          <option value="open">الطلبات المفتوحة</option>
          <option value="">كل الحالات</option>
          {options(LEAD_STATUSES).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <select className="input w-auto" value={source} onChange={(e) => setSource(e.target.value)} aria-label="المصدر">
          <option value="">كل المصادر</option>
          {options(SOURCES).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <div className="ms-auto flex rounded-full border border-line p-0.5 text-xs">
          {(["table", "board"] as const).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={`rounded-full px-3 py-1 capitalize ${view === v ? "bg-surface-2 text-fg" : "text-muted"}`}>
              {v === "table" ? "جدول" : "لوحة"}
            </button>
          ))}
        </div>
      </div>
      {statusError && <p role="alert" className="mb-4 rounded-lg border border-accent/40 bg-accent/10 p-3 text-sm text-fg">تعذّر تحديث الطلب. {statusError}</p>}

      <Async state={state}>
        {({ leads }) => {
          const term = q.trim().toLowerCase();
          const rows = leads.filter(
            (l) =>
              (status === "open" ? !["won", "lost"].includes(l.status) : !status || l.status === status) &&
              (!source || l.source === source) &&
              (!term || [l.ref, l.brief, l.requested_service, l.clients?.name, l.clients?.brand, l.clients?.phone].some((v) => v?.toLowerCase().includes(term))),
          );
          if (!leads.length)
            return <Empty title="لا توجد طلبات بعد" hint="أضف طلبًا من المحادثات أو شارك رابط نموذج طلب المشروع." action={<Button kind="primary" onClick={() => setForm({ mode: "quick" })}>+ إضافة سريعة</Button>} />;
          if (!rows.length) return <Empty title="لا توجد طلبات مطابقة للفلاتر" />;

          if (view === "board") {
            const cols = (Object.keys(LEAD_STATUSES) as LeadStatus[]).filter((s) => status === "open" ? !["won", "lost"].includes(s) : !status || s === status);
            return (
              <div className="flex gap-3 overflow-x-auto pb-4">
                {cols.map((s) => {
                  const items = rows.filter((l) => l.status === s);
                  return (
                    <div key={s} className="w-64 shrink-0">
                      <div className="mb-2 flex items-center justify-between px-1 text-xs text-muted">
                        <span className="font-medium uppercase tracking-wide">{LEAD_STATUSES[s]}</span>
                        <span>{items.length}</span>
                      </div>
                      <div className="space-y-2">
                        {items.map((l) => (
                          <Card key={l.id} className="p-3 text-sm">
                            <button type="button" className="w-full text-start" onClick={() => setForm({ mode: "full", lead: l })}>
                              <p className="font-medium">{clientLabel(l.clients)}</p>
                              <p className="mt-0.5 text-xs text-muted">
                                {l.ref} · {l.services?.name ?? l.requested_service ?? "—"}
                              </p>
                              {l.next_follow_up && <p className={`mt-1 text-xs ${l.next_follow_up < today() ? "text-accent" : "text-muted"}`}>المتابعة {date(l.next_follow_up)}</p>}
                            </button>
                            <select className="input mt-2 py-1 text-xs" disabled={updating.has(l.id)} value={l.status} onChange={(e) => setLeadStatus(l.id, e.target.value as LeadStatus)} aria-label={`تغيير حالة الطلب ${l.ref}`}>
                              {options(LEAD_STATUSES).map((o) => (
                                <option key={o.value} value={o.value}>
                                  {o.label}
                                </option>
                              ))}
                            </select>
                          </Card>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          }

          return (
            <Table head={["الرقم المرجعي", "العميل", "الخدمة", "المصدر", "الميزانية", "الحالة", "المتابعة", ""]}>
              {rows.map((l) => {
                const wa = whatsappLink(l.clients?.phone);
                return (
                  <tr key={l.id}>
                    <td className="text-muted">
                      {l.ref}
                      <div className="text-xs">{date(l.date)}</div>
                    </td>
                    <td>
                      <Link to={`/clients/${l.client_id}`} className="font-medium hover:text-accent">
                        {l.clients?.name}
                      </Link>
                      {l.clients?.brand && <div className="text-xs text-muted">{l.clients.brand}</div>}
                    </td>
                    <td className="text-muted">{l.services?.name ?? l.requested_service ?? "—"}</td>
                    <td className="text-muted">{SOURCES[l.source]}</td>
                    <td className="text-muted">{money(l.budget, l.currency)}</td>
                    <td>
                      <select className="input w-auto py-1 text-xs" disabled={updating.has(l.id)} value={l.status} onChange={(e) => setLeadStatus(l.id, e.target.value as LeadStatus)} aria-label={`حالة الطلب ${l.ref}`}>
                        {options(LEAD_STATUSES).map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                      {l.priority === "high" && <div className="mt-1"><Badge value="high" label="أولوية عالية" /></div>}
                    </td>
                    <td className={l.next_follow_up && l.next_follow_up < today() ? "text-accent" : "text-muted"}>{date(l.next_follow_up)}</td>
                    <td>
                      <div className="flex justify-end gap-1">
                        {wa && (
                          <a href={wa} target="_blank" rel="noreferrer">
                            <Button small kind="ghost">واتساب</Button>
                          </a>
                        )}
                        <Button small kind="ghost" onClick={() => nav(`/quotations/new?client=${l.client_id}&lead=${l.id}`)}>
                          عرض سعر
                        </Button>
                        <Button small onClick={() => setForm({ mode: "full", lead: l })}>
                          تعديل
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </Table>
          );
        }}
      </Async>

      <Modal open={!!form} onClose={close} title={form?.mode === "quick" ? "إضافة طلب من المحادثات" : form?.lead?.id ? `تعديل الطلب ${form.lead.ref}` : "طلب جديد"} wide>
        {form && state.data && form.mode === "quick" && (
          <RecordForm
            fields={quickFields(state.data.services)}
            initial={{ source: "instagram", next_follow_up: today(1) }}
            submitLabel="حفظ الطلب"
            onCancel={close}
            onSubmit={async (v) => {
              const client = await must(
                supabase.from("clients").insert({ name: v.name, phone: v.phone, brand: v.brand, source: v.source }).select("id").single(),
              );
              await must(
                supabase.from("leads").insert({
                  client_id: client.id,
                  source: v.source,
                  service_id: v.service_id,
                  requested_service: state.data!.services.find((s) => s.value === v.service_id)?.label ?? null,
                  brief: v.brief,
                  next_follow_up: v.next_follow_up,
                }),
              );
              close();
              state.reload();
            }}
          />
        )}
        {form && state.data && form.mode === "full" && (
          <>
            {state.data.clients.length === 0 ? (
              <Empty title="أضف عميلًا أولًا" action={<Button onClick={() => setForm({ mode: "quick" })}>استخدم الإضافة السريعة</Button>} />
            ) : (
              <RecordForm
                fields={leadFields(state.data.clients, state.data.services)}
                initial={{ date: today(), source: "instagram", status: "new_inquiry", priority: "normal", ...(form.lead as Record<string, unknown>) }}
                onCancel={close}
                onSubmit={save}
              />
            )}
            {form.lead?.id && (
              <div className="mt-4 border-t border-line/60 pt-4">
                <Button
                  small
                  kind="danger"
                  onClick={async () => {
                    if (!confirmDelete(`الطلب ${form.lead!.ref}`)) return;
                    await must(supabase.from("leads").delete().eq("id", form.lead!.id!));
                    close();
                    state.reload();
                  }}
                >
                  حذف الطلب
                </Button>
              </div>
            )}
          </>
        )}
      </Modal>
    </>
  );
}
