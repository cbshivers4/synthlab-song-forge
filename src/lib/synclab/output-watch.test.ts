import { describe, expect, it } from "vitest";
import { outputFallback } from "./output-watch";

describe("outputFallback", () => {
  it("falls back to the system output when the chosen device is unplugged", () => {
    expect(outputFallback("iface", "iface", ["default", "speakers"])).toBe("default");
  });
  it("returns to the chosen device when it comes back", () => {
    expect(outputFallback("iface", "", ["default", "iface"])).toBe("restore");
  });
  it("leaves a working output alone", () => {
    expect(outputFallback("iface", "iface", ["default", "iface"])).toBeNull();
    expect(outputFallback(null, "", ["default", "speakers"])).toBeNull();
  });
  it("changes nothing when the browser hides the device list", () => {
    expect(outputFallback("iface", "iface", [])).toBeNull();
  });
});
