import { useState } from "react";
import { ArrowDown, ArrowUp, ExternalLink, Image, Plus } from "lucide-react";
import { FEATURED_WORK_FILE, featuredCard, type FeaturedWork } from "@/lib/featured-work";
import { ImageInput, inputCls } from "./fields";
import { useAdmin } from "./store";
import { PageHeader } from "./editors";

const PROJECTS_FILE = "src/data/snapshot/portfolio_projects.json";
const MAX_CARDS = 5;

type Project = {
  id: string;
  slug: string;
  category_slug: string;
  status: string;
  name_ar: string;
  name_en: string;
  industry: string | null;
  thumbnail_url?: string;
  og_image_url?: string;
  gallery?: (string | { url: string })[];
};

const moveButton =
  "grid size-10 shrink-0 place-items-center rounded-full border border-border hover:bg-muted disabled:opacity-35";
const projectName = (project: Project) => project.name_ar || project.name_en || project.slug;

export function FeaturedWorkEditor() {
  const { get, set, previewFor } = useAdmin();
  const entries = get<FeaturedWork[]>(FEATURED_WORK_FILE);
  const projects = get<Project[]>(PROJECTS_FILE);
  const [open, setOpen] = useState<string | null>(null);
  const [selected, setSelected] = useState("");
  const available = projects
    .filter(
      (project) =>
        project.status === "published" &&
        project.slug &&
        project.category_slug &&
        !entries.some((entry) => entry.projectId === project.id),
    )
    .sort((a, b) => projectName(a).localeCompare(projectName(b), "ar"));

  const change = (projectId: string, patch: Partial<FeaturedWork>) => {
    set(FEATURED_WORK_FILE, (current: FeaturedWork[]) =>
      current.map((entry) => (entry.projectId === projectId ? { ...entry, ...patch } : entry)),
    );
  };

  const move = (index: number, offset: number) => {
    const reordered = [...entries];
    const other = index + offset;
    [reordered[index], reordered[other]] = [reordered[other], reordered[index]];
    set(FEATURED_WORK_FILE, reordered);
  };

  const add = () => {
    if (!available.some((project) => project.id === selected) || entries.length >= MAX_CARDS)
      return;
    set(FEATURED_WORK_FILE, [...entries, { projectId: selected }]);
    setOpen(selected);
    setSelected("");
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <PageHeader
        title="أعمال مختارة"
        description="اختار لحد خمس مشاريع منشورة للهوم. ترتيب الكروت هنا هو ترتيب ظهورها للزوار."
        actions={
          <a
            href="/#work"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold"
          >
            <ExternalLink className="size-4" /> شوف النسخة المنشورة
          </a>
        }
      />
      {entries.length < MAX_CARDS && (
        <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-border bg-card p-4">
          <label className="min-w-0 flex-1 basis-52 text-sm font-semibold">
            أضف مشروع من الأعمال المنشورة
            <select
              value={selected}
              onChange={(e) => setSelected(e.target.value)}
              className={`${inputCls} mt-2`}
            >
              <option value="">اختار مشروع</option>
              {available.map((project) => (
                <option key={project.id} value={project.id}>
                  {projectName(project)}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={add}
            disabled={!selected}
            className="inline-flex min-h-10 items-center gap-2 rounded-full bg-ink px-4 text-sm font-semibold text-white disabled:opacity-40"
          >
            <Plus className="size-4" /> أضف
          </button>
        </div>
      )}
      {entries.length === 0 && (
        <p className="rounded-2xl border border-dashed border-border p-5 text-sm text-muted-foreground">
          مفيش مشاريع مختارة. القسم هيختفي من الهوم عند النشر لحد ما تضيف مشروع.
        </p>
      )}
      <ol aria-label="ترتيب المشاريع المختارة" className="space-y-3">
        {entries.map((entry, index) => {
          const project = projects.find((item) => item.id === entry.projectId);
          const galleryImage = project?.gallery?.[0];
          const card =
            project &&
            featuredCard(entry, {
              ...project,
              cover:
                project.thumbnail_url ||
                project.og_image_url ||
                (typeof galleryImage === "string" ? galleryImage : galleryImage?.url) ||
                "",
            });
          const title = card?.name || entry.title || "مشروع غير متاح";
          const image = previewFor(card?.image || entry.image);
          const visible = project?.status === "published" && project.slug && project.category_slug;
          const expanded = open === entry.projectId;
          return (
            <li
              key={entry.projectId}
              className="rounded-2xl border border-border bg-card p-3 sm:p-4"
            >
              <div className="flex items-center gap-2 sm:gap-3">
                <div className="grid aspect-[4/3] w-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-muted sm:w-24">
                  {image ? (
                    <img src={image} alt="" className="aspect-[4/3] size-full object-cover" />
                  ) : (
                    <Image aria-hidden="true" className="size-5 text-muted-foreground" />
                  )}
                </div>
                <button
                  type="button"
                  aria-expanded={expanded}
                  aria-controls={`featured-${entry.projectId}`}
                  onClick={() => setOpen(expanded ? null : entry.projectId)}
                  className="min-w-0 flex-1 rounded-lg py-2 text-start hover:text-accent"
                >
                  <span className="block truncate text-sm font-bold" dir="auto">
                    {title}
                  </span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {visible
                      ? expanded
                        ? "إخفاء تفاصيل الكارت"
                        : "عدّل الكارت"
                      : "المشروع غير منشور أو اتشال"}
                  </span>
                </button>
                <button
                  type="button"
                  className={moveButton}
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                  aria-label={`قدّم ${title}`}
                >
                  <ArrowUp className="size-4" />
                </button>
                <button
                  type="button"
                  className={moveButton}
                  disabled={index === entries.length - 1}
                  onClick={() => move(index, 1)}
                  aria-label={`أخّر ${title}`}
                >
                  <ArrowDown className="size-4" />
                </button>
              </div>
              <div id={`featured-${entry.projectId}`} hidden={!expanded}>
                {expanded && (
                  <div className="mt-4 space-y-4 border-t border-border pt-4">
                    <div>
                      <p className="mb-2 text-sm font-semibold">صورة الكارت على الهوم</p>
                      <ImageInput
                        value={entry.image || null}
                        onChange={(image) => change(entry.projectId, { image: image || undefined })}
                      />
                      <p className="mt-2 text-xs text-muted-foreground">
                        لو سيبتها فاضية، هتظهر صورة غلاف المشروع تلقائيًا.
                      </p>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3">
                      {(
                        [
                          ["title", "الاسم الظاهر", project ? projectName(project) : ""],
                          ["description", "وصف مختصر", project?.industry || ""],
                          ["detail", "نوع الشغل أو السنة", "مثال: هوية بصرية، ٢٠٢٦"],
                        ] as const
                      ).map(([key, label, placeholder]) => (
                        <label key={key} className="text-sm font-semibold">
                          {label}
                          <input
                            value={entry[key] ?? ""}
                            placeholder={placeholder}
                            onChange={(e) =>
                              change(entry.projectId, { [key]: e.target.value || undefined })
                            }
                            className={`${inputCls} mt-2`}
                          />
                        </label>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        set(
                          FEATURED_WORK_FILE,
                          entries.filter((item) => item.projectId !== entry.projectId),
                        );
                        setOpen(null);
                      }}
                      className="rounded-full px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
                    >
                      شيل من أعمال مختارة
                    </button>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
