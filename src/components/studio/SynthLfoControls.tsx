import type { LfoParams, LfoWave } from "@/lib/synclab/types";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Knob } from "./Knob";

export function SynthLfoControls({
  trackId,
  lfos,
  onChange,
  tempoSync = true,
}: {
  trackId: string;
  lfos: LfoParams[];
  onChange: (lfos: LfoParams[]) => void;
  tempoSync?: boolean;
}) {
  const edit = (index: number, change: Partial<LfoParams>) =>
    onChange(lfos.map((lfo, i) => (i === index ? { ...lfo, ...change } : lfo)));
  return (
    <div className="grid min-w-0 gap-3 @2xl:grid-cols-2" aria-label="Mod LFO controls">
      {lfos.map((lfo, i) => (
        <section
          key={i}
          className="synth-card min-w-0 rounded-[3px] border border-border bg-surface/80"
          aria-label={`Mod LFO ${i + 1}`}
        >
          <div className="synth-card-head flex flex-wrap items-center gap-2 border-b border-border px-2 py-2">
            <h4 className="font-mono text-xs font-semibold">MOD LFO {i + 1}</h4>
            <Switch
              aria-label={`LFO ${i + 1} on`}
              checked={lfo.on}
              onCheckedChange={(on) => edit(i, { on })}
            />
            <div className="flex flex-wrap gap-1" role="group" aria-label={`LFO ${i + 1} waveform`}>
              {(["sine", "triangle", "sawtooth", "square"] as LfoWave[]).map((wave) => (
                <Button
                  key={wave}
                  size="sm"
                  variant={lfo.wave === wave ? "default" : "outline"}
                  aria-pressed={lfo.wave === wave}
                  aria-label={`LFO ${i + 1} ${wave}`}
                  className="h-8 px-2 text-[10px] uppercase"
                  onClick={() => edit(i, { wave, on: true })}
                >
                  {wave === "sawtooth" ? "SAW" : wave === "triangle" ? "TRI" : wave.toUpperCase()}
                </Button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap items-end gap-3 p-3">
            <Knob
              label="RATE"
              min={0.05}
              max={20}
              step={0.05}
              value={lfo.rate}
              format={(v) => `${v.toFixed(2)} Hz`}
              onChange={(rate) => edit(i, { rate, on: true })}
              {...(tempoSync ? { midiTarget: { id: trackId, param: `synth:lfo:${i}:rate` } } : {})}
            />
            <Knob
              label="AMOUNT"
              value={lfo.amount}
              onChange={(amount) => edit(i, { amount, on: true })}
              {...(tempoSync
                ? { midiTarget: { id: trackId, param: `synth:lfo:${i}:amount` } }
                : {})}
            />
            <label className="flex min-w-0 flex-col gap-1">
              <span className="label-xs">DESTINATION</span>
              <Select
                value={lfo.destination === "wavetable" ? "pitch" : lfo.destination}
                onValueChange={(destination) => {
                  if (
                    destination === "pitch" ||
                    destination === "filter" ||
                    destination === "volume" ||
                    destination === "pan"
                  )
                    edit(i, { destination });
                }}
              >
                <SelectTrigger aria-label={`LFO ${i + 1} destination`} className="h-9 w-28">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(["pitch", "filter", "volume", "pan"] as const).map((dest) => (
                    <SelectItem key={dest} value={dest}>
                      {dest.toUpperCase()}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
            {tempoSync && (
              <label className="flex min-h-9 items-center gap-2">
                <span className="label-xs">TEMPO SYNC</span>
                <Switch
                  aria-label={`LFO ${i + 1} tempo sync`}
                  checked={Boolean(lfo.sync)}
                  onCheckedChange={(sync) => edit(i, { sync })}
                />
              </label>
            )}
          </div>
        </section>
      ))}
    </div>
  );
}
