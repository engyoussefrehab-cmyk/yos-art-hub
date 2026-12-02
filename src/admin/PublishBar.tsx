import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { CheckCircle2, Loader2, RotateCcw, Send, X, XCircle } from "lucide-react";
import { FEATURED_WORK_FILE } from "@/lib/featured-work";
import { HOME_LAYOUT_FILE } from "@/lib/home-layout";
import { COLLECTIONS, SEO_FILE, TEXTS_FILE } from "./schema";
import { inputCls } from "./fields";
import { useAdmin } from "./store";

const LABELS: Record<string, string> = Object.fromEntries([
  [FEATURED_WORK_FILE, "أعمال مختارة"],
  [HOME_LAYOUT_FILE, "تصميم الصفحة الرئيسية"],
  [TEXTS_FILE, "نصوص الموقع"],
  [SEO_FILE, "جوجل والمشاركة"],
  ...COLLECTIONS.map((c) => [c.file, c.title.split(" — ")[0]]),
]);

export function PublishBar() {
  const {
    dirtyPaths,
    conflictedPaths,
    draftsSaved,
    uploads,
    publish,
    publishing,
    deploy,
    discard,
  } = useAdmin();
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const count = dirtyPaths.length;
  const pendingUploads = uploads.length;
  const names = Array.from(new Set(dirtyPaths.map((path) => LABELS[path] ?? path)));

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (pendingUploads > 0 || (count > 0 && !draftsSaved)) {
        e.preventDefault();
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [pendingUploads, count, draftsSaved]);

  const doPublish = async () => {
    setErr(null);
    try {
      await publish(msg.trim() || `تعديل من لوحة التحكم: ${names.join("، ")}`);
      setMsg("");
      setReviewOpen(false);
    } catch (error: unknown) {
      const reason = error instanceof Error ? error.message : String(error);
      if (reason === "conflict")
        setErr(
          "نفس الملفات اتعدّلت من مكان تاني. مسودتك لسه موجودة. راجع النسخة الأحدث قبل ما تنشرها.",
        );
      else if (reason === "branch-changed")
        setErr(
          "وصل تحديث جديد للموقع أثناء النشر. تعديلاتك لسه موجودة. حاول النشر تاني عشان اللوحة تراجع أحدث نسخة.",
        );
      else if (reason === "nothing") setErr("مفيش تعديلات للنشر.");
      else setErr(`النشر فشل: ${reason}`);
    }
  };

  if (count === 0 && !deploy) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-50 px-3 pb-3 sm:px-6 sm:pb-6">
      <div className="mx-auto max-w-3xl rounded-2xl border border-border bg-card p-3 shadow-lg sm:p-4">
        {count > 0 && (
          <Dialog.Root
            open={reviewOpen}
            onOpenChange={(open) => {
              if (!publishing) {
                setReviewOpen(open);
                setConfirmDiscard(false);
              }
            }}
          >
            <div className="flex items-center justify-between gap-3">
              <p className="min-w-0 text-sm font-semibold">
                <span className="me-2 inline-block size-2 rounded-full bg-amber-600" /> تعديلات غير
                منشورة <span className="text-muted-foreground">({count})</span>
              </p>
              <Dialog.Trigger className="shrink-0 rounded-full bg-accent px-4 py-2.5 text-sm font-bold">
                راجع وانشر
              </Dialog.Trigger>
            </div>
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 z-[90] bg-black/45" />
              <Dialog.Content
                dir="rtl"
                className="admin-surface admin-panel admin-publish-dialog fixed z-[91] -translate-x-1/2 -translate-y-1/2 rounded-3xl border border-border p-5 shadow-xl sm:p-7"
              >
                <div className="flex items-center justify-between gap-4">
                  <Dialog.Title className="font-display text-2xl font-bold">
                    مراجعة التعديلات
                  </Dialog.Title>
                  <Dialog.Close
                    disabled={publishing}
                    aria-label="إغلاق"
                    className="grid size-9 place-items-center rounded-full hover:bg-muted"
                  >
                    <X className="size-5" />
                  </Dialog.Close>
                </div>
                <Dialog.Description className="mt-2 text-sm text-muted-foreground">
                  الأقسام دي فيها تعديلات هتظهر على الموقع بعد اكتمال النشر.
                </Dialog.Description>
                <ul className="mt-4 flex flex-wrap gap-2">
                  {names.map((name) => (
                    <li
                      key={name}
                      className="break-all rounded-lg border border-border px-2.5 py-1.5 text-sm"
                    >
                      {name}
                    </li>
                  ))}
                </ul>
                {!draftsSaved && (
                  <p
                    role="alert"
                    className="mt-3 rounded-lg bg-amber-50 p-2.5 text-sm text-amber-900"
                  >
                    المتصفح مقدرش يحفظ المسودة بعد إغلاق الصفحة. التعديلات موجودة طالما الصفحة
                    مفتوحة.
                  </p>
                )}
                {conflictedPaths.length > 0 && (
                  <p role="alert" className="mt-3 rounded-lg bg-red-50 p-2.5 text-sm text-red-800">
                    النسخة المنشورة اتغيرت بعد حفظ مسودة{" "}
                    {conflictedPaths.map((path) => LABELS[path] ?? path).join("، ")}. راجع التعديلات
                    قبل ما تلغي المسودة وتبدأ من النسخة الحالية.
                  </p>
                )}
                <label className="mt-5 block text-sm font-semibold">
                  وصف التعديل (اختياري)
                  <input
                    value={msg}
                    onChange={(e) => setMsg(e.target.value)}
                    className={`${inputCls} mt-2`}
                  />
                </label>
                {err && (
                  <p role="alert" className="mt-3 rounded-lg bg-red-50 p-2.5 text-sm text-red-800">
                    {err}
                  </p>
                )}
                {confirmDiscard ? (
                  <div className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-800">
                    <p>هتمسح كل تعديلات المسودة الحالية؟</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          discard();
                          setMsg("");
                          setErr(null);
                          setReviewOpen(false);
                          setConfirmDiscard(false);
                        }}
                        className="rounded-full bg-red-700 px-3 py-2 font-bold text-white"
                      >
                        امسح المسودة
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDiscard(false)}
                        className="rounded-full px-3 py-2 font-semibold"
                      >
                        احتفظ بيها
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-5 flex flex-wrap justify-between gap-2">
                    <button
                      type="button"
                      disabled={publishing}
                      onClick={() => setConfirmDiscard(true)}
                      className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-2.5 text-sm text-muted-foreground disabled:opacity-40"
                    >
                      <RotateCcw className="size-4" /> إلغاء المسودة
                    </button>
                    <button
                      type="button"
                      disabled={publishing || conflictedPaths.length > 0}
                      onClick={doPublish}
                      className="inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2.5 text-sm font-bold disabled:opacity-60"
                    >
                      {publishing ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Send className="size-4" />
                      )}{" "}
                      نشر التعديلات
                    </button>
                  </div>
                )}
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        )}
        {deploy && count === 0 && <DeployStatus />}
      </div>
    </div>
  );
}

