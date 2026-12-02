import { useState } from "react";
import { must, supabase } from "../lib/supabase";
import { useData } from "../lib/useData";
import { CURRENCIES, money } from "../lib/format";
import type { Service } from "../lib/types";
import { Async, Badge, Button, Empty, Modal, PageHeader, RecordForm, Table, confirmDelete, type FieldDef } from "../ui";

const FIELDS: FieldDef[] = [
  { name: "name", label: "الاسم", required: true, full: true },
  { name: "default_price", label: "السعر الافتراضي", type: "number" },
  { name: "currency", label: "العملة", type: "select", options: CURRENCIES.map((c) => ({ value: c, label: c })), required: true },
  { name: "delivery_days", label: "مدة التسليم المتوقعة بالأيام", type: "number", step: "1" },
  { name: "sort", label: "الترتيب", type: "number", step: "1" },
  { name: "description", label: "الوصف", type: "textarea" },
  { name: "deliverables", label: "التسليمات (بند في كل سطر)", type: "textarea" },
  { name: "active", label: "ظاهرة في نموذج الطلب وعروض الأسعار", type: "checkbox", full: true },
];

export function Services() {
  const [editing, setEditing] = useState<Partial<Service> | null>(null);
  const state = useData(() => must(supabase.from("services").select("*").order("sort").order("name")));

  return (
    <>
      <PageHeader
        title="الخدمات"
        sub="حدّد الأسعار الافتراضية لخدماتك من هنا."
        actions={<Button kind="primary" onClick={() => setEditing({ currency: "USD", active: true })}>+ خدمة جديدة</Button>}
      />
      <Async state={state}>
        {(rows) =>
          rows.length === 0 ? (
            <Empty title="لا توجد خدمات بعد" />
          ) : (
            <Table head={["الخدمة", "السعر الافتراضي", "التسليم", "الحالة", ""]}>
              {rows.map((s) => (
                <tr key={s.id}>
                  <td>
                    <div className="font-medium">{s.name}</div>
                    {s.description && <div className="max-w-md truncate text-xs text-muted">{s.description}</div>}
                  </td>
                  <td className="text-muted">{s.default_price == null ? "غير محدد" : money(s.default_price, s.currency)}</td>
                  <td className="text-muted">{s.delivery_days == null ? "—" : `${s.delivery_days} يوم`}</td>
                  <td>{s.active ? <Badge value="completed" label="نشط" /> : <Badge value="draft" label="مخفية" />}</td>
                  <td className="text-end">
                    <Button small onClick={() => setEditing(s)}>
                      تعديل
                    </Button>
                  </td>
                </tr>
              ))}
            </Table>
          )
        }
      </Async>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? "تعديل الخدمة" : "خدمة جديدة"}>
        {editing && (
          <>
            <RecordForm
              fields={FIELDS}
              initial={editing as Record<string, unknown>}
              onCancel={() => setEditing(null)}
              onSubmit={async (v) => {
                const row = { ...v, sort: v.sort ?? 0 };
                if (editing.id) await must(supabase.from("services").update(row).eq("id", editing.id));
                else await must(supabase.from("services").insert(row));
                setEditing(null);
                state.reload();
              }}
            />
            {editing.id && (
              <Button
                small
                kind="danger"
                className="mt-2"
                onClick={async () => {
                  if (!confirmDelete(editing.name ?? "هذه الخدمة")) return;
                  await must(supabase.from("services").delete().eq("id", editing.id!));
                  setEditing(null);
                  state.reload();
                }}
              >
                حذف الخدمة
              </Button>
            )}
          </>
        )}
      </Modal>
    </>
  );
}
