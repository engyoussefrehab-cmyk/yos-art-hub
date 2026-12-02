import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, KeyRound, Loader2 } from "lucide-react";
import { AdminStoreProvider, useAdmin } from "./store";
import { getToken, setToken, verifyToken, GitHubError, REPO } from "./github";
import { COLLECTIONS, NAV_GROUPS } from "./schema";
import { CollectionEditor, HistoryPage, MediaLibraryPage, SeoEditor, TextsEditor } from "./editors";
import { inputCls } from "./fields";
import { VisualEditor } from "./visual";
import { AdminHeader, AdminMenu } from "./AdminNavigation";
import { CrmPanel } from "./CrmPanel";
import { getCrmLink } from "./crm-link";
import { FeaturedWorkEditor } from "./FeaturedWorkEditor";
import { DashboardHome } from "./DashboardHome";
import { PublishBar } from "./PublishBar";
import { YRMark } from "@/components/yr-logo";
import "./admin.css";

export default function AdminApp() {
  const [token, setTok] = useState<string | null>(() => getToken());
  const [user, setUser] = useState<string | null>(null);
  const [checking, setChecking] = useState(!!token);
  const [retry, setRetry] = useState(0);
  const [authError, setAuthError] = useState(false);
  const logout = () => {
    setToken(null);
    setTok(null);
    setUser(null);
    setAuthError(false);
  };

  useEffect(() => {
    if (!token || user) return;
    let active = true;
    verifyToken(token)
      .then((u) => {
        if (active) {
          setUser(u);
          setChecking(false);
        }
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (
          error instanceof GitHubError &&
          (error.status === 401 || error.message === "no-write")
        ) {
          setToken(null);
          setTok(null);
        } else setAuthError(true);
        setChecking(false);
      });
    return () => {
      active = false;
    };
  }, [token, user, retry]);

  if (checking)
    return (
      <FullScreen>
        <p role="status" className="flex items-center gap-2">
          <Loader2 className="size-5 animate-spin" /> جاري التحقق من الدخول…
        </p>
      </FullScreen>
    );
  if (authError)
    return (
      <FullScreen>
        <div className="rounded-3xl border border-border bg-card p-6 text-sm">
          <p role="alert">مقدرتش أتحقق من الجلسة على GitHub.</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                setAuthError(false);
                setChecking(true);
                setRetry((attempt) => attempt + 1);
              }}
              className="rounded-full bg-ink px-4 py-2 font-semibold text-white"
            >
              حاول تاني
            </button>
            <button
              type="button"
              onClick={logout}
              className="rounded-full border border-border px-4 py-2 font-semibold"
            >
              استخدم مفتاح تاني
            </button>
          </div>
        </div>
      </FullScreen>
    );
  if (!token || !user)
    return (
      <Login
        onDone={(t, u) => {
          setToken(t);
          setTok(t);
          setUser(u);
        }}
      />
    );
  return (
    <AdminStoreProvider>
      <Shell user={user} onLogout={logout} />
    </AdminStoreProvider>
  );
}

function FullScreen({ children }: { children: React.ReactNode }) {
  return (
    <main
      dir="rtl"
      className="admin-surface grid min-h-screen place-items-center p-5 font-sans sm:p-8"
    >
      {children}
    </main>
  );
}

/* ---------------------------------- login --------------------------------- */

function Login({ onDone }: { onDone: (token: string, user: string) => void }) {
  const [t, setT] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const user = await verifyToken(t.trim());
      onDone(t.trim(), user);
    } catch (error: unknown) {
      setErr(
        error instanceof GitHubError && error.message === "no-write"
          ? "المفتاح ده مش معاه صلاحية تعديل على الموقع. اتأكد إنك اخترت Contents: Read and write."
          : error instanceof GitHubError && error.status === 401
            ? "المفتاح مش صحيح أو انتهى. اعمل واحد جديد بالخطوات اللي تحت."
            : "مقدرتش أتحقق من المفتاح على GitHub. حاول تاني.",
      );
    } finally {
      setBusy(false);
    }
  };
  const tokenUrl = `https://github.com/settings/personal-access-tokens/new?name=yrstudio-dashboard&description=Dashboard%20for%20yrstudio.art&target_name=${REPO.owner}&expires_in=none`;
  return (
    <FullScreen>
      <div className="w-full max-w-4xl overflow-hidden rounded-3xl border border-border bg-card shadow-sm md:grid md:grid-cols-[.85fr_1.15fr]">
        <div className="admin-intro admin-login-intro flex flex-col items-start justify-between gap-5">
          <div className="flex items-center gap-2" dir="ltr">
            <YRMark className="size-7" />
            <span className="text-lg font-bold">YR Studio</span>
          </div>
          <div>
            <h1 className="font-display text-3xl font-bold sm:text-4xl">لوحة التحكم</h1>
            <p className="mt-3 text-sm">إدارة المحتوى والمشاريع في موقع YR Studio.</p>
          </div>
          <a
            href="/"
            className="admin-intro-link inline-flex items-center gap-2 text-sm font-semibold"
          >
            الرجوع للموقع <ArrowUpRight className="size-4" />
          </a>
        </div>
        <div className="p-5 sm:p-8">
          <form onSubmit={submit}>
            <h2 className="mb-4 font-display text-xl font-bold">تسجيل الدخول</h2>
            <label htmlFor="admin-github-token" className="mb-1.5 block text-sm font-semibold">
              مفتاح GitHub
            </label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                id="admin-github-token"
                type="password"
                dir="ltr"
                autoComplete="current-password"
                value={t}
                onChange={(e) => setT(e.target.value)}
                placeholder="github_pat_…"
                className={`${inputCls} ps-10 py-3`}
              />
            </div>
            {err && (
              <div
                role="alert"
                className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700"
              >
                {err}
              </div>
            )}
            <button
              disabled={!t.trim() || busy}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-bold text-white disabled:opacity-40"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />} دخول
            </button>
          </form>
          <details className="mt-5 rounded-2xl border border-border bg-card p-4 text-sm leading-relaxed open:pb-5">
            <summary className="cursor-pointer font-semibold">أول مرة؟ إزاي تعمل المفتاح</summary>
            <ol className="mt-3 list-decimal space-y-2 ps-5 text-muted-foreground">
              <li>
                افتح{" "}
                <a
                  href={tokenUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-accent underline"
                >
                  صفحة عمل المفتاح على GitHub
                </a>{" "}
                (لازم تكون مسجّل دخول).
              </li>
              <li>
                في <b>Repository access</b> اختار <b>Only select repositories</b> ثم{" "}
                <b dir="ltr">yos-art-hub</b>.
              </li>
              <li>
                في <b>Permissions</b> ← <b>Repository permissions</b>: خلّي <b>Contents</b> ={" "}
                <b>Read and write</b>، و<b>Actions</b> = <b>Read-only</b>.
              </li>
              <li>
                دوس <b>Generate token</b>، انسخ المفتاح، والصقه فوق.
              </li>
            </ol>
            <p className="mt-3 text-xs text-muted-foreground">
              المفتاح بيتحفظ على الجهاز ده بس، ومش بيتبعت لأي حد غير GitHub.
            </p>
          </details>
        </div>
      </div>
    </FullScreen>
  );
}