function DeployStatus() {
  const { deploy } = useAdmin();
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    const t = window.setInterval(
      () => setSecs(Math.round((Date.now() - (deploy?.startedAt ?? Date.now())) / 1000)),
      1000,
    );
    return () => window.clearInterval(t);
  }, [deploy?.startedAt]);
  if (!deploy) return null;
  const s = deploy.state;
  return (
    <div role="status" className="flex items-center gap-3 text-sm">
      {s === "done" ? (
        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
      ) : s === "failed" ? (
        <XCircle className="h-5 w-5 shrink-0 text-red-600" />
      ) : (
        <Loader2 className="h-5 w-5 shrink-0 animate-spin text-accent" />
      )}
      <div className="flex-1">
        {s === "done" ? (
          <>
            اتنشر — الموقع اتحدّث.{" "}
            <span className="text-muted-foreground">(لو مش شايف التعديل، اعمل تحديث للصفحة)</span>
          </>
        ) : s === "failed" ? (
          <>التعديل اتحفظ على GitHub. نشر النسخة على الموقع فشل.</>
        ) : (
          <>
            اتحفظ ✓ — الموقع بيتحدّث دلوقتي…{" "}
            <span className="text-muted-foreground">({secs} ث، عادةً دقيقتين)</span>
          </>
        )}
      </div>
      {s === "done" && (
        <a
          href="/"
          target="_blank"
          rel="noreferrer"
          className="shrink-0 rounded-full bg-ink px-4 py-2 text-xs font-bold text-white"
        >
          افتح الموقع
        </a>
      )}
    </div>
  );
}
