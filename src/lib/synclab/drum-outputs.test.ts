import { describe, expect, it, vi } from "vitest";
import {
  rebuildDrumMachine,
  drumDestination,
  drumMachineFor,
  drumOutputChildren,
  drumSplitChildren,
  mergeDrumChannels,
  outputPads,
  removeDrumChannel,
  separateDrumOutputs,
  splitDrumTracks,
  trackIsAudible,
} from "./drum-outputs";
import { OFFLINE_LIVE, scheduleStep } from "./schedule-step";
import { shareableTrack } from "./collab/sync";
import { SyncLabEngine } from "./audio-engine";
import type { DrumPad, Track, Transport } from "./types";

const pad = (id: string, kind: DrumPad["kind"]): DrumPad => ({
  id,
  kind,
  name: kind,
  volume: 0.4,
  pan: 0,
  pitch: 0,
  decay: 0.2,
  muted: false,
  solo: false,
  steps: [1, 0, 0, 0],
});
const machine = (): Track => ({
  id: "kit",
  kind: "drum",
  name: "KIT",
  color: "grey",
  volume: 0.8,
  pan: 0,
  muted: false,
  solo: false,
  armed: true,
  frozen: false,
  hidden: false,
  input: "Internal",
  bus: "drums",
  steps: 4,
  pads: [pad("kick", "kick"), pad("snare", "snare")],
  drumPatterns: [[pad("kick", "kick"), pad("snare", "snare")]],
  drumBanksVersion: 1,
  drumSequences: [
    [{ steps: 4, hits: { kick: { steps: [0, 1, 0, 0] }, snare: { steps: [0, 0, 1, 0] } } }],
  ],
});
function uid() {
  let n = 0;
  return () => `new-${++n}`;
}
const tp = {
  bpm: 120,
  bars: 4,
  playing: true,
  loop: false,
  swing: 0,
  metronome: false,
} as Transport;
const engine = () => ({
  playDrum: vi.fn(),
  playNote: vi.fn(),
  playClip: vi.fn(),
  playSample: vi.fn(),
});

