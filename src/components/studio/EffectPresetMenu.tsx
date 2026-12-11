import type { PluginInstance } from "@/lib/synclab/types";
import {
  currentEffectPreset,
  effectPresets,
  effectPresetParams,
} from "@/lib/synclab/effect-presets";
import { withDefaultParams } from "@/lib/synclab/plugins";
import { savedWhere, useMyPresets, withMyPreset, writeMyPresets } from "@/lib/synclab/my-presets";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { PresetNavigator } from "./PresetNavigator";
import { SaveNamedButton } from "./SaveNamedButton";
import { starredIn, useStarred } from "@/lib/synclab/starred-presets";

type Values = Record<string, number>;

export function EffectPresetMenu({
  plugin,
  onParam,
}: {
  plugin: PluginInstance;
  onParam: (id: string, value: number) => void;
}) {
  const scope = `fx:${plugin.defId}`;
  const mine = useMyPresets<Values>(scope);
  const factory = currentEffectPreset(plugin);
  const presets = effectPresets(plugin);
  const params = withDefaultParams(plugin);
  // Like factory presets, "which of mine is loaded" is read from the knob values themselves.
  const myCurrent = factory
    ? undefined
    : mine.find((m) =>
        params.every((p) => Math.abs(p.value - (m.data[p.id] ?? Number.NaN)) < 0.000001),
      );
  const current = factory?.id ?? (myCurrent ? `my:${myCurrent.id}` : undefined);
  const names = new Map<string, string>([
    ...presets.map((p) => [p.id, p.name] as const),
    ...mine.map((m) => [`my:${m.id}`, m.name] as const),
  ]);
  const favorites = starredIn(useStarred(scope), [...names.keys()]);
  const selectPreset = (raw: string) => {
    const id = raw.startsWith("fav:") ? raw.slice(4) : raw;
    if (id.startsWith("my:")) {
      const saved = mine.find((m) => `my:${m.id}` === id);
      if (!saved) return;
      for (const p of params) {
        const v = saved.data[p.id];
        if (typeof v === "number") onParam(p.id, Math.max(p.min, Math.min(p.max, v)));
      }
      return;
    }
    const next = effectPresetParams(plugin, id);
    if (!next) return;
    for (const param of next) onParam(param.id, param.value);
  };
  const save = (name: string) => {
    const values = Object.fromEntries(params.map((p) => [p.id, p.value]));
    void writeMyPresets(scope, withMyPreset(mine, name, values, crypto.randomUUID())).then(
      (where) =>
        (where === "visit" ? toast.error : toast.success)(
          `"${name}" · ${plugin.name} › My presets`,
          {
            description: savedWhere(where),
          },
        ),
    );
  };
  return (
    <div className="fx-preset-strip flex items-center gap-1">
      <div className="min-w-0 flex-1">
        <PresetNavigator
          label={`${plugin.name} preset`}
          options={[...presets.map((p) => p.id), ...mine.map((m) => `my:${m.id}`)]}
          current={current}
          onSelect={selectPreset}
          favScope={scope}
          favName={(id) => names.get(id) ?? plugin.name}
        >
          <Select value={current ?? "custom"} onValueChange={selectPreset}>
            <SelectTrigger className="fx-preset-window" aria-label={`${plugin.name} presets`}>
              <span className="fx-preset-caption">PRESET</span>
              <SelectValue placeholder="Custom" />
            </SelectTrigger>
            <SelectContent className="fx-preset-options">
              {!current && (
                <SelectItem value="custom" disabled>
                  Custom
                </SelectItem>
              )}
              {favorites.length > 0 && (
                <SelectGroup>
                  <SelectLabel>★ Favorites</SelectLabel>
                  {favorites.map((id) => (
                    <SelectItem key={`fav:${id}`} value={`fav:${id}`}>
                      {names.get(id)}
                    </SelectItem>
                  ))}
                </SelectGroup>
              )}
              {mine.length > 0 && (
                <SelectGroup>
                  <SelectLabel>My presets</SelectLabel>
                  {mine.map((m) => (
                    <SelectItem key={m.id} value={`my:${m.id}`}>
                      {m.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              )}
              <SelectGroup>
                {(mine.length > 0 || favorites.length > 0) && (
                  <SelectLabel>Factory presets</SelectLabel>
                )}
                {presets.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </PresetNavigator>
      </div>
      <SaveNamedButton
        iconOnly
        label={`Save ${plugin.name} preset`}
        what={`${plugin.name} preset`}
        defaultName={myCurrent?.name ?? ""}
        onSave={save}
      >
        {myCurrent && (
          <Button
            type="button"
            variant="secondary"
            className="min-h-11 w-full"
            onClick={() => {
              void writeMyPresets(
                scope,
                mine.filter((m) => m.id !== myCurrent.id),
              );
              toast.success(`Deleted "${myCurrent.name}"`);
            }}
          >
            Delete "{myCurrent.name}"
          </Button>
        )}
      </SaveNamedButton>
    </div>
  );
}
