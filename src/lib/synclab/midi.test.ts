import { describe, expect, it } from "vitest";
import {
  addVirtualInput,
  claimMidiNotes,
  feedVirtualInput,
  removeVirtualInput,
  subscribe,
  midiInputEnabled,
  toggleMidiInput,
} from "./midi";

describe("focused MIDI note consumers", () => {
  it("delivers a live key press synchronously without a timer or grid wait", () => {
    const received: string[] = [];
    const stop = subscribe(null, "keys", (msg) => received.push(msg.type));
    feedVirtualInput("keys", new Uint8Array([0x90, 60, 100]));
    expect(received).toEqual(["on"]);
    feedVirtualInput("keys", new Uint8Array([0x80, 60, 0]));
    expect(received).toEqual(["on", "off"]);
    stop();
  });
  it("keeps rapid repeated notes and releases on the same keyboard", () => {
    const received: string[] = [];
    const stop = subscribe(null, "keys", (msg) => received.push(msg.type));
    for (let i = 0; i < 3; i++) {
      feedVirtualInput("keys", new Uint8Array([0x90, 60, 100]));
      feedVirtualInput("keys", new Uint8Array([0x80, 60, 0]));
    }
    expect(received).toEqual(["on", "off", "on", "off", "on", "off"]);
    stop();
  });
  it("still suppresses mirrored on/off messages from a second controller port", () => {
    const received: string[] = [];
    const stop = subscribe(null, "all", (msg) => received.push(msg.type));
    feedVirtualInput("keys", new Uint8Array([0x90, 60, 100]));
    feedVirtualInput("daw", new Uint8Array([0x90, 60, 100]));
    feedVirtualInput("keys", new Uint8Array([0x80, 60, 0]));
    feedVirtualInput("daw", new Uint8Array([0x80, 60, 0]));
    expect(received).toEqual(["on", "off"]);
    stop();
  });
  it("keeps fast USB re-strikes while filtering a mirrored DAW port", () => {
    type Port = {
      id: string;
      name: string;
      onmidimessage: ((e: { data: Uint8Array }) => void) | null;
    };
    const keys: Port = { id: "usb", name: "USB keyboard", onmidimessage: null };
    const daw: Port = { id: "daw", name: "DAW port", onmidimessage: null };
    const received: string[] = [];
    const stop = subscribe(
      {
        inputs: new Map([
          [keys.id, keys],
          [daw.id, daw],
        ]),
        onstatechange: null,
      },
      "all",
      (msg) => received.push(msg.type),
    );
    for (let i = 0; i < 3; i++) {
      for (const data of [new Uint8Array([0x90, 60, 100]), new Uint8Array([0x80, 60, 0])]) {
        keys.onmidimessage?.({ data });
        daw.onmidimessage?.({ data });
      }
    }
    expect(received).toEqual(["on", "off", "on", "off", "on", "off"]);
    stop();
    expect(keys.onmidimessage).toBeNull();
    expect(daw.onmidimessage).toBeNull();
  });
  it("receives two enabled controllers and excludes an unselected third controller", () => {
    const ports = [
      { id: "keys", name: "Keys" },
      { id: "pads", name: "Pads" },
      { id: "other", name: "Other" },
    ];
    let selection = toggleMidiInput(null, "keys", true, ports);
    selection = toggleMidiInput(selection, "pads", true, ports);
    expect(midiInputEnabled(selection, "keys")).toBe(true);
    expect(midiInputEnabled(selection, "pads")).toBe(true);
    expect(midiInputEnabled(selection, "other")).toBe(false);
    const received: number[] = [];
    const stop = subscribe(null, selection ?? "", (msg) => {
      if (msg.type === "on") received.push(msg.pitch);
    });
    feedVirtualInput("keys", new Uint8Array([0x90, 60, 100]));
    feedVirtualInput("pads", new Uint8Array([0x90, 36, 100]));
    feedVirtualInput("other", new Uint8Array([0x90, 72, 100]));
    expect(received).toEqual([60, 36]);
    stop();
  });
  it("All devices receives both controllers and can exclude one without disabling the other", () => {
    const ports = [
      { id: "one", name: "One" },
      { id: "two", name: "Two" },
    ];
    const received: number[] = [];
    const stop = subscribe(null, "all", (msg) => {
      if (msg.type === "on") received.push(msg.pitch);
    });
    feedVirtualInput("one", new Uint8Array([0x90, 60, 100]));
    feedVirtualInput("two", new Uint8Array([0x90, 64, 100]));
    expect(received).toEqual([60, 64]);
    const selection = toggleMidiInput("all", "one", false, ports);
    expect(midiInputEnabled(selection, "one")).toBe(false);
    expect(midiInputEnabled(selection, "two")).toBe(true);
    stop();
  });
  it("consumes learned notes once without also playing tracks, preserving CC and other notes", () => {
    const messages: string[] = [];
    const stop = subscribe(null, "test-video", (msg) => messages.push(msg.type));
    addVirtualInput("test-video", "Test keyboard");
    const release = claimMidiNotes(
      (msg) => (msg.type === "on" || msg.type === "off") && msg.pitch === 48,
    );
    feedVirtualInput("test-video", new Uint8Array([0x90, 48, 100]));
    feedVirtualInput("test-video", new Uint8Array([0x80, 48, 0]));
    feedVirtualInput("test-video", new Uint8Array([0x90, 49, 100]));
    feedVirtualInput("test-video", new Uint8Array([0xb0, 7, 100]));
    expect(messages).toEqual(["on", "cc"]);
    release();
    stop();
    removeVirtualInput("test-video");
  });
});
