import { describe, expect, it } from "vitest";
import { connectedInterface, isInterfaceLabel } from "./audio-interface-detect";

describe("audio interface detection", () => {
  it("does not call the screenshot's unknown USB audio device an interface", () => {
    expect(
      connectedInterface(
        [
          { label: "Default - Unknown USB Audio Device (046d:0825)" },
          { label: "Unknown USB Audio Device (046d:0825)" },
          { label: "Default - BlackHole 16ch (Virtual)" },
          { label: "MacBook Pro Microphone (Built-in)" },
        ],
        [{ label: "Screen Recording Audio (Aggregate)" }, { label: "MacBook Pro Speakers" }],
      ),
    ).toBeNull();
  });
  it("does not infer an interface from generic USB peripherals", () => {
    for (const label of [
      "USB Audio Device",
      "USB Microphone",
      "USB PnP Sound Device",
      "Logitech Webcam USB Audio",
      "USB Headphones",
      "RODE NT-USB",
    ]) {
      expect(isInterfaceLabel(label), label).toBe(false);
    }
  });
  it("excludes virtual and headset devices even when a known brand is in the name", () => {
    expect(isInterfaceLabel("Focusrite Loopback (Virtual)")).toBe(false);
    expect(isInterfaceLabel("Scarlett 2i2 (Aggregate)")).toBe(false);
    expect(isInterfaceLabel("Roland USB Headphones")).toBe(false);
  });
  it("keeps recognized interfaces available alongside unknown USB devices", () => {
    expect(
      connectedInterface(
        [{ label: "Unknown USB Audio Device (046d:0825)" }],
        [{ label: "Default - Scarlett 2i2 USB" }],
        "Unknown USB Audio Device (046d:0825)",
      ),
    ).toBe("Scarlett 2i2 USB");
    expect(isInterfaceLabel("USB Audio Interface")).toBe(true);
  });
  it("reports no interface for built-in and Bluetooth devices only", () => {
    expect(
      connectedInterface(
        [{ label: "MacBook Pro Microphone (Built-in)" }, { label: "AirPods Pro (Bluetooth)" }],
        [{ label: "MacBook Pro Speakers" }],
      ),
    ).toBeNull();
  });
  it("finds a USB interface by brand, ignoring Chrome's Default prefix", () => {
    expect(
      connectedInterface([
        { label: "Default - Scarlett 2i2 USB" },
        { label: "Built-in Microphone" },
      ]),
    ).toBe("Scarlett 2i2 USB");
  });
  it("treats a Volt 1 as an interface but not a Bluetooth headset", () => {
    expect(isInterfaceLabel("Volt 1")).toBe(true);
    expect(isInterfaceLabel("Bose QC45 Hands-Free (Bluetooth)")).toBe(false);
  });
  it("prefers the interface the user picked", () => {
    expect(connectedInterface([{ label: "Volt 1" }, { label: "MOTU M2" }], [], "MOTU M2")).toBe(
      "MOTU M2",
    );
  });
});