/* ---------------------------------- shell --------------------------------- */

function Shell({ user, onLogout }: { user: string; onLogout: () => void }) {
  const { ready, loadError, reload } = useAdmin();
  const [view, setView] = useState<string>(() => {
    try {
      const saved = sessionStorage.getItem("yr_admin_view_v2");
      return saved && NAV_GROUPS.some((group) => group.items.some((item) => item.id === saved))
        ? saved
        : "visual";
    } catch {
      return "visual";
    }
  });
  const [openItem, setOpenItem] = useState<number | null>(null);
  const [menu, setMenu] = useState(false);
  const [searchRequest, setSearchRequest] = useState(0);
  const [crmLink, setCrmLink] = useState(getCrmLink);
  const go = useCallback((v: string) => {
    setView(v);
    setOpenItem(null);
    setMenu(false);
    try {
      sessionStorage.setItem("yr_admin_view_v2", v);
    } catch {
      /* ignore */
    }
    window.scrollTo({ top: 0 });
  }, []);
  const search = useCallback(() => {
    go("home");
    setSearchRequest((request) => request + 1);
  }, [go]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.key.toLowerCase() !== "k" ||
        !(event.metaKey || event.ctrlKey)
      )
        return;
      if (document.querySelector('[role="dialog"][data-state="open"]')) return;
      event.preventDefault();
      search();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [search]);

  return (
    <div dir="rtl" className="admin-surface min-h-screen font-sans">
      <a
        href="#admin-content"
        className="sr-only focus:not-sr-only focus:fixed focus:end-4 focus:top-3 focus:z-[100] focus:rounded-xl focus:bg-card focus:p-3"
      >
        انتقل إلى محتوى الإدارة
      </a>
      <AdminHeader
        user={user}
        view={view}
        go={go}
        search={search}
        onLogout={onLogout}
        menuOpen={menu}
        setMenuOpen={setMenu}
        crmLink={crmLink}
      />
      <div className={`admin-layout${view === "visual" ? " admin-layout-editor" : ""}`}>
        {view !== "visual" && (
          <aside className="admin-side hidden lg:block">
            <AdminMenu view={view} go={go} />
          </aside>
        )}
        <main
          id="admin-content"
          tabIndex={-1}
          className={
            view === "visual"
              ? "min-w-0 px-3 pb-24 pt-3 sm:px-5"
              : "min-w-0 px-4 pb-28 pt-5 sm:px-8 sm:pt-8"
          }
        >
          {view === "crm" ? (
            <CrmPanel href={crmLink} onChange={setCrmLink} />
          ) : loadError ? (
            <div
              role="alert"
              className="rounded-3xl border border-red-200 bg-red-50 p-6 text-sm text-red-800"
            >
              مقدرتش أجيب محتوى الموقع: {loadError}
              <button type="button" onClick={reload} className="ms-3 font-semibold underline">
                حاول تاني
              </button>
            </div>
          ) : !ready ? (
            <div
              role="status"
              className="flex items-center justify-center gap-3 py-32 text-sm text-muted-foreground"
            >
              <Loader2 className="size-5 animate-spin" /> جاري تحميل المحتوى…
            </div>
          ) : view === "home" ? (
            <DashboardHome
              go={go}
              searchRequest={searchRequest}
              openItem={(c, i) => {
                go(c);
                setOpenItem(i);
              }}
            />
          ) : view === "visual" ? (
            <VisualEditor
              openView={go}
              openInCollection={(c, i) => {
                go(c);
                setOpenItem(i);
              }}
            />
          ) : view === "featuredWork" ? (
            <FeaturedWorkEditor />
          ) : view === "texts" ? (
            <TextsEditor />
          ) : view === "seo" ? (
            <SeoEditor />
          ) : view === "media" ? (
            <MediaLibraryPage />
          ) : view === "history" ? (
            <HistoryPage />
          ) : COLLECTIONS.some((c) => c.id === view) ? (
            <CollectionEditor key={view} id={view} openItem={openItem} setOpenItem={setOpenItem} />
          ) : null}
        </main>
      </div>
      <PublishBar />
    </div>
  );
}
