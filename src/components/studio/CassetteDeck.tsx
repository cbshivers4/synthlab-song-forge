import { memo, useId, useState } from "react";
import {
  ArrowUpFromLine,
  Circle,
  DoorClosed,
  DoorOpen,
  FlipHorizontal2,
  Pause,
  Play,
  Plus,
  Rewind,
  FastForward,
  Square,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { getReelRecorder } from "@/lib/synclab/reel-recorder";
import { reelAngles } from "@/lib/synclab/reel-audio";
import { getTapeMedia, useTapeMedia } from "@/lib/synclab/tape-media";
import {
  CASSETTE_TYPES,
  MAX_NAME,
  brandOf,
  cassetteSideSeconds,
  cassetteType,
  shelfTag,
  shownName,
  sideSeconds,
  type Cassette,
  type CassetteSide,
} from "@/lib/synclab/tape-media-model";
import { Knob } from "./Knob";
import { TapeExportBar } from "./ReelRecorder";
import {
  DeckKey,
  LiveDeckMeters,
  TapeClock,
  TapeSourceControls,
  tapeClock,
  useSteadyTape,
  useTapeValue,
} from "./TapeControls";
import {
  BrandFilter,
  DeleteFromShelfButton,
  SaveToAccountButton,
  TypeOptions,
} from "./ShelfControls";

const HUB = 13;
const PACK = 64;
const packRadius = (fill: number) =>
  Math.sqrt(HUB ** 2 + Math.max(0, Math.min(1, fill)) * (PACK ** 2 - HUB ** 2));

/** A compact cassette drawn as SVG: label with its name and side, window with real tape packs. */
export function CassetteArt({
  cassette,
  side,
  progress = 0,
  seconds = 1,
  compact,
}: {
  cassette: Cassette;
  side: CassetteSide;
  /** tape wound onto the right hub, 0..1 */
  progress?: number;
  seconds?: number;
  compact?: boolean;
}) {
  const type = cassetteType(cassette.typeId);
  const clear = type.shell === "clear" || type.shell === "ice";
  const smoked = type.shell === "smoke";
  const solid = !clear && !smoked;
  const name = shownName(cassette.name, type.name);
  const angles = reelAngles(progress, seconds);
  const clip = `cs-win-${useId().replaceAll(":", "")}`;
  const hub = (cx: number, angle: number) => (
    <g transform={`rotate(${angle} ${cx} 125)`}>
      <circle cx={cx} cy="125" r={HUB} className="cs-hub" />
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <rect
          key={a}
          x={cx - 2}
          y="113"
          width="4"
          height="6"
          className="cs-tooth"
          transform={`rotate(${a} ${cx} 125)`}
        />
      ))}
      <circle cx={cx} cy="125" r="5" className="cs-hub-hole" />
    </g>
  );
  return (
    <svg
      viewBox="0 0 400 250"
      className="cassette-art"
      data-shell={type.shell}
      data-art={type.art}
      data-material={clear ? "clear" : smoked ? "smoked" : "solid"}
      role="img"
      aria-label={`${name}, ${type.name}, side ${side}`}
    >
      <defs>
        <clipPath id={clip}>
          {solid ? (
            <>
              <circle cx="120" cy="125" r="31" />
              <circle cx="280" cy="125" r="31" />
              <rect x="165" y="102" width="70" height="44" rx="5" />
            </>
          ) : (
            <rect x="24" y="65" width="352" height="130" rx="12" />
          )}
        </clipPath>
        <linearGradient id={`${clip}-glass`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" className="cs-clear-hi" />
          <stop offset="0.32" className="cs-clear-lo" />
          <stop offset="0.7" className="cs-clear-lo" />
          <stop offset="1" className="cs-clear-hi" />
        </linearGradient>
        <radialGradient id={`${clip}-tape`}>
          <stop offset="0" className="cs-oxide-hi" />
          <stop offset="1" className="cs-oxide-lo" />
        </radialGradient>
      </defs>
      <rect x="3" y="7" width="394" height="240" rx="15" className="cs-shell-depth" />
      <rect x="3" y="3" width="394" height="240" rx="15" className="cs-shell" />
      <rect x="12" y="12" width="376" height="224" rx="11" className="cs-mould" />
      <g clipPath={`url(#${clip})`}>
        {[120, 280].map((x, i) => {
          const radius = packRadius(i === 0 ? 1 - progress : progress);
          return (
            <g key={x}>
              <circle cx={x} cy="125" r="67" className="cs-reel-well" />
              <circle
                cx={x}
                cy="125"
                r={radius}
                fill={`url(#${clip}-tape)`}
                className="cs-pack-edge"
              />
              {Array.from({ length: Math.max(0, Math.floor((radius - HUB) / 3)) }, (_, n) => (
                <circle key={n} cx={x} cy="125" r={HUB + n * 3} className="cs-winding" />
              ))}
              <circle cx={x} cy="125" r="68" className="cs-mould" />
            </g>
          );
        })}
        <path
          d="M60 146 L39 183 Q39 193 49 193 H351 Q361 193 361 183 L340 146"
          className="cs-tape-run"
        />
        {[42, 358].map((x) => (
          <circle key={x} cx={x} cy="186" r="7" className="cs-roller" />
        ))}
      </g>
      <path d="M22 66H378 M22 194H378 M45 69V176 M355 69V176 M200 73V166" className="cs-ribs" />
      {solid && (
        <>
          <path
            fillRule="evenodd"
            d="M23 65H377V166H23Z M89 125a31 31 0 1 0 62 0a31 31 0 1 0-62 0Z M249 125a31 31 0 1 0 62 0a31 31 0 1 0-62 0Z M170 102h60q5 0 5 5v34q0 5-5 5h-60q-5 0-5-5v-34q0-5 5-5Z"
            className="cs-solid-face"
          />
          {[120, 280].map((x) => (
            <circle key={x} cx={x} cy="125" r="32" className="cs-window-rim" />
          ))}
          <path
            d="M38 83H85 M38 88H85 M38 93H85 M315 83H362 M315 88H362 M315 93H362"
            className="cs-grip"
          />
        </>
      )}
      {hub(120, angles.supply)}
      {hub(280, angles.takeUp)}
      <rect
        x="15"
        y="65"
        width="370"
        height="133"
        rx="8"
        fill={`url(#${clip}-glass)`}
        className="cs-clear-cover"
        clipPath={solid ? `url(#${clip})` : undefined}
      />
      <rect x="25" y="17" width="350" height="46" rx="5" className="cs-label" />
      <rect x="25" y="17" width="350" height="6" rx="2" className="cs-stripe" />
      <rect x="25" y="23" width="350" height="3" className="cs-stripe2" />
      <text x="35" y="52" className="cs-side">
        {side}
      </text>
      <text x="67" y="46" className="cs-name">
        {name.length > 26 ? `${name.slice(0, 25)}…` : name}
      </text>
      <line x1="67" y1="54" x2="359" y2="54" className="cs-rule" />
      <rect x="25" y="166" width="350" height="33" rx="3" className="cs-label" />
      <text x="36" y="189" className="cs-brand">
        {type.brand ?? "SYNCLAB"}
      </text>
      {(!compact || type.brand) && (
        <text x="361" y="187" className="cs-type" textAnchor="end">
          {type.brand
            ? `${type.model ?? ""} ${type.minutes}`.trim()
            : `C${type.minutes} · ${type.formula.toUpperCase()}`}
        </text>
      )}
      <rect
        x={solid ? "165" : "190"}
        y={solid ? "102" : "98"}
        width={solid ? "70" : "20"}
        height="43"
        rx="3"
        className="cs-scale-window"
      />
      {[105, 113, 121, 129, 137].map((y) => (
        <path key={y} d={`M194 ${y}H206`} className="cs-ribs" />
      ))}
      <path d="M86 243 L108 202 H292 L314 243 Z" className="cs-bottom" />
      {[132, 168, 232, 268].map((x) => (
        <circle key={x} cx={x} cy="223" r="6" className="cs-hole" />
      ))}
      <rect x="184" y="214" width="32" height="16" rx="2" className="cs-hole" />
      {[
        [18, 18],
        [382, 18],
        [18, 229],
        [382, 229],
        [200, 236],
      ].map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <circle cx={x} cy={y} r="4" className="cs-screw" />
          <path d={`M${(x ?? 0) - 2} ${y}h4`} className="cs-screw-slot" />
        </g>
      ))}
      <path d="M16 68V153 M28 15H368 M385 77V159" className="cs-specular" />
    </svg>
  );
}

