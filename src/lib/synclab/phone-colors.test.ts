import { describe, expect, it } from "vitest";
import {
  PHONE_COLORS_DEFAULTS,
  PHONE_RECORD_RED,
  PHONE_TRACK_COLORS,
  looksRed,
  phoneTrackColor,
  accentTooFaint,
  contrastRatio,
  phoneColorVars,
  sanitizePhoneColors,
} from "./phone-colors";
import { pushRecent } from "./phone-recent";

describe("phone colour settings", () => {
  it("opens in graphite grey with the teal accent", () => {
    const vars = phoneColorVars(PHONE_COLORS_DEFAULTS);
    expect(vars["--background"]).toBe("#15191c");
    expect(vars["--surface"]).toBe("#30383b");
    expect(vars["--primary"]).toBe("#45c8b5");
  });

  it("the record button is red unless it is set to follow the accent", () => {
    expect(phoneColorVars(PHONE_COLORS_DEFAULTS)["--pz-rec"]).toBe(PHONE_RECORD_RED);
    const follow = sanitizePhoneColors({ accent: "#22d3ee", record: "accent" });
    expect(phoneColorVars(follow)["--pz-rec"]).toBe("#22d3ee");
  });

  it("picks black text on a light accent and white text on a dark one", () => {
    expect(phoneColorVars(sanitizePhoneColors({ accent: "#facc15" }))["--primary-foreground"]).toBe(
      "#000000",
    );
    expect(phoneColorVars(sanitizePhoneColors({ accent: "#1d2a8a" }))["--primary-foreground"]).toBe(
      "#ffffff",
    );
  });

  it("warns when the accent is too close to the background", () => {
    expect(accentTooFaint(sanitizePhoneColors({ background: "black", accent: "#141416" }))).toBe(
      true,
    );
    expect(accentTooFaint(PHONE_COLORS_DEFAULTS)).toBe(false);
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 0);
  });

  it("ignores broken stored values", () => {
    expect(sanitizePhoneColors({ background: "neon", accent: "red", record: 3 })).toEqual(
      PHONE_COLORS_DEFAULTS,
    );
  });
});

describe("phone track colours", () => {
  it("red is used only for recording: no palette colour is red", () => {
    expect(looksRed(PHONE_RECORD_RED)).toBe(true);
    expect(PHONE_TRACK_COLORS.some(looksRed)).toBe(false);
  });

  it("a red track shows its palette colour on the phone; other tracks keep their own", () => {
    expect(phoneTrackColor("#ef4444", 0, PHONE_TRACK_COLORS)).toBe(PHONE_TRACK_COLORS[0]);
    expect(phoneTrackColor("#ff3b5c", 9, PHONE_TRACK_COLORS)).toBe(PHONE_TRACK_COLORS[1]);
    expect(phoneTrackColor("#facc15", 3, PHONE_TRACK_COLORS)).toBe("#facc15");
    // The built-in red track colour is swapped too; the built-in teal is kept.
    expect(phoneTrackColor("oklch(0.75 0.19 30)", 5, PHONE_TRACK_COLORS)).toBe(
      PHONE_TRACK_COLORS[5],
    );
    expect(phoneTrackColor("oklch(0.78 0.16 195)", 0, PHONE_TRACK_COLORS)).toBe(
      "oklch(0.78 0.16 195)",
    );
  });

  it("a red picked for the palette falls back to that slot's default", () => {
    const colors = sanitizePhoneColors({ tracks: ["#ff0000", "#00ff88"] });
    expect(colors.tracks[0]).toBe(PHONE_TRACK_COLORS[0]);
    expect(colors.tracks[1]).toBe("#00ff88");
    expect(phoneColorVars(colors)["--track-2"]).toBe("#00ff88");
  });
});

describe("recently opened phone tools", () => {
  it("keeps the newest first, without repeats, at most six", () => {
    expect(pushRecent(["drums", "synth"], "synth")).toEqual(["synth", "drums"]);
    expect(pushRecent(["a", "b", "c", "d", "e", "f"], "g")).toEqual(["g", "a", "b", "c", "d", "e"]);
  });
});
