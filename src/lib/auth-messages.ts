/**
 * Plain-language messages for sign-in, sign-up and password failures. The sign-in service
 * only requires 6 characters, but it also refuses passwords found in leaked-password lists
 * and says so vaguely; these messages name the real reason so nobody has to guess.
 */

export const PASSWORD_MIN_LENGTH = 6;

export const PASSWORD_RULES =
  "At least 6 characters. Very common or leaked passwords (like “password123”) are not accepted.";

export type AuthContext = "signin" | "signup" | "reset" | "email";

type Failure = { message: string; code: string; reasons: string[] };

function read(err: unknown): Failure {
  const o = (typeof err === "object" && err !== null ? err : {}) as Record<string, unknown>;
  const message = typeof o["message"] === "string" ? o["message"] : "";
  const code = typeof o["code"] === "string" ? o["code"] : "";
  const reasons = Array.isArray(o["reasons"])
    ? o["reasons"].filter((r): r is string => typeof r === "string")
    : [];
  return { message, code, reasons };
}

/** What to tell the person, in English (the screen translates it). */
export function authErrorMessage(err: unknown, context: AuthContext): string {
  const { message, code, reasons } = read(err);
  const m = message.toLowerCase();

  if (code === "weak_password" || m.includes("weak and easy to guess") || m.includes("at least 6")) {
    const short = reasons.includes("length") || m.includes("at least 6");
    if (short) return "Password must be at least 6 characters.";
    return "That password appears in lists of leaked passwords, so it can’t be used. Try a longer one — a few unrelated words work well.";
  }
  if (code === "invalid_credentials" || m.includes("invalid login credentials"))
    return "Wrong email or password. If you joined with Google, use Continue with Google. Otherwise try again or use Forgot password.";
  if (code === "email_not_confirmed" || m.includes("email not confirmed"))
    return "Confirm your email first — check your inbox for the confirmation link.";
  if (
    code === "user_already_exists" ||
    code === "email_exists" ||
    m.includes("already registered")
  )
    return "That email already has an account. Sign in, or use Continue with Google if you joined with Google.";
  if (
    code === "over_email_send_rate_limit" ||
    code === "over_request_rate_limit" ||
    m.includes("rate limit") ||
    m.includes("too many") ||
    m.includes("for security purposes")
  )
    return "Too many emails right now. Wait a minute and try again.";
  if (m.includes("not allowed") && m.includes("email"))
    return "That email address can’t receive mail. Check the spelling and try again.";
  if (code === "email_address_invalid" || code === "validation_failed" || m.includes("valid email"))
    return "Enter a valid email address.";
  if (code === "same_password" || m.includes("different from the old password"))
    return "Choose a password that is different from your current one.";
  if (code === "otp_expired" || m.includes("expired") || m.includes("session missing"))
    return context === "reset"
      ? "This password-reset link has expired or was already used. Request a new one from the sign-in screen."
      : "That link has expired. Ask for a new one.";
  if (m.includes("failed to fetch") || m.includes("network") || m.includes("load failed"))
    return "Can’t reach SYNCLAB right now. Check your connection and try again.";
  return "Something went wrong. Try again.";
}

/**
 * Google refuses to sign people in from the browser built into other apps (Instagram,
 * Facebook, TikTok and similar, or an Android app's embedded page).
 */
export function inAppBrowser(userAgent: string): boolean {
  return /FBAN|FBAV|FB_IAB|Instagram|MicroMessenger|Line\/|TikTok|musical_ly|Snapchat|LinkedInApp|Pinterest|; wv\)/i.test(
    userAgent,
  );
}
