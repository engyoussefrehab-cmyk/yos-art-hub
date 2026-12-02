import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { commitChanges, deployStatus, headSha, readText, type DeployState, type FileChange } from "./github";
import { CONTENT_FILES } from "./schema";
import type { PreparedUpload } from "./images";

type Doc = { base: string; baseHash: string; draftBaseHash?: string; value: any };
type SavedDraft = { value: any; baseHash?: string };
type Store = {
  ready: boolean;
  loadError: string | null;
  docs: Record<string, Doc>;
  get: <T = any>(path: string) => T;
  set: (path: string, value: any) => void;
  isDirty: (path: string) => boolean;
  dirtyPaths: string[];
  conflictedPaths: string[];
  draftsSaved: boolean;
  uploads: PreparedUpload[];
  addUpload: (u: PreparedUpload) => void;
  previewFor: (url: string | null | undefined) => string | undefined;
  discard: (path?: string) => void;
  publish: (message: string) => Promise<string>;
  publishing: boolean;
  deploy: { sha: string; state: DeployState; startedAt: number } | null;
  reload: () => Promise<void>;
};

const Ctx = createContext<Store | null>(null);
const DRAFTS_KEY = "yr_admin_drafts_v2";
const LEGACY_DRAFTS_KEY = "yr_admin_drafts_v1";

function readDrafts(): Record<string, SavedDraft> {
  try {
    const saved = localStorage.getItem(DRAFTS_KEY);
    if (saved !== null) return JSON.parse(saved);
    const legacy: Record<string, any> = JSON.parse(localStorage.getItem(LEGACY_DRAFTS_KEY) || "{}");
    return Object.fromEntries(Object.entries(legacy).map(([path, value]) => [path, { value }]));
  } catch {
    return {};
  }
}
function writeDrafts(drafts: Record<string, SavedDraft>) {
  try {
    localStorage.setItem(DRAFTS_KEY, JSON.stringify(drafts));
    localStorage.removeItem(LEGACY_DRAFTS_KEY);
    return true;
  } catch {
    return false;
  }
}

