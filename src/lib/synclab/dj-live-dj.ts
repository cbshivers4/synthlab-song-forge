import { getDj, type DeckId } from "./dj-engine";
import { getPlaylists } from "./dj-playlist-store";
import { getTrackInfo } from "./dj-track-info";
import { TEST_MODE } from "./test-mode";
import type { PlaylistTrack } from "./dj-playlist";
import {
  autoRoutine,
  handAt,
  renderScratch,
  slotSeconds,
  type ScratchRoutine,
} from "./dj-auto-scratch";
import {
  TRICK_BEATS,
  blendAt,
  juggleHitAt,
  jugglePattern,
  nextInList,
  pickTransition,
  planMix,
  renderJuggle,
  tempoMatch,
  transitionBeats,
  type JuggleHit,
  type MixPlan,
  type TransitionKind,
  type TrickMode,
} from "./dj-live-mix";

/**
 * The Live DJ on the DJ Decks: plays the list across both decks by working the same deck and
 * mixer controls a person would (load, pitch, crossfader, bass EQ), so everything it does is
 * seen on screen and is part of the mix recording. A module singleton like the decks, so it keeps
 * mixing while other panels are open. It never touches the song transport.
 */
export type LivePhase = "off" | "starting" | "playing" | "mixing" | "last";
export const BLEND_BARS = [4, 8, 16] as const;
const TICK_MS = 40;
const TRICK_SECONDS = 8; // how much of the next song a scratch or juggle may use
const CUT_LOW = 0.12;

interface Trick {
  kind: "scratch" | "juggle";
  buffer: AudioBuffer;
  /** master tempo it was made for */
  bpm: number;
  /** where the record is at `beat` of the trick (song seconds), for the turning platter */
  handPos: (beat: number) => number;
}

const side = (id: DeckId) => (id === "A" ? -1 : 1);
const otherId = (id: DeckId): DeckId => (id === "A" ? "B" : "A");
const label = (t: PlaylistTrack) => getTrackInfo().get(t.key)?.title ?? t.name;

class LiveDj {
  version = 0;
  on = false;
  phase: LivePhase = "off";
  /** what the DJ is doing, in plain words */
  status = "";
  /** a problem worth showing once (missing file, empty list) */
  notice: string | null = null;
  live: DeckId | null = null;
  nextName: string | null = null;
  /** how the next song will come in, once it is on the other deck */
  nextKind: TransitionKind | null = null;
  blendBars: (typeof BLEND_BARS)[number] = 8;
  tricks: TrickMode = "auto";
  shuffle = false;
  repeat = true;

