import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { faderGain } from "@/lib/synclab/fader-taper";
import type { Track } from "@/lib/synclab/types";

type FaderProps = {
  "aria-label"?: string;
  onValueChange?: (values: number[]) => void;
};
const mocks = vi.hoisted(() => ({
  updateTrack: vi.fn(),
  fader: null as FaderProps | null,
}));

vi.mock("@/lib/synclab/store", () => ({
  useStudioFields: () => ({ updateTrack: mocks.updateTrack }),
}));
vi.mock("./mixer/shared", () => ({
  LiveFader: (props: FaderProps) => {
    mocks.fader = props;
    return <span data-testid="instrument-fader" />;
  },
  LiveFaderDb: () => <span>0.0</span>,
}));
vi.mock("./LevelBar", () => ({
  LevelBar: ({ id }: { id: string }) => <span data-meter-id={id} />,
}));
vi.mock("./Scope", () => ({
  Scope: ({ scopeId }: { scopeId: string }) => <span data-scope-id={scopeId} />,
}));

import { InstrumentChannelLevel } from "./InstrumentChannelLevel";

const track = {
  id: "synth-1",
  name: "SYNC 4",
  volume: 0.8,
  color: "red",
} as Track;

describe("InstrumentChannelLevel", () => {
  beforeEach(() => {
    mocks.updateTrack.mockClear();
    mocks.fader = null;
  });

  it("uses the track's real channel for the fader, meter and scope", () => {
    const html = renderToString(createElement(InstrumentChannelLevel, { track }));
    expect(mocks.fader?.["aria-label"]).toBe("SYNC 4 — Channel volume");
    expect(html).toContain('data-meter-id="synth-1"');
    expect(html).toContain('data-scope-id="ch:synth-1"');

    mocks.fader?.onValueChange?.([0.8]);
    expect(mocks.updateTrack).toHaveBeenCalledWith("synth-1", { volume: faderGain(0.8) });
  });
});