async function baseHash(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

const same = (a: any, b: any) => JSON.stringify(a) === JSON.stringify(b);
export const serialize = (v: any) => JSON.stringify(v, null, 2) + "\n";

export function AdminStoreProvider({ children }: { children: ReactNode }) {
  const [docs, setDocs] = useState<Record<string, Doc>>({});
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [uploads, setUploads] = useState<PreparedUpload[]>([]);
  const [publishing, setPublishing] = useState(false);
  const [draftsSaved, setDraftsSaved] = useState(true);
  const [deploy, setDeploy] = useState<Store["deploy"]>(null);
  const stopPolling = useRef<(() => void) | null>(null);
  const publishInFlight = useRef(false);

  const load = useCallback(async () => {
    setReady(false);
    setLoadError(null);
    try {
      const sha = await headSha();
      const entries = await Promise.all(
        CONTENT_FILES.map(async (f) => {
          const text = await readText(f.path, sha);
          return [f.path, text, await baseHash(text)] as const;
        }),
      );
      const drafts = readDrafts();
      const next: Record<string, Doc> = {};
      for (const [path, text, hash] of entries) {
        const draft = drafts[path];
        next[path] = { base: text, baseHash: hash, draftBaseHash: draft?.baseHash, value: draft ? draft.value : JSON.parse(text) };
      }
      setDocs(next);
      setReady(true);
    } catch (e: any) {
      setLoadError(e?.message || String(e));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // keep drafts of unpublished edits in this browser
  useEffect(() => {
    if (!ready) return;
    const drafts: Record<string, SavedDraft> = {};
    for (const [path, doc] of Object.entries(docs)) {
      if (!same(doc.value, JSON.parse(doc.base))) drafts[path] = { value: doc.value, baseHash: doc.draftBaseHash ?? doc.baseHash };
    }
    setDraftsSaved(writeDrafts(drafts));
  }, [docs, ready]);

  const get = useCallback(<T,>(path: string) => docs[path]?.value as T, [docs]);
  const set = useCallback((path: string, value: any) => {
    setDocs((prev) => ({ ...prev, [path]: { ...prev[path], value: typeof value === "function" ? value(prev[path].value) : value } }));
  }, []);
  const isDirty = useCallback(
    (path: string) => !!docs[path] && !same(docs[path].value, JSON.parse(docs[path].base)),
    [docs],
  );
  const dirtyPaths = useMemo(() => Object.keys(docs).filter((p) => isDirty(p)), [docs, isDirty]);
  const conflictedPaths = dirtyPaths.filter((path) => docs[path].draftBaseHash && docs[path].baseHash !== docs[path].draftBaseHash);

  const addUpload = useCallback((u: PreparedUpload) => setUploads((prev) => [...prev, u]), []);
  const previewFor = useCallback(
    (url: string | null | undefined) => {
      if (!url) return undefined;
      return uploads.find((u) => u.url === url)?.previewUrl ?? url;
    },
    [uploads],
  );

  const discard = useCallback((path?: string) => {
    setDocs((prev) => {
      const next = { ...prev };
      for (const p of path ? [path] : Object.keys(prev)) next[p] = { ...prev[p], draftBaseHash: undefined, value: JSON.parse(prev[p].base) };
      return next;
    });
    if (!path) setUploads([]);
  }, []);

  const watchDeploy = useCallback((sha: string, uploadedUrls: string[] = []) => {
    setDeploy({ sha, state: "queued", startedAt: Date.now() });
    stopPolling.current?.();
    let active = true;
    let timer: number;
    const poll = async () => {
      const state = await deployStatus(sha);
      if (!active) return;
      setDeploy((d) => (d && d.sha === sha ? { ...d, state } : d));
      if (state === "done" && uploadedUrls.length) {
        setUploads((prev) => prev.filter((u) => !uploadedUrls.includes(u.url)));
      }
      if (state !== "done" && state !== "failed") timer = window.setTimeout(poll, 6000);
    };
    timer = window.setTimeout(poll, 1000);
    stopPolling.current = () => { active = false; window.clearTimeout(timer); };
  }, []);

  useEffect(() => () => stopPolling.current?.(), []);

  const publish = useCallback(
    async (message: string) => {
      if (publishInFlight.current) throw new Error("publishing");
      publishInFlight.current = true;
      setPublishing(true);
      try {
        // Refuse to overwrite a file someone changed elsewhere since we loaded it.
        const head = await headSha();
        const conflicts = (await Promise.all(dirtyPaths.map(async (path) => {
          const doc = docs[path];
          if (doc.draftBaseHash && doc.draftBaseHash !== doc.baseHash) return path;
          return (await readText(path, head)) !== doc.base ? path : null;
        }))).filter(Boolean);
        if (conflicts.length) {
          const err: any = new Error("conflict");
          err.conflicts = conflicts;
          throw err;
        }
        // Only ship uploads that some content still references.
        const allText = dirtyPaths.map((p) => JSON.stringify(docs[p].value)).join("\n");
        const usedUploads = uploads.filter((u) => allText.includes(u.url));
        const content = await Promise.all(dirtyPaths.map(async (path) => {
          const text = serialize(docs[path].value);
          return { path, text, hash: await baseHash(text) };
        }));
        const changes: FileChange[] = [
          ...content.map(({ path, text }) => ({ path, text })),
          ...usedUploads.flatMap((u) => u.files.map((f) => ({ path: f.path, bytes: f.bytes }))),
        ];
        if (!changes.length) throw new Error("nothing");
        const sha = await commitChanges(changes, message, head);
        setDocs((prev) => {
          const next = { ...prev };
          for (const { path, text, hash } of content) next[path] = { base: text, baseHash: hash, value: prev[path].value };
          return next;
        });
        watchDeploy(sha, usedUploads.map((u) => u.url));
        return sha;
      } finally {
        publishInFlight.current = false;
        setPublishing(false);
      }
    },
    [dirtyPaths, docs, uploads, watchDeploy],
  );

  const value: Store = {
    ready,
    loadError,
    docs,
    get,
    set,
    isDirty,
    dirtyPaths,
    conflictedPaths,
    draftsSaved,
    uploads,
    addUpload,
    previewFor,
    discard,
    publish,
    publishing,
    deploy,
    reload: load,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAdmin() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAdmin outside provider");
  return v;
}
