import { useState } from "react";
import { Circle, Play, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  PHONE_ACCENTS,
  PHONE_BACKGROUNDS,
  PHONE_COLORS_DEFAULTS,
  accentTooFaint,
  hueColor,
  phoneBackground,
  phoneColorVars,
  setPhoneColors,
  usePhoneColors,
  type PhoneBackground,
} from "@/lib/synclab/phone-colors";

const BACKGROUNDS: [PhoneBackground, string][] = [
  ["graphite", "Graphite"],
  ["black", "Black"],
  ["charcoal", "Charcoal"],
  ["midnight", "Midnight"],
  ["custom", "Custom"],
];

/** Appearance → Phone colours. Changes preview at once; Save theme keeps them on this phone only. */
export function PhoneColorSettings() {
  const colors = usePhoneColors();
  const [hue, setHue] = useState(170);
  const [brightness, setBrightness] = useState(55);
  const [hex, setHex] = useState(colors.accent);
  const [saved, setSaved] = useState(true);
  const change = (patch: Parameters<typeof setPhoneColors>[0]) => {
    setPhoneColors(patch);
    setSaved(false);
  };
  const accent = (value: string) => {
    setHex(value);
    change({ accent: value });
  };
  const vars = phoneColorVars(colors);
  return (
    <section className="panel pz-colors p-3" aria-label="Phone colours">
      <h3 className="mb-1 text-sm font-bold">Phone colours</h3>
      <p className="mb-3 text-xs text-muted-foreground">
        Only this phone changes — your songs and the computer version keep their own look. Level
        meters always stay green, yellow and red.
      </p>

      <h4>Background</h4>
      <div className="pz-color-row" role="group" aria-label="Phone background">
        {BACKGROUNDS.map(([id, label]) => (
          <Button
            key={id}
            variant="outline"
            aria-pressed={colors.background === id}
            onClick={() => change({ background: id })}
          >
            <i
              style={{
                background: id === "custom" ? colors.customBackground : PHONE_BACKGROUNDS[id],
              }}
            />
            {label}
          </Button>
        ))}
        {colors.background === "custom" && (
          <label className="pz-color-pick">
            Pick
            <input
              type="color"
              aria-label="Custom background colour"
              value={colors.customBackground}
              onChange={(event) => change({ customBackground: event.target.value })}
            />
          </label>
        )}
      </div>

      <h4>Accent colour</h4>
      <div className="pz-swatches" role="group" aria-label="Accent colour">
        {PHONE_ACCENTS.map((swatch) => (
          <button
            key={swatch}
            type="button"
            aria-label={`Accent ${swatch}`}
            aria-pressed={colors.accent === swatch}
            style={{ background: swatch }}
            onClick={() => accent(swatch)}
          />
        ))}
      </div>
      <div className="pz-color-custom">
        <label>
          Hue
          <input
            type="range"
            min={0}
            max={360}
            value={hue}
            aria-label="Accent hue"
            onChange={(event) => {
              const next = Number(event.target.value);
              setHue(next);
              accent(hueColor(next, brightness));
            }}
          />
        </label>
        <label>
          Brightness
          <input
            type="range"
            min={20}
            max={90}
            value={brightness}
            aria-label="Accent brightness"
            onChange={(event) => {
              const next = Number(event.target.value);
              setBrightness(next);
              accent(hueColor(hue, next));
            }}
          />
        </label>
        <label>
          Hex
          <Input
            value={hex}
            maxLength={7}
            aria-label="Accent hex colour"
            placeholder="#22d3ee"
            onChange={(event) => {
              const next = event.target.value.trim();
              setHex(next);
              if (/^#[0-9a-f]{6}$/i.test(next)) change({ accent: next });
            }}
          />
        </label>
      </div>
      {accentTooFaint(colors) && (
        <p className="pz-color-warning" role="alert">
          <TriangleAlert aria-hidden="true" /> This accent is hard to see on this background. Pick a
          brighter or darker one.
        </p>
      )}

      <h4>Track colours</h4>
      <div className="pz-color-row" role="group" aria-label="Track colours">
        {colors.tracks.map((color, i) => (
          <label key={i} className="pz-color-pick">
            {i + 1}
            <input
              type="color"
              aria-label={`Track colour ${i + 1}`}
              value={color}
              onChange={(event) =>
                change({
                  tracks: colors.tracks.map((old, n) => (n === i ? event.target.value : old)),
                })
              }
            />
          </label>
        ))}
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Used on the phone timeline for tracks whose own colour is red. Red is kept for recording, so
        a red picked here goes back to its default.
      </p>

      <h4>Record button</h4>
      <div className="pz-color-row" role="group" aria-label="Record button colour">
        <Button
          variant="outline"
          aria-pressed={colors.record === "red"}
          onClick={() => change({ record: "red" })}
        >
          Red
        </Button>
        <Button
          variant="outline"
          aria-pressed={colors.record === "accent"}
          onClick={() => change({ record: "accent" })}
        >
          Same as accent
        </Button>
      </div>

      <h4>Preview</h4>
      <div
        className="pz-color-preview"
        aria-label="Colour preview"
        style={{ background: phoneBackground(colors), color: vars["--foreground"] }}
      >
        <span style={{ color: vars["--pz-rec"] }}>
          <Circle className="fill-current" />
        </span>
        <span style={{ color: colors.accent }}>
          <Play className="fill-current" />
        </span>
        <span style={{ background: vars["--surface"] }}>BAR 5 · BEAT 3</span>
        <span style={{ background: colors.accent, color: vars["--primary-foreground"] }}>
          Active
        </span>
      </div>

      <div className="pz-color-row">
        <Button
          disabled={saved}
          onClick={() => {
            setPhoneColors({}, true);
            setSaved(true);
          }}
        >
          {saved ? "Theme saved" : "Save theme"}
        </Button>
        <Button
          variant="outline"
          onClick={() => {
            setHex(PHONE_COLORS_DEFAULTS.accent);
            setPhoneColors(PHONE_COLORS_DEFAULTS, true);
            setSaved(true);
          }}
        >
          Reset
        </Button>
      </div>
    </section>
  );
}
