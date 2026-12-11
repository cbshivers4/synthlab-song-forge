import { useMemo } from "react";
import { PresetBrowser } from "./PresetBrowser";
import { PresetNavigator } from "./PresetNavigator";
import { SYNTH_PRESETS, applyPreset } from "@/lib/synclab/presets";
import { presetBrowserIndex, presetMatchesSynth } from "@/lib/synclab/preset-categories";
import { GRANULAR_PRESET_TYPES } from "@/lib/synclab/granular";
import { useStudio } from "@/lib/synclab/store";
import type { SynthPatch } from "@/lib/synclab/types";

/** The synth's own browser, with a caller-owned patch so auditioning need not create a channel. */
export function SynthSoundPresets({
  style,
  patch,
  onSelect,
}: {
  style: string;
  patch: SynthPatch;
  onSelect: (patch: SynthPatch) => void;
}) {
  const { userPresets } = useStudio();
  const index = useMemo(
    () =>
      presetBrowserIndex(
        SYNTH_PRESETS.filter((p) => presetMatchesSynth(p.category, style)),
        userPresets.map((p) => p.name),
        GRANULAR_PRESET_TYPES,
      ),
    [style, userPresets],
  );
  const choose = (name: string) => {
    const saved = userPresets.find((p) => p.name === name);
    onSelect(saved ?? applyPreset(name));
  };
  return (
    <PresetNavigator
      options={index.order}
      current={patch.name}
      onSelect={choose}
      label="synth preset"
      favScope={`synth:${style}`}
    >
      <PresetBrowser
        index={index}
        current={patch.name}
        onSelect={choose}
        favScope={`synth:${style}`}
        styleHeading={style === "modular" ? "Rack device" : "Style"}
      />
    </PresetNavigator>
  );
}
