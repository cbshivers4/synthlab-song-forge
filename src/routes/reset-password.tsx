import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import synclabLogoAsset from "@/assets/synclab-logo-neon.jpg.asset.json";
import { authErrorMessage, PASSWORD_MIN_LENGTH, PASSWORD_RULES } from "@/lib/auth-messages";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Set a new password — SYNCLAB" },
      { name: "description", content: "Choose a new password for your SYNCLAB account." },
      { property: "og:title", content: "Set a new password — SYNCLAB" },
      { property: "og:description", content: "Choose a new password for your SYNCLAB account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);
  const [validLink, setValidLink] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    // An expired or already-used link arrives with an error instead of a session.
    const failed = /error(_code|_description)?=/.test(window.location.hash + window.location.search);
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const isRecovery = window.location.hash.includes("type=recovery");
      if (!failed && (data.session || isRecovery)) setValidLink(true);
      setChecking(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      if (session && !failed) setValidLink(true);
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setProblem(null);
    if (password.length < PASSWORD_MIN_LENGTH) {
      setProblem("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirm) {
      setProblem("The two passwords don’t match.");
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      toast.success("Password updated", {
        description: "Use your new password next time you sign in.",
      });
      setPassword("");
      setConfirm("");
      void navigate({ to: "/" });
    } catch (err) {
      setProblem(authErrorMessage(err, "reset"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-blue login-standalone min-h-[100dvh] overflow-y-auto bg-background px-4 py-10 text-foreground">
      <div className="login-auth login-standalone-card mx-auto flex w-full max-w-sm flex-col items-center">
        <img
          src={synclabLogoAsset.url}
          alt="SYNCLAB"
          className="mb-5 size-16 rounded-xl border border-border object-cover"
        />
        <h1 className="font-display text-xl font-semibold">Set a new password</h1>
        {checking ? (
          <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Checking your link…
          </p>
        ) : validLink ? (
          <>
            <p className="mt-1 text-center text-sm text-muted-foreground">
              Choose a new password for your SYNCLAB account.
            </p>
            <form onSubmit={submit} className="login-form mt-6 w-full">
              <div className="login-field">
                <label className="login-label" htmlFor="new-password">
                  New password
                </label>
                <div className="login-pw">
                  <Input
                    id="new-password"
                    type={show ? "text" : "password"}
                    required
                    minLength={PASSWORD_MIN_LENGTH}
                    autoComplete="new-password"
                    autoCapitalize="none"
                    spellCheck={false}
                    aria-describedby="new-password-rules"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className="login-pw-toggle"
                    aria-label={show ? "Hide password" : "Show password"}
                    aria-pressed={show}
                    onClick={() => setShow((v) => !v)}
                  >
                    {show ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
                  </button>
                </div>
                <p id="new-password-rules" className="login-hint">
                  {PASSWORD_RULES}
                </p>
              </div>
              <div className="login-field">
                <label className="login-label" htmlFor="repeat-password">
                  Repeat new password
                </label>
                <Input
                  id="repeat-password"
                  type={show ? "text" : "password"}
                  required
                  minLength={PASSWORD_MIN_LENGTH}
                  autoComplete="new-password"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                />
              </div>
              {problem && (
                <p className="login-problem" role="alert">
                  {problem}
                </p>
              )}
              <Button type="submit" className="login-btn-form w-full" disabled={busy}>
                {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
                {busy ? "WORKING…" : "SAVE NEW PASSWORD"}
              </Button>
            </form>
          </>
        ) : (
          <>
            <p className="mt-2 text-center text-sm text-muted-foreground">
              This password-reset link has expired or was already used. Request a new one from the
              sign-in screen.
            </p>
            <Link
              to="/"
              className="mt-6 inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
            >
              Back to sign in
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
