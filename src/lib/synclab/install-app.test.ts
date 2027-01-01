import { describe, expect, it } from "vitest";
import { installPlatform, installedDisplayMode } from "./install-app";

describe("home-screen installation", () => {
  it("recognises Android, Apple mobile and desktop browsers", () => {
    expect(installPlatform("Mozilla/5.0 (Linux; Android 15) Chrome/140.0")).toBe("android");
    expect(installPlatform("Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)")).toBe("apple");
    expect(installPlatform("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0")).toBe("other");
  });

  it("recognises an iPad reporting a Mac user agent", () => {
    expect(installPlatform("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5)).toBe("apple");
    expect(installPlatform("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 0)).toBe("other");
  });

  it("recognises either browser display mode or Apple's installed marker", () => {
    expect(installedDisplayMode(true, false)).toBe(true);
    expect(installedDisplayMode(false, true)).toBe(true);
    expect(installedDisplayMode(false, false)).toBe(false);
  });
});
