import { useRef } from "react";
import { ArrowDown, ArrowUp, ChevronLeft, Eye, EyeOff, GripVertical } from "lucide-react";
import { HOME_SECTIONS, type HomeLayout, type HomeSection } from "@/lib/home-layout";
import { inputCls } from "./fields";

type LayoutProps = {
  layout: HomeLayout;
  change: (apply: (draft: HomeLayout) => HomeLayout) => void;
};

export function HomeSectionList({
  layout,
  selected,
  change,
  choose,
}: LayoutProps & { selected: HomeSection | null; choose: (section: HomeSection) => void }) {
  const dragged = useRef<HomeSection | null>(null);
  const move = (id: HomeSection, to: number) => {
    if (id === "intro" || to < 1 || to >= layout.order.length) return;
    change((draft) => {
      const order = draft.order.filter((section) => section !== id);
      order.splice(to, 0, id);
      return { ...draft, order };
    });
  };
  return (
    <ol className="space-y-1" aria-label="ترتيب أقسام الصفحة الرئيسية">
      {layout.order.map((section, index) => {
        const name = HOME_SECTIONS[section];
        const hidden = layout.hidden.includes(section);
        const Visibility = hidden ? EyeOff : Eye;
        return (
          <li
            key={section}
            className="rounded-xl border border-border"
            onDragOver={(event) => {
              if (dragged.current && index > 0) event.preventDefault();
            }}
            onDrop={(event) => {
              event.preventDefault();
              if (dragged.current && dragged.current !== section) move(dragged.current, index);
              dragged.current = null;
            }}
          >
            <button
              type="button"
              aria-current={selected === section ? "true" : undefined}
              onClick={() => choose(section)}
              className="admin-section-item flex min-h-10 w-full items-center gap-2 rounded-xl px-2 text-start text-sm font-semibold"
            >
              {section !== "intro" && (
                <span
                  draggable
                  onDragStart={(event) => {
                    dragged.current = section;
                    event.dataTransfer.setData("text/plain", section);
                    event.dataTransfer.effectAllowed = "move";
                  }}
                  onDragEnd={() => {
                    dragged.current = null;
                  }}
                  className="cursor-grab text-muted-foreground"
                  aria-hidden="true"
                >
                  <GripVertical className="size-4" />
                </span>
              )}
              <span className="flex-1">{name}</span>
              <ChevronLeft className="size-4" aria-hidden="true" />
            </button>
            {section !== "intro" && (
              <div className="flex justify-end gap-1 px-1 pb-1 text-muted-foreground">
                <button
                  type="button"
                  onClick={() =>
                    change((draft) => ({
                      ...draft,
                      hidden: hidden
                        ? draft.hidden.filter((id) => id !== section)
                        : [...draft.hidden, section],
                    }))
                  }
                  className="admin-layout-icon"
                  aria-label={`${hidden ? "أظهر" : "اخفِ"} ${name}`}
                >
                  <Visibility className="size-3.5" />
                </button>
                <button
                  type="button"
                  disabled={index <= 1}
                  onClick={() => move(section, index - 1)}
                  className="admin-layout-icon"
                  aria-label={`قدّم قسم ${name}`}
                >
                  <ArrowUp className="size-3.5" />
                </button>
                <button
                  type="button"
                  disabled={index === layout.order.length - 1}
                  onClick={() => move(section, index + 1)}
                  className="admin-layout-icon"
                  aria-label={`أخّر قسم ${name}`}
                >
                  <ArrowDown className="size-3.5" />
                </button>
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

const editLinks = {
  work: { id: "featuredWork", label: "إدارة المشاريع المختارة" },
  clients: { id: "clients", label: "إدارة شعارات العملاء" },
  voices: { id: "testimonials", label: "إدارة آراء العملاء" },
  latest: { id: "articles", label: "إدارة المقالات" },
} as const;

export function HomeSectionSettings({
  section,
  layout,
  change,
  openView,
}: LayoutProps & { section: HomeSection; openView: (id: string) => void }) {
  const link = section === "intro" || section === "studio" ? null : editLinks[section];
  return (
    <div className="space-y-4 p-4">
      <h3 className="font-display text-xl font-bold">{HOME_SECTIONS[section]}</h3>
      {layout.hidden.includes(section) && (
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">القسم مخفي في المسودة.</p>
      )}
      {section === "intro" &&
        (
          [
            ["lineOne", "السطر الأول للعنوان"],
            ["lineTwo", "السطر الثاني للعنوان"],
            ["emphasis", "الكلمة المميزة"],
            ["description", "وصف المقدمة"],
          ] as const
        ).map(([field, label]) => (
          <label key={field} className="block text-sm font-semibold">
            {label}
            {field === "description" ? (
              <textarea
                className={`${inputCls} mt-2`}
                rows={4}
                value={layout.intro[field]}
                onChange={(e) => {
                  const value = e.target.value;
                  change((draft) => ({ ...draft, intro: { ...draft.intro, [field]: value } }));
                }}
              />
            ) : (
              <input
                className={`${inputCls} mt-2`}
                value={layout.intro[field]}
                onChange={(e) => {
                  const value = e.target.value;
                  change((draft) => ({ ...draft, intro: { ...draft.intro, [field]: value } }));
                }}
              />
            )}
          </label>
        ))}
      {section === "studio" && (
        <label className="block text-sm font-semibold">
          نص الاستوديو
          <textarea
            className={`${inputCls} mt-2`}
            rows={4}
            value={layout.statement}
            onChange={(e) => {
              const statement = e.target.value;
              change((draft) => ({ ...draft, statement }));
            }}
          />
        </label>
      )}
      {link && (
        <button
          type="button"
          onClick={() => openView(link.id)}
          className="rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-white"
        >
          {link.label}
        </button>
      )}
    </div>
  );
}
