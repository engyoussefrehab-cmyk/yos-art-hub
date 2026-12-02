import { useState } from "react";
import { ExternalLink, Link2 } from "lucide-react";
import { PageHeader } from "./editors";
import { inputCls } from "./fields";
import { crmUrl, persistCrmLink } from "./crm-link";

export function CrmPanel({
  href,
  onChange,
}: {
  href: string | null;
  onChange: (link: string | null) => void;
}) {
  const [value, setValue] = useState(href ?? "");
  const [feedback, setFeedback] = useState("");
  const save = (next: string | null) => {
    try {
      persistCrmLink(next);
      onChange(next);
      if (!next) setValue("");
      setFeedback(next ? "تم حفظ رابط الـCRM على المتصفح ده." : "تم حذف الاختصار من المتصفح ده.");
    } catch {
      setFeedback("المتصفح رفض حفظ الإعداد. اسمح بالتخزين المحلي وحاول تاني.");
    }
  };

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="إدارة العملاء"
        description="افتح صفحة الـCRM اللي بتستخدمها من لوحة الإدارة."
        actions={
          href && (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-bold text-white"
            >
              <ExternalLink className="size-4" /> افتح الـCRM
            </a>
          )
        }
      />
      <form
        className="max-w-2xl rounded-2xl border border-border bg-card p-5 sm:p-7"
        onSubmit={(event) => {
          event.preventDefault();
          const link = crmUrl(value);
          if (link) save(link);
          else setFeedback("اكتب رابط HTTPS كامل للصفحة.");
        }}
      >
        <div className="mb-4 flex items-center gap-3">
          <Link2 aria-hidden="true" className="size-5 text-accent" />
          <h2 className="font-display text-xl font-bold">رابط الـCRM</h2>
        </div>
        <label htmlFor="admin-crm-url" className="mb-2 block text-sm font-semibold">
          عنوان صفحة الـCRM
        </label>
        <input
          id="admin-crm-url"
          type="url"
          dir="ltr"
          placeholder="https://"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setFeedback("");
          }}
          className={inputCls}
        />
        <p className="mt-2 text-sm text-muted-foreground">
          الاختصار بيتحفظ على المتصفح ده، ويفتح الصفحة في تبويب جديد بتسجيل الدخول بتاعها.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="submit"
            className="rounded-full bg-ink px-4 py-2.5 text-sm font-bold text-white"
          >
            احفظ الاختصار
          </button>
          {href && (
            <button
              type="button"
              onClick={() => save(null)}
              className="rounded-full border border-border px-4 py-2.5 text-sm font-semibold"
            >
              احذف الاختصار
            </button>
          )}
        </div>
        <p role="status" className="mt-3 text-sm text-muted-foreground">
          {feedback}
        </p>
      </form>
    </div>
  );
}