/** The cassette in the deck: its hubs and tape packs follow the counter by themselves. */
function DeckCassette({ cassette, side }: { cassette: Cassette; side: CassetteSide }) {
  const capacity = sideSeconds(cassette.typeId);
  const position = useTapeValue((s) => s.position);
  return (
    <CassetteArt
      cassette={cassette}
      side={side}
      progress={capacity ? Math.min(1, position / capacity) : 0}
      seconds={capacity}
    />
  );
}

export function CassetteDeck() {
  const media = useTapeMedia();
  const m = getTapeMedia();
  const recorder = getReelRecorder();
  // Counter, meters and turning hubs redraw in their own small pieces (see TapeControls).
  const state = useSteadyTape();
  const atStart = useTapeValue((s) => s.position <= 0);
  const cassette = media.cassettes.find((c) => c.id === media.deck.cassetteId) ?? null;
  const type = cassette ? cassetteType(cassette.typeId) : null;
  const capacity = cassette ? sideSeconds(cassette.typeId) : 0;
  const recording = state.mode === "recording";
  const playing = state.mode === "playing";
  const moving = media.deck.motion !== "idle";
  const locked = state.busy || moving;
  const doorOpen = media.deck.doorOpen;
  const loaded = !!cassette && !moving && !doorOpen;
  const status = !cassette
    ? "NO TAPE"
    : moving
      ? media.deck.motion.toUpperCase()
      : state.busy
        ? "WAIT"
        : doorOpen
          ? "DOOR OPEN"
          : state.full
            ? "END OF SIDE"
            : !state.hasTape && state.mode === "stopped"
              ? "BLANK SIDE"
              : state.mode.toUpperCase();
  return (
    <section className="cassette-section flex flex-col gap-3" aria-label="Cassette deck">
      <div
        className="cassette-deck"
        data-recording={recording || undefined}
        data-moving={playing || recording || state.mode === "rewinding" || undefined}
      >
        <header className="deck-brand">
          <div>
            <strong>SYNCLAB</strong> <span>CX-1 STEREO CASSETTE DECK</span>
          </div>
          <div className="deck-lights" aria-label="Tape type">
            {(["Normal", "Chrome", "Metal"] as const).map((f) => (
              <span key={f} data-on={type?.formula === f || undefined}>
                {f.toUpperCase()}
              </span>
            ))}
            <span className="deck-rec-light" data-on={recording || undefined}>
              REC
            </span>
          </div>
        </header>
        <div className="deck-body">
          <div className="deck-well" data-door-open={doorOpen || undefined}>
            <div className="deck-mech" aria-hidden="true">
              <span className="deck-spindle" />
              <span className="deck-spindle" />
              <span className="deck-heads" />
            </div>
            <div className="deck-door">
              <div className="deck-bay">
                {cassette ? (
                  <div className="deck-cassette" data-motion={media.deck.motion}>
                    <DeckCassette cassette={cassette} side={media.deck.side} />
                  </div>
                ) : (
                  doorOpen && (
                    <p className="deck-empty">Pick a cassette from the shelf below to put it in.</p>
                  )
                )}
              </div>
              <div className="deck-glass" aria-hidden="true" />
              <div className="deck-door-strip" aria-hidden="true">
                <span>CX-1</span>
                <span>STEREO</span>
              </div>
            </div>
            <button
              type="button"
              className="deck-door-hit"
              disabled={locked || recording}
              onClick={() => (doorOpen ? m.closeDoor() : void m.openDoor())}
              aria-label={doorOpen ? "Close the cassette door" : "Open the cassette door"}
              title={doorOpen ? "Close the cassette door" : "Open the cassette door"}
            />
          </div>
          <div className="deck-panel">
            <div className="deck-lcd" role="status" aria-live="polite">
              <div className="deck-lcd-row">
                <span>{cassette ? `SIDE ${media.deck.side}` : "—"}</span>
                <span data-rec={recording || undefined}>{status}</span>
              </div>
              <output aria-label="Tape counter" className="deck-counter">
                <TapeClock of="position" />
              </output>
              <div className="deck-lcd-row">
                <span>
                  REC <TapeClock of="duration" />
                </span>
                <span>SIDE {tapeClock(capacity)}</span>
              </div>
            </div>
            <LiveDeckMeters />
          </div>
        </div>
        <div className="deck-keys">
          <DeckKey
            label={doorOpen ? "CLOSE" : "OPEN"}
            icon={doorOpen ? <DoorClosed /> : <DoorOpen />}
            disabled={locked || recording}
            onClick={() => (doorOpen ? m.closeDoor() : void m.openDoor())}
            title={doorOpen ? "Close the cassette door" : "Open the cassette door"}
          />
          <DeckKey
            label="EJECT"
            icon={<ArrowUpFromLine />}
            disabled={!cassette || locked}
            onClick={() => void m.ejectCassette()}
            title="Open the door and take the cassette out"
          />
          <DeckKey
            label="FLIP"
            icon={<FlipHorizontal2 />}
            disabled={!cassette || moving || state.busy}
            onClick={() => void m.flipCassette()}
            title={`Turn the cassette over to side ${media.deck.side === "A" ? "B" : "A"}`}
          />
          <DeckKey
            label="REW"
            icon={<Rewind />}
            active={state.mode === "rewinding"}
            disabled={!loaded || locked || recording || !state.hasTape || atStart}
            onClick={() => void recorder.rewind()}
            title="Rewind"
          />
          <DeckKey
            label={playing ? "PAUSE" : "PLAY"}
            icon={playing ? <Pause /> : <Play />}
            title={playing ? "Pause the tape" : "Play the tape"}
            active={playing}
            disabled={!loaded || locked || recording || !state.hasTape}
            onClick={() => void recorder.play()}
          />
          <DeckKey
            label="STOP"
            icon={<Square className="fill-current" />}
            title="Stop the tape"
            disabled={!loaded || state.busy}
            onClick={() => void recorder.stop()}
          />
          <DeckKey
            label="F.FWD"
            icon={<FastForward />}
            disabled={!loaded || locked || recording || !state.hasTape}
            onClick={() => void recorder.seek(recorder.getSnapshot().position + 10)}
            title="Fast forward ten seconds"
          />
          <DeckKey
            label="REC"
            danger
            icon={<Circle className="fill-current" />}
            active={recording}
            disabled={!loaded || locked || recording}
            onClick={() => void recorder.record({ punchIn: true })}
            title="Record onto this side from the counter position"
          />
        </div>
        {state.error && (
          <p role="alert" className="px-3 text-center text-sm text-destructive">
            {state.error}
          </p>
        )}
        <div className="deck-controls">
          <div className="flex flex-wrap justify-center gap-4">
            <Knob
              label="Rec level"
              min={-24}
              max={24}
              step={0.5}
              value={state.inputGain}
              unit=" dB"
              onChange={(inputGain) => recorder.configure({ inputGain })}
              size={48}
            />
            <Knob
              label="Output"
              min={-48}
              max={6}
              step={0.5}
              value={state.outputGain}
              unit=" dB"
              onChange={(outputGain) => recorder.configure({ outputGain })}
              size={48}
            />
            <Knob
              label="Pitch"
              min={0.9}
              max={1.1}
              step={0.005}
              value={Math.max(0.9, Math.min(1.1, state.speed))}
              unit="×"
              onChange={(speed) => recorder.configure({ speed })}
              size={48}
            />
            <Knob
              label="Saturation"
              value={state.drive}
              onChange={(drive) => recorder.configure({ drive })}
              size={48}
            />
          </div>
          <TapeSourceControls state={state} locked={locked} />
          {state.monitor && (
            <p className="text-xs text-amber">Use headphones to avoid microphone feedback.</p>
          )}
          <p className="text-[11px] text-muted-foreground">
            OPEN swings the door out with the cassette still in it and CLOSE pushes it shut (you can
            also press the door itself); the deck only plays and records with the door closed. REC
            records onto the side from the counter, like a real deck: what was under it is replaced
            and the rest stays. Recording stops by itself at the end of the side — flip the cassette
            to keep going. Press Save cassette to keep it (both sides and its name) in your account;
            it comes back on the shelf on every device you sign in on.
          </p>
        </div>
      </div>
      <TapeExportBar
        nameLabel={null}
        canLoad={!!cassette}
        loadAs="cassette"
        keep={
          cassette ? (
            <SaveToAccountButton kind="cassette" item={cassette} disabled={recording || moving} />
          ) : null
        }
      />
      <CassetteShelf />
    </section>
  );
}

