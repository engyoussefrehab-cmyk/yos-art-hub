import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { NavLink, Navigate, Route, Routes, useLocation } from "react-router-dom";
import type { Session } from "@supabase/supabase-js";
import { configured, must, supabase } from "./lib/supabase";
import type { Settings } from "./lib/types";
import { Button, ErrorBox, Loading } from "./ui";
import { Login } from "./pages/Login";
import { Inquiry } from "./pages/Inquiry";
import { Dashboard } from "./pages/Dashboard";
import { Clients, ClientDetail } from "./pages/Clients";
import { Leads } from "./pages/Leads";
import { Services } from "./pages/Services";
import { Reviews } from "./pages/Reviews";
import { Quotations, QuotationEditor, QuotationPrint } from "./pages/Quotations";
import { Projects, ProjectDetail } from "./pages/Projects";
import { FollowUps } from "./pages/FollowUps";
import { Templates } from "./pages/Templates";
import { SettingsPage } from "./pages/Settings";

/* ─────────────────────────── settings shared by every private page */

const SettingsCtx = createContext<{ settings: Settings; refresh: () => Promise<void> } | null>(null);
export const useSettings = () => useContext(SettingsCtx)!;

function applyBrand(s: Settings | null) {
  const accent = s?.brand?.accent;
  if (accent && /^#[0-9a-f]{6}$/i.test(accent)) document.documentElement.style.setProperty("--yr-accent", accent);
  else document.documentElement.style.removeProperty("--yr-accent");
}

export function App() {
  const { pathname } = useLocation();
  if (pathname === "/inquiry") return <Inquiry />;
  if (!configured)
    return (
      <Centered>
        <ErrorBox error="Missing VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY. See README → Setup." />
      </Centered>
    );
  return <Private />;
}

function Private() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [isOwner, setIsOwner] = useState<boolean | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const refresh = async () => {
    const s = await must(supabase.from("settings").select("*").eq("id", 1).maybeSingle());
    setSettings(s as Settings | null);
    applyBrand(s as Settings | null);
  };

  useEffect(() => {
    if (!session) {
      setIsOwner(null);
      return;
    }
    (async () => {
      try {
        const owner = await must(supabase.rpc("is_owner"));
        setIsOwner(Boolean(owner));
        if (owner) await refresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    })();
  }, [session?.user.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return <Centered><ErrorBox error={error} onRetry={() => location.reload()} /></Centered>;
  if (session === undefined) return <Loading />;
  if (!session) return <Login />;
  if (isOwner === null || (isOwner && !settings)) return <Loading />;
  if (!isOwner)
    return (
      <Centered>
        <p className="text-muted">This account does not have access to YR Studio OS.</p>
        <Button className="mt-4" onClick={() => supabase.auth.signOut()}>
          Sign out
        </Button>
      </Centered>
    );

  return (
    <SettingsCtx.Provider value={{ settings: settings!, refresh }}>
      <Shell>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/clients" element={<Clients />} />
          <Route path="/clients/:id" element={<ClientDetail />} />
          <Route path="/leads" element={<Leads />} />
          <Route path="/services" element={<Services />} />
          <Route path="/reviews" element={<Reviews />} />
          <Route path="/quotations" element={<Quotations />} />
          <Route path="/quotations/:id" element={<QuotationEditor />} />
          <Route path="/quotations/:id/print" element={<QuotationPrint />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/projects/:id" element={<ProjectDetail />} />
          <Route path="/follow-ups" element={<FollowUps />} />
          <Route path="/templates" element={<Templates />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Shell>
    </SettingsCtx.Provider>
  );
}

function Centered({ children }: { children: ReactNode }) {
  return <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 text-center">{children}</div>;
}

/* ─────────────────────────── app shell */

const NAV_GROUPS = [
  { label: "Workspace", links: [["/", "Dashboard"], ["/follow-ups", "Follow-ups"], ["/projects", "Projects"]] },
  { label: "Clients & sales", links: [["/leads", "Leads"], ["/clients", "Clients"], ["/quotations", "Quotations"], ["/reviews", "Reviews"]] },
  { label: "Studio setup", links: [["/services", "Services"], ["/templates", "Templates"], ["/settings", "Settings"]] },
] as const;
const NAV_LINKS = NAV_GROUPS.flatMap<{ path: string; label: string }>(({ links }) => links.map(([path, label]) => ({ path, label })));

export function Logo({ className = "h-7" }: { className?: string }) {
  const { settings } = useSettings() ?? {};
  return <img src={settings?.logo_url || "/brand/logo-full.png"} alt="YR Studio" className={`${className} w-auto invert`} />;
}

function Shell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const menu = useRef<HTMLDialogElement>(null);
  const closeMenu = () => menu.current?.close();
  useEffect(() => { menu.current?.close(); }, [pathname]);
  useEffect(() => {
    const desktop = matchMedia("(min-width: 768px)");
    const onResize = () => { if (desktop.matches) menu.current?.close(); };
    desktop.addEventListener("change", onResize);
    return () => desktop.removeEventListener("change", onResize);
  }, []);
  if (pathname.endsWith("/print")) return <>{children}</>;

  const current = NAV_LINKS.find(({ path }) => path === "/" ? pathname === path : pathname === path || pathname.startsWith(`${path}/`));

  return (
    <div className="os-workspace min-h-screen md:grid md:grid-cols-[224px_minmax(0,1fr)]">
      <a href="#workspace-content" className="os-skip">Skip to workspace</a>
      <aside className="os-sidebar hidden md:flex">
        <NavLink to="/" className="flex items-center gap-3 px-2" aria-label="Studio dashboard">
          <img src="/brand/logo-mark.png" alt="" className="size-8 object-contain invert" />
          <span className="text-lg font-semibold">Studio OS</span>
        </NavLink>
        <WorkspaceNavigation />
        <WorkspaceLinks />
      </aside>

      <div className="min-w-0">
        <header className="os-topbar">
          <div className="flex min-w-0 items-center gap-3">
            <Button small className="md:hidden" onClick={() => { menu.current?.showModal(); setOpen(true); }} aria-expanded={open} aria-controls="workspace-menu">Menu</Button>
            <span className="hidden text-sm text-muted sm:inline">Studio OS <span aria-hidden="true">/</span></span>
            <span className="truncate text-sm font-medium">{current?.label ?? "Workspace"}</span>
          </div>
          {pathname !== "/" && <NavLink to="/leads?quick=1" className="os-action os-action-compact">+ Quick lead</NavLink>}
        </header>
        <main id="workspace-content" tabIndex={-1} className="os-main">{children}</main>
      </div>

      <dialog ref={menu} id="workspace-menu" onClose={() => setOpen(false)} aria-labelledby="workspace-menu-title" className="os-drawer">
        <div className="mb-6 flex items-center justify-between gap-3">
          <p id="workspace-menu-title" className="text-lg font-semibold">Studio OS</p>
          <Button small onClick={closeMenu}>Close</Button>
        </div>
        <WorkspaceNavigation onNavigate={closeMenu} />
        <WorkspaceLinks />
      </dialog>
    </div>
  );
}

function WorkspaceNavigation({ onNavigate }: { onNavigate?: () => void }) {
  return <nav aria-label="Workspace sections" className="space-y-5">
    {NAV_GROUPS.map(({ label, links }) => <div key={label}>
      <p className="mb-2 px-2 text-xs font-medium text-muted">{label}</p>
      <ul className="space-y-1">
        {links.map(([to, name]) => <li key={to}><NavLink to={to} end={to === "/"} onClick={onNavigate} className="os-nav-link">{name}</NavLink></li>)}
      </ul>
    </div>)}
  </nav>;
}

function WorkspaceLinks() {
  return <div className="mt-auto space-y-2 border-t border-line/60 pt-4">
    <a href="/inquiry" target="_blank" rel="noopener noreferrer" className="block px-2 py-1 text-xs text-muted hover:text-fg">Public inquiry form ↗</a>
    <button type="button" onClick={() => supabase.auth.signOut()} className="px-2 py-1 text-xs text-muted hover:text-accent">Sign out</button>
  </div>;
}
