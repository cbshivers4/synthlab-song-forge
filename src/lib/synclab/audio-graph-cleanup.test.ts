import { afterEach, describe, expect, it, vi } from "vitest";
import { SyncLabEngine } from "./audio-engine";
import { onDispose } from "./fx-dsp";
import type { PluginInstance } from "./types";

type MockNode = AudioNode & {
  disconnect: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
};

const param = () => ({
  value: 1,
  cancelScheduledValues: vi.fn(),
  setTargetAtTime: vi.fn(),
  setValueAtTime: vi.fn(),
  linearRampToValueAtTime: vi.fn(),
});

const node = () =>
  ({
    connect: vi.fn(),
    disconnect: vi.fn(),
    stop: vi.fn(),
    gain: param(),
    pan: param(),
    offset: param(),
  }) as unknown as MockNode;

const plugin = (id: string) =>
  ({ id, kind: "gain", bypass: false, params: [] }) as unknown as PluginInstance;

function installChannel(engine: SyncLabEngine, id = "track") {
  const insert = node();
  const ch = {
    input: node(),
    trim: node(),
    gain: node(),
    pan: node(),
    meter: node(),
    sendReverb: node(),
    sendDelay: node(),
    sendChorus: node(),
    synthReverbScale: node(),
    synthChorusScale: node(),
    bus: "master",
    insertNodes: [insert],
    insertKey: "old",
    insertOut: node(),
  };
  (Reflect.get(engine, "channels") as Map<string, typeof ch>).set(id, ch);
  return { ch, insert };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("audio graph cleanup", () => {
  it("removing a channel releases its modulation source, meter tap, effect nodes and retained references", () => {
    vi.useFakeTimers();
    vi.stubGlobal("window", { setTimeout });
    const engine = new SyncLabEngine();
    engine.ctx = { currentTime: 2 } as AudioContext;
    const { ch, insert } = installChannel(engine);
    const effect = plugin("effect-one");
    const dispose = vi.fn();
    onDispose(insert, dispose);

    const insertLists = Reflect.get(engine, "insertLists") as Map<string, PluginInstance[]>;
    insertLists.set("track", [effect]);
    const liveParams = Reflect.get(engine, "liveParams") as Map<string, () => void>;
    liveParams.set("track:effect-one:level", vi.fn());
    const automated = Reflect.get(engine, "automatedPluginParams") as Map<string, unknown>;
    automated.set("track:effect-one:level", {});
    const paramMap = Reflect.get(engine, "insertParamMap") as Map<string, string>;
    paramMap.set("track", "old");
    const eqAnalysers = Reflect.get(engine, "eqAnalysers") as Map<string, AudioNode>;
    eqAnalysers.set(effect.id, node());
    const scopes = Reflect.get(engine, "pluginScopes") as Map<string, AudioNode>;
    const effectScope = node();
    scopes.set(effect.id, effectScope);
    scopes.set("ch:track", ch.meter);
    const peakTap = node();
    (Reflect.get(engine, "peakTaps") as WeakMap<AudioNode, AudioNode>).set(ch.meter, peakTap);
    const pitch = { bend: node(), lfo: node(), depth: node(), sum: node() };
    (Reflect.get(engine, "pitchMods") as Map<string, typeof pitch>).set("track", pitch);

    engine.removeChannel("track");
    vi.advanceTimersByTime(35);

    expect(dispose).toHaveBeenCalledOnce();
    expect(pitch.bend.stop).toHaveBeenCalledOnce();
    expect(pitch.lfo.stop).toHaveBeenCalledOnce();
    expect(peakTap.disconnect).toHaveBeenCalledOnce();
    expect(effectScope.disconnect).toHaveBeenCalledOnce();
    for (const item of [
      ch.input,
      ch.trim,
      ch.gain,
      ch.pan,
      ch.meter,
      ch.sendReverb,
      ch.sendDelay,
      ch.sendChorus,
      ch.synthReverbScale,
      ch.synthChorusScale,
      ch.insertOut,
    ])
      expect(item.disconnect).toHaveBeenCalled();
    expect(insertLists.has("track")).toBe(false);
    expect(paramMap.has("track")).toBe(false);
    expect(eqAnalysers.has(effect.id)).toBe(false);
    expect(scopes.has(effect.id)).toBe(false);
    expect(scopes.has("ch:track")).toBe(false);
    expect([...liveParams.keys()].some((key) => key.startsWith("track:"))).toBe(false);
    expect([...automated.keys()].some((key) => key.startsWith("track:"))).toBe(false);
    expect((Reflect.get(engine, "pitchMods") as Map<string, unknown>).has("track")).toBe(false);
  });

  it("removing an effect bus disposes its insert and clears target-owned references", () => {
    const engine = new SyncLabEngine();
    const id = "cb-vocals";
    const target = `bus:${id}`;
    const effect = plugin("bus-effect");
    const input = node();
    const effectNode = node();
    const dispose = vi.fn();
    onDispose(effectNode, dispose);
    (Reflect.get(engine, "buses") as Map<string, AudioNode>).set(id, node());
    (Reflect.get(engine, "busMeters") as Map<string, AudioNode>).set(id, node());
    (Reflect.get(engine, "pluginScopes") as Map<string, AudioNode>).set(`bus:${id}`, node());
    (Reflect.get(engine, "pluginScopes") as Map<string, AudioNode>).set(effect.id, node());
    (Reflect.get(engine, "fxInserts") as Map<string, unknown>).set(target, {
      key: "old",
      input,
      nodes: [effectNode],
    });
    (Reflect.get(engine, "insertLists") as Map<string, PluginInstance[]>).set(target, [effect]);
    (Reflect.get(engine, "liveParams") as Map<string, unknown>).set(
      `${target}:${effect.id}:level`,
      vi.fn(),
    );
    (Reflect.get(engine, "automatedPluginParams") as Map<string, unknown>).set(
      `${target}:${effect.id}:level`,
      {},
    );
    (Reflect.get(engine, "insertParamMap") as Map<string, string>).set(target, "old");
    (Reflect.get(engine, "eqAnalysers") as Map<string, AudioNode>).set(effect.id, node());

    engine.removeBus(id);

    expect(dispose).toHaveBeenCalledOnce();
    expect((Reflect.get(engine, "buses") as Map<string, unknown>).has(id)).toBe(false);
    expect((Reflect.get(engine, "fxInserts") as Map<string, unknown>).has(target)).toBe(false);
    expect((Reflect.get(engine, "insertLists") as Map<string, unknown>).has(target)).toBe(false);
    expect((Reflect.get(engine, "eqAnalysers") as Map<string, unknown>).has(effect.id)).toBe(false);
    expect((Reflect.get(engine, "pluginScopes") as Map<string, unknown>).has(effect.id)).toBe(
      false,
    );
    expect(
      [...(Reflect.get(engine, "liveParams") as Map<string, unknown>).keys()].some((key) =>
        key.startsWith(`${target}:`),
      ),
    ).toBe(false);
  });

  it("removing a plugin from a channel forgets its scope and EQ analyser", () => {
    vi.useFakeTimers();
    vi.stubGlobal("window", { setTimeout });
    const engine = new SyncLabEngine();
    const ctx = { currentTime: 2, createGain: node } as unknown as AudioContext;
    engine.ctx = ctx;
    vi.spyOn(engine, "init").mockReturnValue(ctx);
    const { ch } = installChannel(engine);
    const previous = plugin("retired-effect");
    (Reflect.get(engine, "insertLists") as Map<string, PluginInstance[]>).set("track", [previous]);
    const scopes = Reflect.get(engine, "pluginScopes") as Map<string, AudioNode>;
    scopes.set(previous.id, node());
    const eqAnalysers = Reflect.get(engine, "eqAnalysers") as Map<string, AudioNode>;
    eqAnalysers.set(previous.id, node());
    Reflect.set(
      engine,
      "buildInsertNodes",
      vi.fn(() => []),
    );

    engine.setInserts("track", []);

    expect(scopes.has(previous.id)).toBe(false);
    expect(eqAnalysers.has(previous.id)).toBe(false);
    expect(ch.insertNodes).toEqual([]);
  });
});
