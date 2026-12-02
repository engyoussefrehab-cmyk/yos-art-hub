import { useState } from "react";
import { supabase } from "../lib/supabase";
import { Button } from "../ui";

export function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const signIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) setMsg({ ok: false, text: error.message === "Invalid login credentials" ? "البريد الإلكتروني أو كلمة المرور غير صحيحة." : "تعذّر تسجيل الدخول. حاول مرة أخرى." });
    } catch {
      setMsg({ ok: false, text: "تعذّر الاتصال. حاول تسجيل الدخول مرة أخرى." });
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    if (!email.trim()) return setMsg({ ok: false, text: "أدخل بريدك الإلكتروني أولًا." });
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${location.origin}/settings` });
    setMsg(error ? { ok: false, text: "تعذّر إرسال رابط الاستعادة. حاول مرة أخرى." } : { ok: true, text: "إذا كان البريد مرتبطًا بحساب، سيصلك رابط لتعيين كلمة مرور جديدة." });
  };

  return (
    <main className="os-signin flex min-h-screen items-center justify-center px-5 py-10">
      <form onSubmit={signIn} className="w-full max-w-md rounded-[22px] border border-line bg-surface p-6 shadow-xl shadow-fg/5 sm:p-9">
        <img src="/brand/logo-full.png" alt="YR Studio" className="h-9 w-auto" />
        <h1 className="mt-8 text-2xl font-semibold">إدارة الاستديو</h1>
        <p className="mt-1 text-sm text-muted">سجّل الدخول لإدارة العملاء وعروض الأسعار والمشاريع.</p>
        <div className="mt-8 space-y-4">
          <div>
            <label htmlFor="email" className="mb-1.5 block text-xs font-medium text-muted">
              البريد الإلكتروني
            </label>
            <input id="email" type="email" autoComplete="username" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label htmlFor="password" className="mb-1.5 block text-xs font-medium text-muted">
              كلمة المرور
            </label>
            <input id="password" type="password" autoComplete="current-password" required className="input" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
        </div>
        {msg && <p role={msg.ok ? "status" : "alert"} className={`mt-4 text-sm ${msg.ok ? "text-success" : "text-accent"}`}>{msg.text}</p>}
        <Button kind="primary" type="submit" disabled={busy} className="mt-6 w-full py-2.5">
          {busy ? "جارٍ تسجيل الدخول…" : "تسجيل الدخول"}
        </Button>
        <button type="button" onClick={reset} className="mt-4 w-full text-center text-xs text-muted hover:text-fg">
          نسيت كلمة المرور؟
        </button>
      </form>
    </main>
  );
}
