import { must, supabase } from "../lib/supabase";
import { useData } from "../lib/useData";
import { Async, Badge, Button, Empty, PageHeader, Table, confirmDelete } from "../ui";

type Review = {
  id: string;
  name: string;
  project: string | null;
  text: string;
  rating: number;
  is_visible: boolean;
  created_at: string;
};

/** Client reviews from yrstudio.art/review. Only approved ones show on the site. */
export function Reviews() {
  const state = useData(() =>
    must(supabase.from("reviews").select("*").order("is_visible").order("created_at", { ascending: false })),
  ) as ReturnType<typeof useData<Review[]>>;

  const setVisible = async (id: string, v: boolean) => {
    await must(supabase.from("reviews").update({ is_visible: v }).eq("id", id));
    state.reload();
  };

  return (
    <>
      <PageHeader title="التقييمات" sub="اعتمد التقييمات الجديدة لعرضها على موقع الاستديو." />
      <Async state={state}>
        {(rows: Review[]) =>
          rows.length === 0 ? (
            <Empty title="لا توجد تقييمات بعد" />
          ) : (
            <Table head={["العميل", "التقييم", "الحالة", ""]}>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="align-top">
                    <div className="font-medium">{r.name}</div>
                    {r.project && <div className="text-xs text-muted">{r.project}</div>}
                    <div className="text-xs text-muted">{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</div>
                  </td>
                  <td className="max-w-lg whitespace-pre-wrap align-top" dir="auto">{r.text}</td>
                  <td className="align-top">
                    {r.is_visible ? <Badge value="completed" label="منشور" /> : <Badge value="draft" label="بانتظار المراجعة" />}
                  </td>
                  <td className="whitespace-nowrap text-end align-top">
                    {r.is_visible ? (
                      <Button small onClick={() => setVisible(r.id, false)}>إخفاء</Button>
                    ) : (
                      <Button small kind="primary" onClick={() => setVisible(r.id, true)}>اعتماد</Button>
                    )}{" "}
                    <Button
                      small
                      kind="danger"
                      onClick={async () => {
                        if (!confirmDelete(`تقييم ${r.name}`)) return;
                        await must(supabase.from("reviews").delete().eq("id", r.id));
                        state.reload();
                      }}
                    >
                      حذف
                    </Button>
                  </td>
                </tr>
              ))}
            </Table>
          )
        }
      </Async>
    </>
  );
}
