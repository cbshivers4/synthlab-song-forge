import { describe, expect, it } from "vitest";
import { wantsPhoneFullscreen } from "./phone-fullscreen";

describe("phone full screen", () => {
  it("applies to phones held either way, not tablets or computers", () => {
    expect(wantsPhoneFullscreen(true, 360, 740)).toBe(true);
    expect(wantsPhoneFullscreen(true, 740, 360)).toBe(true);
    expect(wantsPhoneFullscreen(true, 820, 1180)).toBe(false);
    expect(wantsPhoneFullscreen(false, 360, 740)).toBe(false);
  });
});
