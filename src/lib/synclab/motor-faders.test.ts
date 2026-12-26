import { afterEach, describe, expect, it } from "vitest";
import { clearMotorFaders, motorFaderValue, showMotorFaders } from "./motor-faders";

afterEach(clearMotorFaders);

describe("on-screen motorized faders", () => {
  it("follows the volume applied at each heard step", () => {
    showMotorFaders(new Map([["bass", 0.2]]));
    expect(motorFaderValue("bass")).toBe(0.2);
    showMotorFaders(new Map([["bass", 1.2]]));
    expect(motorFaderValue("bass")).toBe(1.2);
  });
  it("preserves silence as a real fader position", () => {
    showMotorFaders(new Map([["bass", 0]]));
    expect(motorFaderValue("bass")).toBe(0);
  });
  it("leaves channels without read automation under manual control", () => {
    showMotorFaders(new Map([["bass", 0.5]]));
    expect(motorFaderValue("drums")).toBeUndefined();
  });
  it("releases a channel when its lane stops reading or starts writing", () => {
    showMotorFaders(new Map([["bass", 0.5]]));
    showMotorFaders(new Map());
    expect(motorFaderValue("bass")).toBeUndefined();
  });
  it("clears playback positions on stop or project replacement", () => {
    showMotorFaders(new Map([["bass", 0.5], ["drums", 1]]));
    clearMotorFaders();
    expect(motorFaderValue("bass")).toBeUndefined();
    expect(motorFaderValue("drums")).toBeUndefined();
  });
});