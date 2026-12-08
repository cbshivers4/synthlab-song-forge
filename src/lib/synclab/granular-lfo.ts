import type { LfoParams } from "./types";

export const granularLfoDepth = (lfo: LfoParams) => {
  if (!lfo.on) return 0;
  const amount = Math.max(0, Math.min(1, lfo.amount));
  return (
    amount *
    (lfo.destination === "filter"
      ? 2000
      : lfo.destination === "volume"
        ? 0.4
        : lfo.destination === "pan"
          ? 1
          : 50)
  );
};

/** Branch-only modulation: never disconnect a sounding grain or its amplifier. */
export function granularLfos(
  ctx: BaseAudioContext,
  filter: AudioParam,
  volume: AudioParam,
  t0: number,
) {
  const pitch = ctx.createGain();
  const pan = ctx.createGain();
  const controls: {
    source: OscillatorNode;
    depth: GainNode;
    destination: LfoParams["destination"];
  }[] = [];
  const connectTarget = (node: GainNode, destination: LfoParams["destination"]) => {
    if (destination === "filter") node.connect(filter);
    else if (destination === "volume") node.connect(volume);
    else if (destination === "pan") node.connect(pan);
    else node.connect(pitch);
  };
  return {
    update(lfos: LfoParams[]) {
      const now = Math.max(t0, ctx.currentTime);
      lfos.forEach((lfo, i) => {
        let control = controls[i];
        if (!control) {
          const source = ctx.createOscillator();
          const depth = ctx.createGain();
          depth.gain.value = 0;
          source.connect(depth);
          connectTarget(depth, lfo.destination);
          source.start(now);
          control = { source, depth, destination: lfo.destination };
          controls.push(control);
        }
        if (control.destination !== lfo.destination) {
          control.depth.disconnect();
          connectTarget(control.depth, lfo.destination);
          control.destination = lfo.destination;
        }
        control.source.type = lfo.wave;
        control.source.frequency.setTargetAtTime(
          Math.max(0.05, Math.min(20, lfo.rate)),
          now,
          0.015,
        );
        control.depth.gain.setTargetAtTime(granularLfoDepth(lfo), now, 0.015);
      });
      controls
        .slice(lfos.length)
        .forEach((control) => control.depth.gain.setTargetAtTime(0, now, 0.015));
    },
    connect(detune: AudioParam, stereo: AudioParam) {
      pitch.connect(detune);
      pan.connect(stereo);
    },
    disconnect(detune: AudioParam, stereo: AudioParam) {
      pitch.disconnect(detune);
      pan.disconnect(stereo);
    },
    dispose() {
      for (const { source, depth } of controls) {
        source.stop();
        source.disconnect();
        depth.disconnect();
      }
      pitch.disconnect();
      pan.disconnect();
    },
  };
}
