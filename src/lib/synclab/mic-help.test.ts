import { describe, expect, it } from "vitest";
import { androidMicHelp } from "./mic";

describe("androidMicHelp", () => {
  it("sends the Play Store app to Chrome's site settings, not a missing address bar", () => {
    const text = androidMicHelp(true);
    expect(text).toContain("Site settings");
    expect(text).toContain("synclabsapp.com");
    expect(text).not.toContain("left of the address");
  });
  it("keeps the address-bar steps in the normal browser", () => {
    expect(androidMicHelp(false)).toContain("left of the address");
  });
});