const CassetteShelf = memo(function CassetteShelf() {
  const media = useTapeMedia();
  const m = getTapeMedia();
  const [picked, setPicked] = useState<string | null>(null);
  const [newType, setNewType] = useState("maxell-ur-90");
  const [brand, setBrand] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const selected = media.cassettes.find((c) => c.id === (picked ?? media.deck.cassetteId)) ?? null;
  const inDeck = (c: Cassette) => c.id === media.deck.cassetteId;
  const busy = media.deck.motion !== "idle";
  return (
    <section
      className="cassette-shelf rounded-md border border-border bg-card p-3"
      aria-label="Cassette shelf"
    >
      <div className="mb-3 flex flex-wrap items-end gap-2">
        <h3 className="mr-auto font-display text-sm font-semibold uppercase tracking-wider">
          Cassette shelf
        </h3>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          New cassette
          <select
            value={newType}
            onChange={(e) => setNewType(e.target.value)}
            className="h-11 rounded border border-input bg-background px-2 text-foreground"
          >
            <TypeOptions types={CASSETTE_TYPES} label={(t) => `${t.name} · ${t.formula}`} />
          </select>
        </label>
        <label className="flex min-w-[140px] flex-1 flex-col gap-1 text-xs text-muted-foreground sm:flex-none">
          Name
          <input
            value={newName}
            maxLength={MAX_NAME}
            placeholder="My mixtape"
            onChange={(e) => setNewName(e.target.value)}
            className="h-11 rounded border border-input bg-background px-2 text-foreground"
          />
        </label>
        <Button
          className="h-11"
          onClick={() => {
            setPicked(m.addCassette(newType, newName));
            setNewName("");
          }}
        >
          <Plus />
          Add cassette
        </Button>
      </div>
      {selected && (
        <div className="mb-3 flex flex-wrap items-end gap-2 rounded border border-border bg-background/60 p-2">
          <label className="flex min-w-[160px] flex-1 flex-col gap-1 text-xs text-muted-foreground">
            Cassette name
            <input
              value={selected.name}
              maxLength={MAX_NAME}
              aria-label="Cassette name"
              placeholder={cassetteType(selected.typeId).name}
              onChange={(e) => m.renameCassette(selected.id, e.target.value)}
              className="h-11 rounded border border-input bg-background px-2 text-foreground"
            />
          </label>
          <Button
            className="h-11"
            disabled={busy || inDeck(selected) || media.shelf.loading === selected.id}
            onClick={() => void m.insertCassette(selected.id)}
          >
            {media.shelf.loading === selected.id
              ? "Loading…"
              : inDeck(selected)
                ? "In the deck"
                : "Put in deck"}
          </Button>
          <SaveToAccountButton kind="cassette" item={selected} disabled={busy} />
          {(["A", "B"] as const).map((side) => (
            <Button
              key={side}
              variant="outline"
              className="h-11"
              disabled={cassetteSideSeconds(selected, side) <= 0 || busy}
              onClick={() => void m.eraseSide(selected.id, side)}
              title={`Erase side ${side}`}
            >
              Erase {side}
            </Button>
          ))}
          <DeleteFromShelfButton
            kind="cassette"
            item={selected}
            name={shownName(selected.name, cassetteType(selected.typeId).name)}
            disabled={inDeck(selected)}
            onDeleted={() => setPicked(null)}
          />
        </div>
      )}
      <BrandFilter types={CASSETTE_TYPES} value={brand} onChange={setBrand} noun="cassettes" />
      <div className="cassette-grid">
        {media.cassettes.map((c) => {
          const type = cassetteType(c.typeId);
          if (brand && brandOf(type) !== brand && !inDeck(c)) return null;
          const tag = shelfTag(c);
          return (
            <button
              key={c.id}
              type="button"
              className="cassette-slot"
              data-selected={selected?.id === c.id || undefined}
              data-in-deck={inDeck(c) || undefined}
              onClick={() => setPicked(c.id)}
              onDoubleClick={() => void m.insertCassette(c.id)}
              aria-label={`${shownName(c.name, type.name)}${inDeck(c) ? ", in the deck" : ""}`}
            >
              <CassetteArt cassette={c} side="A" compact />
              <span className="cassette-slot-name">{shownName(c.name, type.name)}</span>
              <span className="cassette-slot-meta">
                {inDeck(c)
                  ? "IN DECK"
                  : `A ${tapeClock(cassetteSideSeconds(c, "A"))} · B ${tapeClock(cassetteSideSeconds(c, "B"))}`}
              </span>
              {tag && (
                <span className="shelf-tag" data-dirty={tag === "UNSAVED" || undefined}>
                  {tag}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
});