  private listeners = new Set<() => void>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private gen = 0; // a Stop or a new Start makes older async work give up
  private played = new Set<string>();
  private lastId: string | null = null;
  private seed = (Date.now() & 0xffff) + 1;
  private fails = 0;
  private loading = false;
  private nextReady = false;
  private matched = false;
  private trick: Trick | null = null;
  private forceNow = false;
  private armed = false;
  private plan: MixPlan | null = null;
  // the running transition
  private mixT0 = 0;
  private mixDur = 0;
  private mixKind: TransitionKind = "blend";
  private mixStarted = false;
  private dropped = false;
  private stopTrick: (() => void) | null = null;
  private pending: ReturnType<typeof setTimeout>[] = [];

  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  }
  private emit() {
    this.version++;
    this.listeners.forEach((l) => l());
  }
  private say(status: string) {
    if (status === this.status) return;
    this.status = status;
    this.emit();
  }
  private later(fn: () => void, ms: number) {
    const gen = this.gen;
    const id = setTimeout(() => {
      this.pending = this.pending.filter((x) => x !== id);
      if (gen === this.gen && this.on) fn();
    }, Math.max(0, ms));
    this.pending.push(id);
  }

  setOptions(p: Partial<Pick<LiveDj, "blendBars" | "tricks" | "shuffle" | "repeat">>) {
    Object.assign(this, p);
    // a different trick setting changes how the waiting song comes in
    if (p.tricks && this.nextReady && this.phase === "playing" && !this.armed) this.chooseKind();
    if (!this.armed) this.plan = null;
    this.emit();
  }

  /** Seconds until the next song starts coming in (null when not known yet). */
  countdown(): number | null {
    if (!this.on || this.phase !== "playing" || !this.plan || !this.live) return null;
    const deck = getDj().deck(this.live);
    if (!deck.state.playing) return null;
    return Math.max(0, (this.plan.start - deck.position()) / Math.max(0.01, deck.rate));
  }

  /** Starts mixing the list. Call from a tap so phone sound is unlocked. */
  start(): boolean {
    const dj = getDj();
    const list = getPlaylists();
    void dj.ctx.resume?.().catch(() => undefined);
    this.notice = null;
    if (!list.tracks.length && !dj.A.buffer && !dj.B.buffer) {
      this.notice = "Add songs to your list first, then start the Live DJ.";
      this.emit();
      return false;
    }
    this.stop(true);
    this.gen++;
    this.on = true;
    this.played = new Set();
    this.fails = 0;
    this.lastId = null;
    // carry on from whatever is already playing; otherwise from a loaded deck; otherwise load one
    const x = dj.state.crossfader;
    const playing = (["A", "B"] as DeckId[]).filter((id) => dj.deck(id).state.playing);
    const loaded = (["A", "B"] as DeckId[]).filter((id) => !!dj.deck(id).buffer);
    const pick = (ids: DeckId[]) => (ids.length === 2 ? (x > 0 ? "B" : "A") : (ids[0] ?? null));
    const live = pick(playing) ?? pick(loaded);
    if (live) {
      this.live = live;
      const deck = dj.deck(live);
      const other = dj.deck(otherId(live));
      if (other.state.playing) other.pause();
      dj.setCrossfader(side(live));
      if (!deck.state.playing) deck.play();
      const onDeck = list.onDeck[live];
      if (onDeck) {
        this.played.add(onDeck);
        this.lastId = onDeck;
      }
      this.phase = "playing";
      this.status = `Playing ${deck.state.name ?? "the song"} on Deck ${live}`;
    } else {
      this.live = null;
      this.phase = "starting";
      this.status = "Loading the first song…";
      void this.loadFirst();
    }
    this.timer = setInterval(() => this.tick(), TICK_MS);
    this.emit();
    return true;
  }

  /** Stops the DJ. The music on the decks carries on exactly as it is. */
  stop(quiet = false) {
    this.gen++;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    for (const id of this.pending) clearTimeout(id);
    this.pending = [];
    this.stopTrick?.();
    this.stopTrick = null;
    const was = this.on;
    this.on = false;
    this.phase = "off";
    this.loading = false;
    this.nextReady = false;
    this.nextName = null;
    this.nextKind = null;
    this.trick = null;
    this.plan = null;
    this.forceNow = false;
    this.armed = false;
    this.mixStarted = false;
    if (was) this.status = "Stopped — the decks are yours.";
    if (!quiet) this.emit();
  }

  /** Brings the next song in on the next bar line instead of waiting for the end. */
  mixNow(): boolean {
    if (!this.on || this.phase !== "playing" || !this.nextReady) return false;
    this.forceNow = true;
    this.plan = null;
    return true;
  }
  get canMixNow() {
    return this.on && this.phase === "playing" && this.nextReady;
  }

  /* ---------------- loading ---------------- */

  private nextTrack(): PlaylistTrack | null {
    const list = getPlaylists();
    const busy = new Set<string>();
    for (const id of ["A", "B"] as DeckId[]) {
      const t = list.onDeck[id];
      if (t && getDj().deck(id).buffer) busy.add(t);
    }
    this.seed = (this.seed * 1664525 + 1013904223) >>> 0;
    const r = nextInList({
      ids: list.tracks.map((t) => t.id),
      lastId: this.lastId,
      played: this.played,
      busy,
      shuffle: this.shuffle,
      repeat: this.repeat,
      seed: this.seed,
    });
    if (r.newRound) this.played = new Set(busy);
    return list.tracks.find((t) => t.id === r.id) ?? null;
  }

  /** Puts a list entry on a deck the way the list's own A/B buttons do. */
  private async put(deckId: DeckId, t: PlaylistTrack): Promise<boolean> {
    const list = getPlaylists();
    const deck = getDj().deck(deckId);
    const blob = await list.audioFor(t);
    if (!blob) return false;
    await deck.load(blob, label(t));
    if (deck.state.error || !deck.buffer) return false;
    list.markOnDeck(deckId, t.id);
    if (deck.state.duration) list.setDuration(t.key, deck.state.duration);
    if (deck.state.bpm) getTrackInfo().setDeckBpm(t.key, deck.state.bpm);
    return true;
  }

  private failed(t: PlaylistTrack) {
    this.played.add(t.id);
    this.lastId = t.id;
    this.fails++;
    this.notice = `Couldn't play ${t.name} — skipped it.`;
    if (this.fails >= Math.max(1, getPlaylists().tracks.length)) {
      this.stop(true);
      this.status = "None of the songs in the list could be played.";
    }
    this.emit();
  }

  private async loadFirst() {
    const gen = this.gen;
    const dj = getDj();
    while (gen === this.gen && this.on) {
      const t = this.nextTrack();
      if (!t) {
        this.stop(true);
        this.status = "There are no songs in the list to play.";
        this.emit();
        return;
      }
      const ok = await this.put("A", t);
      if (gen !== this.gen) return;
      if (!ok) {
        this.failed(t);
        continue;
      }
      this.played.add(t.id);
      this.lastId = t.id;
      this.fails = 0;
      this.live = "A";
      dj.setCrossfader(side("A"));
      dj.A.setEq("low", 0.5);
      dj.A.play();
      this.phase = "playing";
      this.say(`Playing ${dj.A.state.name ?? t.name} on Deck A`);
      return;
    }
  }

  private async loadNext(to: DeckId) {
    const gen = this.gen;
    const dj = getDj();
    const t = this.nextTrack();
    if (!t) {
      if (this.phase === "playing") {
        this.phase = "last";
        this.say("Last song in the list — it plays to the end.");
      }
      return;
    }
    this.loading = true;
    this.nextName = label(t);
    this.say(`Loading ${this.nextName} onto Deck ${to}…`);
    const deck = dj.deck(to);
    if (deck.state.playing) deck.pause();
    const ok = await this.put(to, t);
    if (gen !== this.gen) return;
    this.loading = false;
    if (!ok) {
      this.nextName = null;
      this.failed(t);
      return;
    }
    this.fails = 0;
    this.lastId = t.id;
    this.played.add(t.id);
    deck.setEq("low", 0.5);
    deck.setEq("mid", 0.5);
    deck.setEq("high", 0.5);
    deck.setFilter(0.5);
    this.nextReady = true;
    this.plan = null;
    this.chooseKind();
    this.emit();
  }

  /** Matches the waiting song's tempo to the playing one and decides how it will come in. */
  private chooseKind() {
    if (!this.live) return;
    const dj = getDj();
    const L = dj.deck(this.live);
    const O = dj.deck(otherId(this.live));
    const m = tempoMatch(O.state.bpm, L.effectiveBpm);
    this.matched = m.ok;
    if (m.ok) {
      if (Math.abs(m.rate - 1) > O.state.range) O.setRange(0.16);
      O.setPitch(m.rate - 1);
    } else O.setPitch(0);
    this.nextKind = pickTransition({
      tricks: this.tricks,
      inBpm: O.state.bpm,
      matchable: m.ok,
      seed: this.seed,
    });
    this.trick = null;
    this.plan = null;
    if (L.state.playing) this.say(`Playing ${L.state.name ?? "the song"} · next: ${this.nextName ?? ""}`);
  }

  /** Makes the scratch or juggle from the waiting song, on the playing song's beat. */
  private makeTrick(kind: "scratch" | "juggle"): Trick | null {
    if (!this.live) return null;
    const dj = getDj();
    const L = dj.deck(this.live);
    const O = dj.deck(otherId(this.live));
    const buf = O.buffer;
    if (!buf) return null;
    const bpm = L.effectiveBpm > 0 ? L.effectiveBpm : 120;
    const cue = O.state.cue;
    const sr = buf.sampleRate;
    const a = Math.max(0, Math.floor(cue * sr));
    const b = Math.min(buf.length, a + Math.floor(TRICK_SECONDS * sr));
    const channels: Float32Array[] = [];
    for (let c = 0; c < Math.min(2, buf.numberOfChannels); c++)
      channels.push(buf.getChannelData(c).subarray(a, b));
    let cap: { left: Float32Array; right: Float32Array; sampleRate: number };
    let handPos: Trick["handPos"];
    if (kind === "scratch") {
      const routine: ScratchRoutine = {
        slots: autoRoutine(this.seed % 2 ? "classic" : "battle", TRICK_BEATS / 4, 2, this.seed),
        slotsPerBeat: 2,
        bpm,
        speed: 1,
        start: 0,
      };
      cap = renderScratch(channels, sr, routine);
      const stroke = slotSeconds(routine) * 0.5;
      handPos = (beat) => {
        const s = Math.max(0, Math.min(routine.slots.length - 1, Math.floor(beat * 2)));
        return cue + handAt(routine.slots[s] ?? "rest", beat * 2 - s) * stroke;
      };
    } else {
      const srcBeat = 60 / Math.max(1, O.state.bpm);
      const pattern: JuggleHit[] = jugglePattern(this.seed);
      cap = renderJuggle(channels, sr, { srcBeat, outBeat: 60 / bpm, pattern });
      handPos = (beat) => {
        const h = juggleHitAt(pattern, beat);
        return h ? cue + (h.src + (beat - h.at)) * srcBeat : cue;
      };
    }
    if (!cap.left.length) return null;
    const out = dj.ctx.createBuffer(2, cap.left.length, cap.sampleRate);
    out.getChannelData(0).set(cap.left);
    out.getChannelData(1).set(cap.right);
    return { kind, buffer: out, bpm, handPos };
  }

  /* ---------------- the clock ---------------- */

  private tick() {
    if (!this.on || !this.live) return;
    const dj = getDj();
    const L = dj.deck(this.live);
    const O = dj.deck(otherId(this.live));
    if (this.phase === "mixing") {
      this.runMix(L, O);
      return;
    }
    if (L.isHeld) return; // a hand is on the record: wait
    if (!L.buffer) {
      // the playing song was taken off the deck by hand
      if (O.buffer && this.nextReady) this.swap(true);
      else if (!this.loading) {
        this.stop(true);
        this.status = "The playing deck was emptied — Live DJ stopped.";
        this.emit();
      }
      return;
    }
    const pos = L.position();
    const ended = !L.state.playing && pos >= L.state.duration - 0.2;
    if (ended) {
      if (this.nextReady) this.swap(true);
      else if (this.phase === "last") {
        L.eject();
        getPlaylists().markOnDeck(this.live, null);
        this.stop(true);
        this.status = "That was the last song in the list.";
        this.emit();
      } else if (!this.loading) void this.loadNext(otherId(this.live));
      return;
    }
    if (!L.state.playing) {
      this.say(`Paused — press play on Deck ${this.live} and the DJ carries on.`);
      return;
    }
    if (!this.nextReady) {
      if (!this.loading && this.phase === "playing") void this.loadNext(otherId(this.live));
      return;
    }
    if (this.armed) return;
    const kind = this.nextKind ?? "blend";
    if (!this.plan || this.forceNow) {
      this.plan = planMix({
        duration: L.state.duration,
        firstBeat: L.state.firstBeat,
        bpm: L.state.bpm,
        position: pos,
        beats: transitionBeats(kind, this.blendBars),
        now: this.forceNow,
      });
      this.forceNow = false;
    } else if (pos > this.plan.start + 0.5 || L.state.loop) {
      // the song was moved by hand past the mix point (or is looping): plan again from here
      this.plan = null;
      return;
    }
    const wait = (this.plan.start - pos) / Math.max(0.01, L.rate);
    if (wait > 0.35) return;
    // close enough to prepare: everything below lands on the audio clock or within a few ms
    this.armed = true;
    this.begin(kind, wait, this.plan);
  }

  private begin(kind: TransitionKind, wait: number, plan: MixPlan) {
    if (!this.live) return;
    const dj = getDj();
    const L = dj.deck(this.live);
    const O = dj.deck(otherId(this.live));
    const to = otherId(this.live);
    this.mixKind = kind;
    this.mixDur = (plan.end - plan.start) / Math.max(0.01, L.rate);
    this.mixStarted = false;
    this.dropped = false;
    O.seek(O.state.cue);
    if (kind === "scratch" || kind === "juggle") {
      const bpm = L.effectiveBpm > 0 ? L.effectiveBpm : 120;
      if (!this.trick || this.trick.kind !== kind || Math.abs(this.trick.bpm - bpm) > 0.3)
        this.trick = this.makeTrick(kind);
      if (!this.trick) {
        // nothing to scratch (silent start): cut it in instead
        this.mixKind = "cut";
      } else {
        const when = dj.ctx.currentTime + Math.max(0, wait);
        this.stopTrick = dj.playOverMix(this.trick.buffer, { when });
        this.mixT0 = when;
        this.mixDur = (TRICK_BEATS * 60) / bpm;
        this.mixStarted = true;
        this.phase = "mixing";
        this.say(
          kind === "scratch"
            ? `Scratching in ${this.nextName ?? "the next song"} on Deck ${to}`
            : `Juggling the first beats of ${this.nextName ?? "the next song"} on Deck ${to}`,
        );
        return;
      }
    }
    // blend or cut: the new song starts under a closed crossfader, is lined up, then brought in
    this.phase = "mixing";
    this.say(
      this.mixKind === "blend"
        ? `Blending Deck ${this.live} into Deck ${to} — ${this.nextName ?? ""}`
        : `Cutting to ${this.nextName ?? "the next song"} on Deck ${to}`,
    );
    this.later(() => {
      if (this.mixKind === "blend") O.setEq("low", CUT_LOW);
      O.play();
      this.later(() => {
        if (this.matched) O.sync(L);
        this.mixT0 = dj.ctx.currentTime;
        this.mixStarted = true;
      }, 90);
    }, wait * 1000);
  }

  private runMix(L: ReturnType<ReturnType<typeof getDj>["deck"]>, O: typeof L) {
    if (!this.live || !this.mixStarted) return;
    const dj = getDj();
    const now = dj.ctx.currentTime;
    const u = this.mixDur > 0 ? (now - this.mixT0) / this.mixDur : 1;
    const from = side(this.live);
    const to = -from;
    if (this.mixKind === "scratch" || this.mixKind === "juggle") {
      if (this.dropped) return;
      const left = this.mixT0 + this.mixDur - now;
      if (left <= TICK_MS / 1000 + 0.005) {
        // the drop: the new song starts on the one and the crossfader cuts across
        this.dropped = true;
        this.later(() => {
          this.stopTrick = null; // the trick has played out
          O.seek(O.state.cue);
          O.play();
          dj.setCrossfader(to);
          this.later(() => this.swap(false), 60);
        }, left * 1000);
        return;
      }
      // the platter follows the DJ's hand while the trick sounds
      if (u >= 0 && this.trick && !O.state.playing) O.seek(this.trick.handPos(u * TRICK_BEATS));
      return;
    }
    const b = blendAt(u, this.mixKind === "blend");
    const x = from + (to - from) * b.fade;
    if (Math.abs(x - dj.state.crossfader) > 0.004) dj.setCrossfader(x);
    if (this.mixKind === "blend") {
      if (Math.abs(b.lowIn - O.state.eq.low) > 0.01) O.setEq("low", b.lowIn);
      if (Math.abs(b.lowOut - L.state.eq.low) > 0.01) L.setEq("low", b.lowOut);
    }
    if (u >= 1) this.swap(false);
  }

  /** The new song is now the playing one; the old song comes off its deck. */
  private swap(startNew: boolean) {
    if (!this.live) return;
    const dj = getDj();
    const old = this.live;
    const L = dj.deck(old);
    const next = otherId(old);
    const O = dj.deck(next);
    this.stopTrick?.();
    this.stopTrick = null;
    if (startNew) {
      O.seek(O.state.cue);
      O.play();
    }
    dj.setCrossfader(side(next));
    O.setEq("low", 0.5);
    if (L.state.playing) L.pause();
    L.setEq("low", 0.5);
    L.eject();
    getPlaylists().markOnDeck(old, null);
    this.live = next;
    this.phase = "playing";
    this.nextReady = false;
    this.nextName = null;
    this.nextKind = null;
    this.trick = null;
    this.plan = null;
    this.armed = false;
    this.mixStarted = false;
    this.status = `Playing ${O.state.name ?? "the song"} on Deck ${next}`;
    this.emit();
  }
}

let inst: LiveDj | null = null;
export function getLiveDj() {
  if (!inst) {
    inst = new LiveDj();
    // test mode only: lets automated checks read what the DJ and the decks are doing
    if (TEST_MODE && typeof window !== "undefined")
      (window as unknown as { __synclabLiveDj?: unknown }).__synclabLiveDj = { live: inst, getDj };
  }
  return inst;
}
