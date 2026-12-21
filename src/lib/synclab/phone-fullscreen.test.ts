import { describe, expect, it } from "vitest";
import { shouldEnterFullscreen, wantsPhoneFullscreen } from "./phone-fullscreen";

describe("phone full screen", () => {
  it("applies to phones held either way, not tablets or computers", () => {
    expect(wantsPhoneFullscreen(true, 360, 740)).toBe(true);
    expect(wantsPhoneFullscreen(true, 740, 360)).toBe(true);
    expect(wantsPhoneFullscreen(true, 820, 1180)).toBe(false);
    expect(wantsPhoneFullscreen(false, 360, 740)).toBe(false);
  });

  it("asks again on every touch until full screen is on, unless it was left on purpose", () => {
    const base = { phone: true, installed: false, active: false, leftOnPurpose: false };
    expect(shouldEnterFullscreen(base)).toBe(true);
    expect(shouldEnterFullscreen({ ...base, active: true })).toBe(false);
    expect(shouldEnterFullscreen({ ...base, leftOnPurpose: true })).toBe(false);
    expect(shouldEnterFullscreen({ ...base, installed: true })).toBe(false);
    expect(shouldEnterFullscreen({ ...base, phone: false })).toBe(false);
  });
});
