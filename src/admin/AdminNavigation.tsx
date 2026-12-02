import { useEffect } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  ExternalLink,
  FolderKanban,
  House,
  Image,
  LogOut,
  Menu,
  PanelTop,
  Search,
  UsersRound,
  X,
} from "lucide-react";
import { YRMark } from "@/components/yr-logo";
import { FEATURED_WORK_FILE } from "@/lib/featured-work";
import { HOME_LAYOUT_FILE } from "@/lib/home-layout";
import { AiButton } from "./AiSettings";
import { CrmLink } from "./CrmLink";
import { COLLECTIONS, NAV_GROUPS, SEO_FILE, TEXTS_FILE } from "./schema";
import { useAdmin } from "./store";

const icons = {
  home: House,
  projects: FolderKanban,
  featuredWork: PanelTop,
  media: Image,
};

const files: Record<string, string> = {
  ...Object.fromEntries(COLLECTIONS.map(({ id, file }) => [id, file])),
  featuredWork: FEATURED_WORK_FILE,
  visual: HOME_LAYOUT_FILE,
  texts: TEXTS_FILE,
  seo: SEO_FILE,
};

const menuItemClass =
  "flex w-full items-center gap-2 rounded-xl px-3 py-2 text-start text-sm transition-colors";

export function AdminMenu({
  view,
  go,
  onExternal,
}: {
  view: string;
  go: (view: string) => void;
  onExternal?: () => void;
}) {
  const { isDirty, ready } = useAdmin();
  return (
    <nav className="admin-nav space-y-4" aria-label="أقسام الإدارة">
      {NAV_GROUPS.map(({ title, items }) => (
        <section key={title}>
          <h2 className="mb-1 px-3 text-xs font-semibold text-muted-foreground">{title}</h2>
          <ul className="space-y-0.5">
            {items.map((item) => {
              if (item.id === "crm")
                return (
                  <li key={item.id}>
                    <CrmLink className={menuItemClass} onClick={onExternal}>
                      <UsersRound aria-hidden="true" className="size-4" />
                      <span className="flex-1">{item.title}</span>
                      <ExternalLink aria-hidden="true" className="size-3.5" />
                    </CrmLink>
                  </li>
                );
              const Icon = icons[item.id as keyof typeof icons];
              const dirty = ready && files[item.id] && isDirty(files[item.id]);
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-current={view === item.id ? "page" : undefined}
                    onClick={() => go(item.id)}
                    className={menuItemClass}
                  >
                    {Icon && <Icon aria-hidden="true" className="size-4" />}
                    <span className="flex-1">{item.title}</span>
                    {dirty && (
                      <span
                        role="img"
                        aria-label="مسودة"
                        className="size-2 shrink-0 rounded-full bg-amber-600"
                      />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </nav>
  );
}

export function AdminHeader({
  user,
  view,
  go,
  search,
  onLogout,
  menuOpen,
  setMenuOpen,
}: {
  user: string;
  view: string;
  go: (view: string) => void;
  search: () => void;
  onLogout: () => void;
  menuOpen: boolean;
  setMenuOpen: (open: boolean) => void;
}) {
  useEffect(() => {
    if (!menuOpen || view === "visual") return;
    const desktop = matchMedia("(min-width: 1024px)");
    const close = () => {
      if (desktop.matches) setMenuOpen(false);
    };
    desktop.addEventListener("change", close);
    return () => desktop.removeEventListener("change", close);
  }, [menuOpen, setMenuOpen, view]);

  return (
    <header className="admin-header sticky top-0 z-40">
      <div className="mx-auto flex h-[72px] max-w-[1520px] items-center gap-2 px-3 sm:gap-4 sm:px-6">
        <Dialog.Root open={menuOpen} onOpenChange={setMenuOpen}>
          <Dialog.Trigger
            className={`grid size-10 place-items-center rounded-xl border border-border ${view === "visual" ? "" : "lg:hidden"}`}
            aria-label="القائمة"
          >
            <Menu className="size-5" />
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-[90] bg-black/45" />
            <Dialog.Content
              dir="rtl"
              className="admin-surface admin-menu-dialog fixed inset-y-0 z-[91] overflow-y-auto shadow-2xl"
            >
              <div className="admin-header sticky top-0 flex items-center justify-between px-4 py-3">
                <Dialog.Title className="font-display text-xl font-bold">
                  أقسام الإدارة
                </Dialog.Title>
                <Dialog.Close
                  aria-label="إغلاق القائمة"
                  className="grid size-10 place-items-center rounded-xl border border-border"
                >
                  <X className="size-5" />
                </Dialog.Close>
              </div>
              <Dialog.Description className="sr-only">
                انتقل بين أقسام لوحة التحكم.
              </Dialog.Description>
              <AdminMenu view={view} go={go} onExternal={() => setMenuOpen(false)} />
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
        <button
          type="button"
          onClick={() => go("home")}
          className="flex min-w-0 items-center gap-2 text-start"
          aria-label="نظرة عامة على لوحة التحكم"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-ink text-white">
            <YRMark className="size-5" />
          </span>
          <span className="hidden leading-tight sm:block">
            <span dir="ltr" className="block text-sm font-bold">
              YR Studio
            </span>
            <span className="text-xs text-muted-foreground">لوحة التحكم</span>
          </span>
        </button>
        <div className="ms-auto flex min-w-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={search}
            className="grid size-10 place-items-center rounded-xl hover:bg-muted"
            aria-label="بحث في المحتوى"
            title="Ctrl + K"
          >
            <Search className="size-[18px]" />
          </button>
          <AiButton />
          <CrmLink className="hidden items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-sm font-semibold sm:inline-flex">
            <UsersRound aria-hidden="true" className="size-4" /> CRM
          </CrmLink>
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-sm font-semibold sm:inline-flex"
          >
            <ExternalLink className="size-4" /> الموقع
          </a>
          <span
            className="hidden max-w-40 truncate text-xs text-muted-foreground xl:inline"
            dir="ltr"
          >
            @{user}
          </span>
          <button
            type="button"
            onClick={onLogout}
            className="grid size-10 place-items-center rounded-xl text-muted-foreground hover:bg-muted"
            aria-label="تسجيل الخروج"
            title="تسجيل الخروج"
          >
            <LogOut className="size-[18px]" />
          </button>
        </div>
      </div>
    </header>
  );
}
