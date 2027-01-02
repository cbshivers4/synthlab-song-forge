import { describe, expect, it } from "vitest";
import { authErrorMessage, inAppBrowser, PASSWORD_MIN_LENGTH } from "./auth-messages";

describe("sign-in and password messages", () => {
  it("asks for no more than the sign-in service does: 6 characters", () => {
    expect(PASSWORD_MIN_LENGTH).toBe(6);
  });

  it("says a leaked password is the reason, not the length", () => {
    const leaked = {
      code: "weak_password",
      message: "Password is known to be weak and easy to guess, please choose a different one.",
      reasons: ["pwned"],
    };
    expect(authErrorMessage(leaked, "signup")).toContain("leaked passwords");
    expect(authErrorMessage(leaked, "signup")).not.toContain("at least 6");
  });

  it("says a short password is too short", () => {
    const short = {
      code: "weak_password",
      message: "Password should be at least 6 characters.",
      reasons: ["length", "pwned"],
    };
    expect(authErrorMessage(short, "signup")).toBe("Password must be at least 6 characters.");
  });

  it("points a wrong password towards Google and Forgot password", () => {
    const msg = authErrorMessage(
      { code: "invalid_credentials", message: "Invalid login credentials" },
      "signin",
    );
    expect(msg).toContain("Continue with Google");
    expect(msg).toContain("Forgot password");
  });

  it("sends an existing email to sign in instead of registering again", () => {
    expect(authErrorMessage({ message: "User already registered" }, "signup")).toContain(
      "already has an account",
    );
  });

  it("explains mistyped email domains and expired reset links", () => {
    expect(
      authErrorMessage(
        { message: "This email address is not allowed. Placeholder domains cannot receive email." },
        "signup",
      ),
    ).toContain("can’t receive mail");
    expect(authErrorMessage({ code: "otp_expired", message: "expired" }, "reset")).toContain(
      "password-reset link has expired",
    );
  });

  it("never shows a raw technical error", () => {
    expect(authErrorMessage(new Error("unexpected_failure: nil pointer"), "signin")).toBe(
      "Something went wrong. Try again.",
    );
    expect(authErrorMessage(new TypeError("Failed to fetch"), "signin")).toContain("connection");
  });

  it("spots browsers built into other apps, where Google sign-in is blocked", () => {
    expect(inAppBrowser("Mozilla/5.0 (iPhone) AppleWebKit Mobile Instagram 300.0")).toBe(true);
    expect(inAppBrowser("Mozilla/5.0 (Linux; Android 14; Pixel; wv) Chrome/120 Mobile")).toBe(true);
    expect(inAppBrowser("Mozilla/5.0 (Linux; Android 14) Chrome/120 Mobile Safari/537.36")).toBe(
      false,
    );
    expect(inAppBrowser("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Version/17.0 Safari/604.1")).toBe(
      false,
    );
  });
});
