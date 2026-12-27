import {
  AudioLines,
  Disc3,
  Download,
  Grid2x2,
  Mic,
  Music2,
  Piano,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  Wand2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { MARKETING_OPT_IN_KEY } from "@/lib/founder/insights";
import { useApp } from "@/lib/synclab/app-state";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import synclabLogoAsset from "@/assets/synclab-logo-neon.jpg.asset.json";
import studioPhoto from "@/assets/hw-synth.jpg";
import { toast } from "sonner";
import { LegalFooter } from "@/components/legal/LegalPage";
import { openHelp } from "@/components/studio/HelpCenter";
import { LanguagePicker } from "@/components/LanguagePicker";
import { useT } from "@/lib/i18n/language";
import { PhoneAvailabilityNotice } from "./PhoneAvailabilityNotice";

const FEATURES: { icon: React.ReactNode; title: string; body: string }[] = [
  {
    icon: <Music2 className="size-4" />,
    title: "Seven Synthesizers & Guitar",
    body: "Sync 4, Acid Bass (TD-3 style), Poly Synth, Touch Synth, Modular Tech, Granular Synth and a playable Guitar with bass guitars inside.",
  },
  {
    icon: <Disc3 className="size-4" />,
    title: "Drum Machine & Drum Roll",
    body: "50 kits with step sequencing, per-step pitch, velocity, repeats, chance, flam and choke groups.",
  },
  {
    icon: <Grid2x2 className="size-4" />,
    title: "MPC-style Pad Sampler",
    body: "Sample from your microphone or a file, chop a song across the pads automatically, and match its key and tempo.",
  },
  {
    icon: <Mic className="size-4" />,
    title: "Melody Match & Robot Voice",
    body: "Type words to sing on the beat, shape them with a vocoder, and pick from hundreds of robot sayings and machine voices for electro.",
  },
  {
    icon: <Grid2x2 className="size-4" />,
    title: "Song Arranger",
    body: "Lay out intro, verse, bridge and outro, choose what plays in each part, and save your arrangement as a template.",
  },
  {
    icon: <Disc3 className="size-4" />,
    title: "Tape & CD Recorder",
    body: "Reel-to-reel, a cassette deck with named cassettes you can flip, and a CD burner for live CDs — with analog meters and WAV/MP3 export.",
  },
  {
    icon: <SlidersHorizontal className="size-4" />,
    title: "Pro Mixer & Effects Rack",
    body: "Buses, sends, VCA groups and aux returns, with 76 effects built like real gear — including the six-slot Six FX, amps and pedals.",
  },
  {
    icon: <SlidersHorizontal className="size-4" />,
    title: "Mastering & Sound Check",
    body: "Master your song or one you import, and hear it in a car, a club, at home and more before you export.",
  },
  {
    icon: <Mic className="size-4" />,
    title: "Hum to Beat & Convert Voice",
    body: "Beatbox a rhythm or hum a melody into notes, and restyle recorded vocals with 21 voice templates.",
  },
  {
    icon: <Disc3 className="size-4" />,
    title: "DJ Decks",
    body: "Two decks with beat-matching Sync, hot cues, loops, EQ, filter and crossfader — record your set to MP3 or WAV.",
  },
  {
    icon: <Scissors className="size-4" />,
    title: "Video Sampler",
    body: "Chop video to pads, trigger clips from keys or MIDI, and record straight from your camera.",
  },
  {
    icon: <Piano className="size-4" />,
    title: "External MIDI & MIDI Learn",
    body: "Play your hardware synths and drum machines from your tracks, and map any knob, fader or pad on your controller.",
  },
  {
    icon: <Music2 className="size-4" />,
    title: "Live Drummer & Live Keys",
    body: "A session drummer and a keyboard player in dozens of styles — jazz, rock, gospel, hip-hop and more — who take fills on cue and print to your song.",
  },
  {
    icon: <Download className="size-4" />,
    title: "Pro Export",
    body: "Full mix, every track as stems, or one track — WAV, MP3, FLAC up to 96 kHz, plus MIDI files.",
  },
  {
    icon: <SlidersHorizontal className="size-4" />,
    title: "Desktop, Tablet & Phone",
    body: "A full studio on your computer and tablet and a touch studio on your phone — the same projects everywhere, in seven languages.",
  },
];

const AI_TOOLS: { icon: React.ReactNode; title: string; body: string }[] = [
  {
    icon: <Sparkles className="size-4" />,
    title: "AI Co-Producer",
    body: "Ask for chords, basslines, drum patterns, mixing tips or lyrics, then add them to your song.",
  },
  {
    icon: <Wand2 className="size-4" />,
    title: "Generate Stem",
    body: "Describe a part and get an audio clip in your song's key and tempo.",
  },
  {
    icon: <AudioLines className="size-4" />,
    title: "Separate Stems",
    body: "Split a song into vocals, drums, bass, guitar, piano and single drum pieces.",
  },
];

// Hidden until real demo tracks, Detroit photo and quotes are chosen.
const SHOW_PLACEHOLDER_SECTIONS = false;

// PLACEHOLDER audio — replace files in /public/demo with real SYNCLAB demos.
const DEMOS = [
  { title: "Demo track 1 (placeholder)", src: "/demo/demo-1.wav" },
  { title: "Demo track 2 (placeholder)", src: "/demo/demo-2.wav" },
  { title: "Demo track 3 (placeholder)", src: "/demo/demo-3.wav" },
];

const QUOTES = [
  { quote: "Placeholder quote — replace with a real testimonial.", who: "Name, Detroit producer" },
  { quote: "Placeholder quote — replace with a real testimonial.", who: "Name, DJ / artist" },
  { quote: "Placeholder quote — replace with a real testimonial.", who: "Name, beta tester" },
];

const GOOGLE_ICON = (
  <svg
    className="login-google-icon"
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    aria-hidden="true"
  >
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
    />
  </svg>
);

const APPLE_ICON = (
  <svg className="login-oauth-icon fill-current" viewBox="0 0 24 24" aria-hidden>
    <path d="M17.05 20.28c-.98.95-2.05 1.79-3.72 1.79-1.63 0-2.21-1.02-4.14-1.02-1.97 0-2.64 1-4.04 1-1.59 0-2.73-1.58-3.72-3.01-2.02-2.92-3.57-8.25-1.5-11.83.99-1.77 2.81-2.89 4.81-2.89 1.54 0 2.62.91 3.73.91 1.05 0 2.51-1.09 4.38-1.09 1.29 0 3.16.48 4.39 2.09-3.48 1.94-2.92 6.51.59 7.94-.91 2.29-2.29 4.67-3.78 6.11zM13 1c0 2.1-1.63 4.2-3.75 4.2-.2 0-.41-.02-.6-.05.15-2.31 1.87-4.15 3.55-5.15.35-.2.57-.28.8-.28V1z" />
  </svg>
);

/** `next` is a validated same-origin path (an assistant's connect request) to return to after signing in. */
export function WelcomeScreen({ next }: { next?: string | undefined } = {}) {
  const { setStage, setSignedIn } = useApp();
  const t = useT();
  const returnUrl = () =>
    next ? new URL(next, window.location.origin).href : window.location.origin;
  const [mode, setMode] = useState<"signin" | "signup" | "forgot" | "magic" | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [marketingOptIn, setMarketingOptIn] = useState(false);

  const enterStudio = () => {
    if (next) {
      window.location.assign(next);
      return;
    }
    setSignedIn(true);
    setStage("start");
  };

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (active && data.session) enterStudio();
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      if (session) enterStudio();
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const friendlyError = (err: unknown) => {
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("Invalid login credentials"))
      return t("Wrong email or password. Try again, or use Forgot password below.");
    if (msg.includes("Email not confirmed"))
      return t("Confirm your email first — check your inbox for the confirmation link.");
    if (msg.includes("rate limit") || msg.includes("too many"))
      return t("Too many emails right now. Wait a minute and try again.");
    if (msg.includes("at least 6")) return t("Password must be at least 6 characters.");
    if (msg.includes("already registered"))
      return t("That email already has an account — sign in instead.");
    if (msg.includes("valid email")) return t("Enter a valid email address.");
    return err instanceof Error ? err.message : t("Something went wrong. Try again.");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        toast.success(t("Check your email"), {
          description: t(
            "We sent you a password-reset link. Open it on this device to set a new password.",
          ),
        });
        setMode("signin");
        return;
      }
      if (mode === "magic") {
        const { error } = await supabase.auth.signInWithOtp({
          email,
          options: { emailRedirectTo: returnUrl() },
        });
        if (error) throw error;
        toast.success(t("Check your email"), {
          description: t("We sent a sign-in link. Open it on this device — no password needed."),
        });
        setMode(null);
        return;
      }
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: returnUrl() },
        });
        if (error) throw error;
        if (!data.session) {
          toast(t("Check your email"), { description: t("Confirm your address, then sign in.") });
          setMode("signin");
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const oauth = async (provider: "google" | "apple") => {
    try {
      const result = await lovable.auth.signInWithOAuth(provider, {
        redirect_uri: returnUrl(),
      });
      if (result.error) {
        toast.error(result.error.message ?? t("Sign-in failed"));
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Sign-in failed"));
    }
  };

  return (
    <div className="login-screen flex h-[100dvh] flex-col overflow-hidden bg-background text-foreground">
      <img src={studioPhoto} alt="" className="login-photo" />
      <div className="login-inner mx-auto flex min-h-0 w-full flex-1 flex-col">
        {/* Brand line: the mark, the tagline and where it comes from, all in one row. */}
        <header className="login-head shrink-0">
          <img
            src={synclabLogoAsset.url}
            alt="SYNCLAB"
            className="login-logo rounded-xl border border-border object-cover"
          />
          <div className="login-head-copy min-w-0">
            <h1 className="sr-only">SYNCLAB — CREATE. RECORD. PRODUCE. FINISH.</h1>
            <p className="login-tagline font-display font-extrabold leading-tight tracking-tight">
              CREATE. RECORD. PRODUCE. <span className="text-primary">FINISH.</span>
            </p>
            <p className="login-kicker">Detroit Electronic Sound Design</p>
          </div>
        </header>

        {/* Two columns: everything the studio does, and the way in. */}
        <div className="login-cols min-h-0 flex-1">
          <div className="login-side min-w-0">
            <ul className="login-features">
              {FEATURES.map((f) => (
                <li key={f.title} className="login-feature">
                  <span aria-hidden className="login-feature-dot" />
                  <span className="min-w-0">
                    <span className="login-feature-title">{t(f.title)}</span>
                    <span className="login-feature-body">{t(f.body)}</span>
                  </span>
                </li>
              ))}
            </ul>

            <section aria-labelledby="ai-tools" className="login-soon">
              <h2 id="ai-tools" className="login-soon-title">
                {t("AI tools")}
                <span className="login-soon-note">
                  {t("Ready in the studio — 25 AI uses per person per day.")}
                </span>
              </h2>
              <ul className="login-soon-grid">
                {AI_TOOLS.map((f) => (
                  <li key={f.title} className="login-auth login-soon-card">
                    <span className="login-soon-head">
                      <span className="login-soon-icon text-primary">{f.icon}</span>
                      <span className="login-soon-name font-semibold">{t(f.title)}</span>
                    </span>
                    <p className="login-soon-body">{t(f.body)}</p>
                  </li>
                ))}
              </ul>
            </section>

            {SHOW_PLACEHOLDER_SECTIONS && (
              <section id="demo" aria-labelledby="demo-title" className="login-soon">
                <h2 id="demo-title" className="login-soon-title">
                  Hear the demo
                  <span className="login-soon-note">
                    Made in SYNCLAB — no account needed to listen.
                  </span>
                </h2>
                <ul className="login-soon-grid">
                  {DEMOS.map((d) => (
                    <li key={d.src} className="login-auth login-soon-card">
                      <div className="login-soon-body font-semibold">{d.title}</div>
                      <audio controls preload="none" src={d.src} className="w-full" />
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {SHOW_PLACEHOLDER_SECTIONS && (
              <section aria-labelledby="detroit" className="login-soon">
                <h2 id="detroit" className="login-soon-title">
                  Built in <span className="text-primary">Detroit</span>
                </h2>
                <p className="login-soon-body">
                  SYNCLAB is made in Detroit, Michigan — the city that gave the world techno. It’s
                  built by a producer for producers: the sound of the machines that shaped the city,
                  in a studio that opens in your browser.
                </p>
                <ul className="login-soon-grid">
                  {QUOTES.map((q, i) => (
                    <li key={i} className="login-soon-card border-l-2 border-primary pl-3">
                      <p className="login-soon-body italic">“{q.quote}”</p>
                      <p className="login-soon-note">— {q.who}</p>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          {/* Sign-in card */}
          <div className="login-auth login-signin min-w-0">
            <h2 className="login-auth-title">{t("Your studio awaits.")}</h2>
            <p className="login-auth-note">{t("Sign in to SYNCLAB")}</p>

            <Button
              className="login-btn-primary login-trial w-full"
              onClick={() => setMode("signup")}
            >
              {t("START FREE TRIAL")}
            </Button>
            <p className="login-fine login-trial-note">
              {t("14 days free · no card needed for Free Access")}
            </p>
            <p className="login-fine login-browser-note">
              {t("Works in Chrome, Edge, Safari and Firefox. Best on desktop.")}
            </p>
            <PhoneAvailabilityNotice />
            <label className="login-fine login-optin flex cursor-pointer items-start gap-2 text-left">
              <Checkbox
                checked={marketingOptIn}
                onCheckedChange={(v) => {
                  const on = v === true;
                  setMarketingOptIn(on);
                  try {
                    if (on) localStorage.setItem(MARKETING_OPT_IN_KEY, "1");
                    else localStorage.removeItem(MARKETING_OPT_IN_KEY);
                  } catch {
                    /* storage unavailable */
                  }
                }}
                className="mt-0.5"
              />
              <span>{t("Email me SYNCLAB tips, tutorials and offers. Unsubscribe anytime.")}</span>
            </label>

            <div className="login-divider">
              <span className="rounded-full border border-border bg-background px-3 py-0.5">
                {t("or secure login")}
              </span>
            </div>

            <div className="login-row login-provider-row">
              <Button
                variant="outline"
                className="login-btn-provider login-btn-google"
                onClick={() => void oauth("google")}
              >
                {GOOGLE_ICON}
                <span className="login-provider-label">{t("Continue with Google")}</span>
              </Button>
              <Button
                variant="secondary"
                className="login-btn-provider"
                onClick={() => void oauth("apple")}
              >
                {APPLE_ICON}
                <span className="login-provider-label">{t("Continue with Apple")}</span>
              </Button>
            </div>

            {mode ? (
              <form onSubmit={submit} className="login-form space-y-2 pt-1">
                <h2 className="font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  {mode === "signup"
                    ? t("Create your account")
                    : mode === "forgot"
                      ? t("Reset your password")
                      : mode === "magic"
                        ? t("Sign in with an email link")
                        : t("Sign in")}
                </h2>
                <div className="login-form-fields">
                  <Input
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="you@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                  {mode !== "forgot" && mode !== "magic" && (
                    <Input
                      type="password"
                      required
                      minLength={6}
                      autoComplete={mode === "signup" ? "new-password" : "current-password"}
                      placeholder={t("Password")}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  )}
                </div>
                <Button type="submit" className="login-btn-form w-full" disabled={busy}>
                  {busy
                    ? t("WORKING…")
                    : mode === "signup"
                      ? t("CREATE ACCOUNT")
                      : mode === "forgot"
                        ? t("SEND RESET LINK")
                        : mode === "magic"
                          ? t("SEND SIGN-IN LINK")
                          : t("SIGN IN")}
                </Button>
                {mode === "signin" && (
                  <Button
                    variant="link"
                    type="button"
                    className="login-link"
                    onClick={() => setMode("forgot")}
                  >
                    {t("Forgot password?")}
                  </Button>
                )}
                {(mode === "forgot" || mode === "magic") && (
                  <Button
                    variant="link"
                    type="button"
                    className="login-link"
                    onClick={() => setMode("signin")}
                  >
                    {t("Back to sign in")}
                  </Button>
                )}
                {mode !== "forgot" && mode !== "magic" && (
                  <Button
                    variant="link"
                    type="button"
                    className="login-link"
                    onClick={() => setMode(mode === "signup" ? "signin" : "signup")}
                  >
                    {mode === "signup"
                      ? t("Already have an account? Sign in")
                      : t("New here? Create an account")}
                  </Button>
                )}
              </form>
            ) : (
              <div className="login-row">
                <Button
                  variant="outline"
                  className="login-btn-oauth"
                  onClick={() => setMode("signin")}
                >
                  {t("SIGN IN")}
                </Button>
                <Button
                  variant="ghost"
                  className="login-btn-oauth"
                  onClick={() => setMode("signup")}
                >
                  {t("CREATE ACCOUNT")}
                </Button>
              </div>
            )}

            {!mode && (
              <Button variant="link" className="login-link" onClick={() => setMode("magic")}>
                {t("Email me a sign-in link instead")}
              </Button>
            )}

            <ul className="login-plans" aria-label={t("Plans")}>
              <li>
                <strong>PRO</strong> {t("$9.95/month or $119.40/year")}
                <span>{t("Everything except AI tools and mastering")}</span>
              </li>
              <li className="login-plan-top">
                <strong>PREMIUM</strong> {t("$19.95/month or $239.40/year")}
                <span>{t("Everything, with AI tools and mastering")}</span>
              </li>
            </ul>
            <p className="login-fine">{t("Both plans are free for the first 14 days.")}</p>
            <p className="login-fine">
              {t("Free version: make music, but projects can’t be saved.")}
            </p>
          </div>
        </div>

        {/* Legal + help: one thin line along the bottom. */}
        <footer className="login-foot shrink-0">
          <LegalFooter className="login-legal" />
          <Button
            variant="link"
            type="button"
            onClick={() => openHelp("help")}
            className="login-link login-help"
          >
            {t("SYNCLAB Help Center")}
          </Button>
          <LanguagePicker />
        </footer>
      </div>
    </div>
  );
}