describe("individual drum mixer channels", () => {
  it("separates only selected sounds and plays unchecked sounds in the machine without doubling", () => {
    const src = machine();
    const next = splitDrumTracks([src], "kit", uid(), ["kick"]);
    expect(next).toHaveLength(2);
    expect(next[0]!.muted).toBe(false);
    expect(next[0]!.pads!.map((p) => p.muted)).toEqual([true, false]);
    expect(next[0]!.drumPatterns![0]!.map((p) => p.muted)).toEqual([true, false]);
    expect(next[1]!.pads!.map((p) => p.id)).toEqual(["kick"]);
    expect(next[1]!.armed).toBe(false);
    expect(next[0]!.armed).toBe(true);
    expect(Object.keys(next[1]!.drumSequences![0]![0]!.hits)).toEqual(["kick"]);
    const e = engine();
    scheduleStep(e as never, next, tp, 0, 0, OFFLINE_LIVE);
    expect(e.playDrum.mock.calls.map((args) => [args[0], args[1].id])).toEqual([
      ["kit", "snare"], [next[1]!.id, "kick"],
    ]);
  });
  it("leaves the song untouched for empty or unknown sound choices", () => {
    const ts = [machine()];
    expect(splitDrumTracks(ts, "kit", uid(), [])).toBe(ts);
    expect(splitDrumTracks(ts, "kit", uid(), ["missing"])).toBe(ts);
  });
  it("allows more sounds later without duplicate tracks and keeps the way back", () => {
    const ids = uid();
    const first = splitDrumTracks([machine()], "kit", ids, ["kick"]);
    expect(splitDrumTracks(first, "kit", ids, ["kick"])).toBe(first);
    const next = splitDrumTracks(first, "kit", ids, ["snare"]);
    expect(next).toHaveLength(3);
    expect(next[0]!.muted).toBe(true);
    const back = mergeDrumChannels(next, "kit");
    expect(back).toHaveLength(1);
    expect(back[0]!.muted).toBe(false);
    expect(back[0]!.pads!.map((p) => p.muted)).toEqual([false, false]);
  });
  it("retains unchecked mixer outputs and returns edited selected hits to the machine", () => {
    const ids = uid();
    const sep = separateDrumOutputs([machine()], "kit", ids);
    const next = splitDrumTracks(sep, "kit", ids, ["kick"]);
    expect(drumOutputChildren(next, "kit").map((t) => t.drumOutput!.padId)).toEqual(["snare"]);
    expect(drumDestination(next[0]!, "snare", next)).toBe(sep[2]!.id);
    const child = next.find((t) => t.drumSplit?.padId === "kick")!;
    child.pads![0]!.steps = [0, 0, 0, 1];
    const back = mergeDrumChannels(next, "kit");
    expect(back).toHaveLength(1);
    expect(back[0]!.pads![0]!.steps).toEqual([0, 0, 0, 1]);
    expect(back[0]!.pads![1]!.steps).toEqual([1, 0, 0, 0]);
  });

  it("keeps one sequencer and adds unarmed unity-gain sound channels", () => {
    const src = machine();
    const next = separateDrumOutputs([src], src.id, uid());
    expect(next).toHaveLength(3);
    expect(next[0]!.pads).toBe(src.pads);
    expect(next[0]!.armed).toBe(true);
    expect(next.slice(1).map((t) => [t.armed, t.volume, t.gain, t.pads?.length ?? 0])).toEqual([
      [false, 1, 1, 0],
      [false, 1, 1, 0],
    ]);
    expect(drumDestination(next[0]!, "kick", next)).toBe("new-1");
  });
  it("creates missing outputs only, including pads in inactive banks", () => {
    const src = machine();
    src.drumPatterns!.push([pad("ride", "ride")]);
    const next = separateDrumOutputs([src], src.id, uid());
    expect(outputPads(src)).toHaveLength(3);
    expect(separateDrumOutputs(next, src.id, uid())).toHaveLength(4);
  });
  it("saved JSON and collaborator tracks retain routing and mixer edits", () => {
    const next = separateDrumOutputs([machine()], "kit", uid());
    next[1]!.volume = 0.25;
    const restored = JSON.parse(JSON.stringify(next)) as Track[];
    expect(drumDestination(restored[0]!, "kick", restored)).toBe(restored[1]!.id);
    expect(shareableTrack(restored[1]!).drumOutput).toEqual({ parentId: "kit", padId: "kick" });
    expect(restored[1]!.volume).toBe(0.25);
  });
  it("soloing one sound opens its machine, but not another sound", () => {
    const next = separateDrumOutputs([machine()], "kit", uid());
    next[1]!.solo = true;
    expect(next.map((t) => trackIsAudible(t, next))).toEqual([true, true, false]);
  });
  it("soloing the machine opens every sound", () => {
    const next = separateDrumOutputs([machine()], "kit", uid());
    next[0]!.solo = true;
    expect(next.map((t) => trackIsAudible(t, next))).toEqual([true, true, true]);
  });
  it.each(["muted", "deviceBypassed", "frozen"] as const)(
    "machine %s silences its sounds",
    (key) => {
      const next = separateDrumOutputs([machine()], "kit", uid());
      next[0]![key] = true;
      expect(next.map((t) => trackIsAudible(t, next))).toEqual([false, false, false]);
    },
  );
  it("offline scheduling respects sound-channel mute and solo without doubling hits", () => {
    const next = separateDrumOutputs([machine()], "kit", uid());
    next[1]!.solo = true;
    const e = engine();
    scheduleStep(e as never, next, tp, 0, 0, OFFLINE_LIVE);
    expect(e.playDrum).toHaveBeenCalledTimes(1);
    expect(e.playDrum.mock.calls[0]![1].id).toBe("kick");
    next[1]!.muted = true;
    e.playDrum.mockClear();
    scheduleStep(e as never, next, tp, 0, 0, OFFLINE_LIVE);
    expect(e.playDrum).not.toHaveBeenCalled();
  });
  it("live scheduling keeps muted sounds queued for immediate unmute", () => {
    const next = separateDrumOutputs([machine()], "kit", uid());
    next[1]!.muted = true;
    const e = engine();
    scheduleStep(e as never, next, tp, 0, 0, { ...OFFLINE_LIVE, includeSilenced: true });
    expect(e.playDrum).toHaveBeenCalledTimes(2);
  });
  it("deleting a sound falls back safely; deleting the machine removes empty outputs", () => {
    const next = separateDrumOutputs([machine()], "kit", uid());
    const removed = removeDrumChannel(next, "new-1");
    expect(drumDestination(removed[0]!, "kick", removed)).toBe("kit");
    expect(removeDrumChannel(next, "kit")).toEqual([]);
  });
  it("splits banks and rhythm snapshots, retains a muted backup and plays each hit once", () => {
    const src = machine();
    const split = splitDrumTracks([src], src.id, uid());
    expect(split[0]!.muted).toBe(true);
    expect(split[0]!.pads).toBe(src.pads);
    expect(
      split.slice(1).map((t) => [t.armed, t.pads!.length, t.drumPatterns![0]!.length]),
    ).toEqual([
      [false, 1, 1],
      [false, 1, 1],
    ]);
    expect(Object.keys(split[1]!.drumSequences![0]![0]!.hits)).toEqual(["kick"]);
    const e = engine();
    scheduleStep(e as never, split, tp, 0, 0, OFFLINE_LIVE);
    expect(e.playDrum).toHaveBeenCalledTimes(2);
    expect(src.muted).toBe(false);
  });
  it("converts mixer outputs to tracks while keeping their level and mute", () => {
    const next = separateDrumOutputs([machine()], "kit", uid());
    next[1]!.volume = 0.25;
    next[2]!.muted = true;
    const split = splitDrumTracks(next, "kit", uid());
    expect(split).toHaveLength(3);
    expect(split[1]!.volume).toBeCloseTo(0.2);
    expect(split[1]!.drumOutput).toBeUndefined();
    expect(split[2]!.muted).toBe(true);
  });
  it("never pretends to split printed audio", () => {
    const src = { ...machine(), printedAudio: true };
    const list = [src];
    expect(splitDrumTracks(list, "kit", uid())).toBe(list);
  });
  it("routes real output nodes into the machine and permits direct bus routing", () => {
    const node = () => ({
      gain: { value: 1, setTargetAtTime: vi.fn() },
      pan: { setTargetAtTime: vi.fn() },
      connect: vi.fn(),
      disconnect: vi.fn(),
    });
    const e = new SyncLabEngine();
    const ctx = {
      currentTime: 2,
      createGain: node,
      createStereoPanner: node,
      createAnalyser: node,
    } as unknown as AudioContext;
    e.ctx = ctx;
    vi.spyOn(e, "init").mockReturnValue(ctx);
    const bus = node() as unknown as GainNode;
    vi.spyOn(e, "busNode").mockReturnValue(bus);
    const tracks = separateDrumOutputs([machine()], "kit", uid());
    e.syncMix(tracks);
    const output = e.channel("new-1");
    expect(output.pan.connect).toHaveBeenLastCalledWith(e.channel("kit").input);
    tracks[1]!.solo = true;
    e.syncMix(tracks);
    expect(e.channel("kit").gain.gain.setTargetAtTime).toHaveBeenLastCalledWith(0.8, 2, 0.02);
    expect(e.channel("new-2").gain.gain.setTargetAtTime).toHaveBeenLastCalledWith(0, 2, 0.02);
    tracks[1]!.drumOutput = { ...tracks[1]!.drumOutput!, direct: true };
    e.syncMix(tracks);
    expect(output.pan.connect).toHaveBeenLastCalledWith(bus);
    expect(output.pan.disconnect).toHaveBeenLastCalledWith(e.channel("kit").input);
  });
  it("folds split tracks back into one machine and keeps the edits", () => {
    const split = splitDrumTracks([machine()], "kit", uid());
    expect(drumSplitChildren(split, "kit")).toHaveLength(2);
    const kick = split.find((t) => t.drumSplit?.padId === "kick")!;
    kick.drumSequences = [[{ steps: 4, hits: { kick: { steps: [0, 0, 0, 1] } } }]];
    const back = mergeDrumChannels(split, "kit");
    expect(back).toHaveLength(1);
    const m = back[0]!;
    expect(m.muted).toBe(false);
    expect(m.drumOutputs).toBeUndefined();
    expect(m.drumSequences?.[0]?.[0]?.hits["kick"]?.steps).toEqual([0, 0, 0, 1]);
    expect(m.drumSequences?.[0]?.[0]?.hits["snare"]?.steps).toEqual([0, 0, 1, 0]);
    expect(drumSplitChildren(back, "kit")).toHaveLength(0);
  });
  it("returns separate mixer channels to the machine channel", () => {
    const sep = separateDrumOutputs([machine()], "kit", uid());
    expect(drumOutputChildren(sep, "kit")).toHaveLength(2);
    const back = mergeDrumChannels(sep, "kit");
    expect(back).toHaveLength(1);
    expect(back[0]!.drumOutputs).toBeUndefined();
    expect(back[0]!.muted).toBe(false);
    expect(drumDestination(back[0]!, "kick", back)).toBe("kit");
  });
  it("keeps a recording made on a split track as its own track", () => {
    const split = splitDrumTracks([machine()], "kit", uid());
    const recorded = split.find((t) => t.drumSplit?.padId === "kick")!;
    recorded.printedAudio = true;
    const back = mergeDrumChannels(split, "kit");
    expect(back).toHaveLength(2);
    expect(back[0]!.muted).toBe(false);
    const kept = back.find((t) => t.id === recorded.id)!;
    expect(kept.drumSplit).toBeUndefined();
    expect(kept.printedAudio).toBe(true);
  });
  it("leaves a machine that was never split or separated untouched", () => {
    const list = [machine()];
    expect(mergeDrumChannels(list, "kit")).toBe(list);
  });
  it("finds the way back from a split track, including songs split before the link was saved", () => {
    const split = splitDrumTracks([machine()], "kit", uid());
    expect(drumMachineFor(split[1]!, split)).toBe("kit");
    expect(drumMachineFor(split[0]!, split)).toBe("kit");
    const legacy = split.map((t) => {
      const { drumSplit: _link, ...rest } = t;
      return rest as Track;
    });
    expect(drumSplitChildren(legacy, "kit")).toHaveLength(2);
    expect(drumMachineFor(legacy[2]!, legacy)).toBe("kit");
    const back = mergeDrumChannels(legacy, "kit");
    expect(back.map((t) => t.id)).toEqual(["kit"]);
    expect(back[0]!.muted).toBe(false);
  });
  it("rebuilds one machine from the split tracks after the original machine was deleted", () => {
    const split = splitDrumTracks([machine()], "kit", uid());
    const pads = outputPads(machine()).map((p) => p.id);
    for (const orphans of [
      split.filter((t) => t.id !== "kit"),
      // A song split before the link to the machine was saved.
      split
        .filter((t) => t.id !== "kit")
        .map((t) => {
          const { drumSplit: _link, ...rest } = t;
          return rest as Track;
        }),
    ]) {
      const handle = orphans[1]!;
      expect(drumMachineFor(handle, orphans)).toBe(handle.id);
      const back = rebuildDrumMachine(orphans, handle.id, uid())!;
      expect(back.tracks).toHaveLength(1);
      const rebuilt = back.tracks[0]!;
      expect(rebuilt.id).toBe(back.machineId);
      expect(rebuilt.name).toBe(machine().name);
      expect(rebuilt.muted).toBe(false);
      expect(rebuilt.armed).toBe(false);
      expect(rebuilt.drumSplit).toBeUndefined();
      expect(outputPads(rebuilt).map((p) => p.id)).toEqual(pads);
      expect(drumMachineFor(rebuilt, back.tracks)).toBeUndefined();
    }
  });
  it("offers no way back on an ordinary drum machine", () => {
    const list = [machine(), { ...machine(), id: "other", name: "KIT 2" }];
    expect(drumMachineFor(list[0]!, list)).toBeUndefined();
    expect(drumMachineFor(list[1]!, list)).toBeUndefined();
  });
});
