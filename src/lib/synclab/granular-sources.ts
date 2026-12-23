/**
 * More built-in Granular Synth sounds. Each is original, deterministic synthesis (no recordings),
 * 4 seconds long at middle C like the first set, so grains, the keyboard and exports agree.
 */
export type ExtraSource =
  | "organ"
  | "brass"
  | "flute"
  | "vox"
  | "marimba"
  | "kalimba"
  | "gong"
  | "harp"
  | "reese"
  | "vinyl"
  | "rain"
  | "digital";

export const EXTRA_SOURCES: { id: ExtraSource; label: string }[] = [
  { id: "organ", label: "Drawbar Organ" },
  { id: "brass", label: "Brass Swell" },
  { id: "flute", label: "Breath Flute" },
  { id: "vox", label: "Solo Voice" },
  { id: "marimba", label: "Wood Marimba" },
  { id: "kalimba", label: "Kalimba" },
  { id: "gong", label: "Bronze Gong" },
  { id: "harp", label: "Harp" },
  { id: "reese", label: "Reese Bass" },
  { id: "vinyl", label: "Vinyl Dust" },
  { id: "rain", label: "Rain" },
  { id: "digital", label: "Digital Clang" },
];
const IDS = new Set<string>(EXTRA_SOURCES.map((s) => s.id));
export const isExtraSource = (kind: string): kind is ExtraSource => IDS.has(kind);

const tau = Math.PI * 2;
const f0 = 261.6256;

/** Repeats one struck/plucked note along the buffer so grains always find an attack. */
function restrike(out: Float32Array, hit: Float32Array, every: number) {
  for (let off = 0; off < out.length; off += every)
    for (let i = 0; i < hit.length && off + i < out.length; i++)
      out[off + i] = out[off + i]! + hit[i]!;
}
/** Decaying partials: [ratio, level, decay per second]. */
function struck(sampleRate: number, seconds: number, partials: [number, number, number][]) {
  const hit = new Float32Array(Math.floor(seconds * sampleRate));
  for (const [ratio, amp, decay] of partials) {
    const f = f0 * ratio;
    if (f >= sampleRate / 2) continue;
    for (let i = 0; i < hit.length; i++) {
      const t = i / sampleRate;
      hit[i] = hit[i]! + amp * Math.exp(-decay * t) * Math.sin(tau * f * t);
    }
  }
  return hit;
}

/** Raw (not yet levelled) samples for one of the extra sounds. `r` is a seeded 0..1 generator. */
export function synthExtraSource(
  kind: ExtraSource,
  sampleRate: number,
  n: number,
  r: () => number,
): Float32Array {
  const out = new Float32Array(n);
  if (kind === "organ") {
    const bars: [number, number][] = [
      [0.5, 0.6],
      [1, 1],
      [1.5, 0.5],
      [2, 0.8],
      [3, 0.4],
      [4, 0.3],
      [5, 0.15],
      [6, 0.12],
      [8, 0.1],
    ];
    for (let i = 0; i < n; i++) {
      const t = i / sampleRate;
      // rotary speaker: a little pitch and level wobble
      const spin = Math.sin(tau * 6.2 * t);
      let v = 0;
      for (const [ratio, amp] of bars)
        v += amp * Math.sin(tau * f0 * ratio * t + ratio * 0.0009 * spin * 40);
      out[i] = v * (0.85 + 0.15 * spin);
    }
  } else if (kind === "brass") {
    const H = Math.min(20, Math.floor(sampleRate / 2 / f0) - 1);
    const phase = new Float64Array(H + 1);
    for (let i = 0; i < n; i++) {
      const t = i / sampleRate;
      const swell = 0.5 - 0.5 * Math.cos(tau * 0.25 * t); // dark to bright and back over 4 s
      const vib = 1 + 0.003 * Math.sin(tau * 5 * t);
      let v = 0;
      for (let h = 1; h <= H; h++) {
        phase[h] = phase[h]! + (tau * f0 * h * vib) / sampleRate;
        v += (Math.exp(-h / (1.5 + 9 * swell)) / Math.sqrt(h)) * Math.sin(phase[h]!);
      }
      out[i] = v * (0.5 + 0.5 * swell);
    }
  } else if (kind === "flute") {
    const amps = [1, 0.42, 0.18, 0.07, 0.03];
    let low = 0,
      band = 0,
      ph = 0;
    const fc = 2 * Math.sin((Math.PI * f0 * 2) / sampleRate);
    for (let i = 0; i < n; i++) {
      const t = i / sampleRate;
      ph += (tau * f0 * (1 + 0.004 * Math.sin(tau * 4.6 * t))) / sampleRate;
      let v = 0;
      for (let h = 0; h < amps.length; h++) v += amps[h]! * Math.sin(ph * (h + 1));
      // breath: noise in a band around the second harmonic
      low += fc * band;
      band += fc * (r() * 2 - 1 - low - 0.3 * band);
      out[i] = v + band * 0.35 * (0.7 + 0.3 * Math.sin(tau * 0.5 * t));
    }
  } else if (kind === "vox") {
    // one low voice gliding "oh" → "oo" → "ah": harmonics weighted by moving vowel formants
    const vowels = [
      [450, 800, 2830],
      [325, 700, 2530],
      [800, 1150, 2900],
    ];
    const base = f0 / 2;
    const H = Math.min(44, Math.floor(sampleRate / 2 / base) - 1);
    const gains = new Float64Array(H + 1);
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sampleRate;
      if ((i & 127) === 0) {
        const pos = ((t / 4) * vowels.length) % vowels.length;
        const a = vowels[Math.floor(pos)]!,
          b = vowels[(Math.floor(pos) + 1) % vowels.length]!;
        const mix = pos - Math.floor(pos);
        for (let h = 1; h <= H; h++) {
          let g = 0;
          for (let k = 0; k < 3; k++) {
            const centre = a[k]! * (1 - mix) + b[k]! * mix;
            const bw = 70 + k * 50;
            g += (1 / (k + 1)) * Math.exp(-((base * h - centre) ** 2) / (2 * bw * bw));
          }
          gains[h] = g + 0.02 / h;
        }
      }
      ph += (tau * base * (1 + 0.005 * Math.sin(tau * 5.4 * t))) / sampleRate;
      let v = 0;
      for (let h = 1; h <= H; h++) v += gains[h]! * Math.sin(ph * h);
      out[i] = v;
    }
  } else if (kind === "marimba") {
    restrike(
      out,
      struck(sampleRate, 0.5, [
        [1, 1, 6],
        [3.93, 0.35, 16],
        [9.2, 0.1, 34],
      ]),
      Math.floor(sampleRate / 2),
    );
  } else if (kind === "kalimba") {
    restrike(
      out,
      struck(sampleRate, 0.5, [
        [1, 1, 4.5],
        [2, 0.12, 9],
        [6.27, 0.3, 24],
      ]),
      Math.floor(sampleRate / 2),
    );
  } else if (kind === "gong") {
    for (let p = 0; p < 22; p++) {
      const f = (f0 / 2) * (0.5 + r() * 8.5);
      if (f >= sampleRate / 2) continue;
      const amp = 1 / (1 + p * 0.25);
      const decay = 0.35 + r() * 1.4;
      const bloom = 0.02 + r() * 0.5; // upper partials swell in after the strike
      const beat = 0.2 + r() * 2;
      const phase = r() * tau;
      for (let i = 0; i < n; i++) {
        const t = i / sampleRate;
        out[i] =
          out[i]! +
          amp *
            (1 - Math.exp(-t / bloom)) *
            Math.exp(-decay * t) *
            (0.75 + 0.25 * Math.sin(tau * beat * t)) *
            Math.sin(tau * f * t + phase);
      }
    }
  } else if (kind === "harp") {
    const parts: [number, number, number][] = [];
    for (let h = 1; h <= 12; h++) parts.push([h, 1 / Math.pow(h, 1.5), 1.1 + h * 0.4]);
    restrike(out, struck(sampleRate, 1, parts), Math.floor(sampleRate));
  } else if (kind === "reese") {
    const base = f0 / 2;
    const H = Math.min(30, Math.floor(sampleRate / 2 / (base * 1.02)));
    const T = 2048;
    const table = new Float32Array(T + 1);
    for (let j = 0; j <= T; j++) {
      let v = 0;
      for (let h = 1; h <= H; h++) v += Math.sin((tau * h * j) / T) / h;
      table[j] = v;
    }
    const detunes = [-0.012, 0, 0.012];
    const ph = [0, 0.33, 0.66];
    for (let i = 0; i < n; i++) {
      let v = 0;
      for (let k = 0; k < 3; k++) {
        ph[k] = (ph[k]! + (base * (1 + detunes[k]!)) / sampleRate) % 1;
        const x = ph[k]! * T;
        const j = x | 0;
        v += table[j]! + (table[j + 1]! - table[j]!) * (x - j);
      }
      out[i] = v;
    }
  } else if (kind === "vinyl") {
    let hiss = 0,
      pop = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sampleRate;
      hiss += 0.25 * (r() * 2 - 1 - hiss);
      if (r() < 14 / sampleRate) pop = (r() * 2 - 1) * (0.3 + r() * 0.7); // crackle
      pop *= 0.72;
      const rumble = 0.12 * Math.sin(tau * 0.555 * t) * Math.sin(tau * 38 * t); // warp at 33⅓ rpm
      out[i] = pop + hiss * 0.12 + rumble;
    }
  } else if (kind === "rain") {
    let low = 0,
      dripPhase = 0,
      dripFreq = 0,
      dripAmp = 0,
      gust = 0.5;
    for (let i = 0; i < n; i++) {
      const x = r() * 2 - 1;
      low += 0.08 * (x - low);
      if ((i & 255) === 0) gust += 0.1 * (0.3 + r() * 0.7 - gust);
      if (r() < 9 / sampleRate) {
        dripFreq = 900 + r() * 2600;
        dripAmp = 0.5 + r() * 0.5;
        dripPhase = 0;
      }
      dripPhase += (tau * dripFreq) / sampleRate;
      dripFreq *= 1.00004; // each drop chirps upward
      dripAmp *= 0.9992;
      out[i] = (x - low) * 0.35 * gust + dripAmp * Math.sin(dripPhase);
    }
  } else {
    // digital: FM bell whose clang deepens along the buffer, so POSITION chooses the timbre
    for (let i = 0; i < n; i++) {
      const t = i / sampleRate;
      const index = 0.3 + (t / 4) * 7.5;
      out[i] = Math.sin(tau * f0 * t + index * Math.sin(tau * f0 * 3.5 * t));
    }
  }
  return out;
}

type Set = Record<string, number | string | boolean>;
/** New voices: [name, sound type for the preset browser, settings]. */
export const EXTRA_GRANULAR_VOICES: [string, string, Set][] = [
  [
    "Granular Cathedral Organ",
    "Keyboard",
    {
      source: "organ",
      position: 0.3,
      size: 220,
      density: 30,
      spray: 0.1,
      stereo: 0.7,
      attack: 0.08,
      release: 1.8,
    },
  ],
  [
    "Granular Organ Shards",
    "Rhythmic",
    {
      source: "organ",
      size: 28,
      density: 14,
      spray: 0.7,
      pitchSpread: 0.2,
      stereo: 1,
      attack: 0.002,
      release: 0.5,
    },
  ],
  [
    "Granular Brass Bloom",
    "Pad",
    {
      source: "brass",
      position: 0.2,
      scan: 0.12,
      size: 180,
      density: 32,
      spray: 0.12,
      attack: 0.5,
      release: 1.6,
      cutoff: 6500,
    },
  ],
  [
    "Granular Brass Stab Cloud",
    "Rhythmic",
    {
      source: "brass",
      position: 0.5,
      freeze: true,
      size: 60,
      density: 50,
      spray: 0.05,
      attack: 0.004,
      release: 0.25,
      cutoff: 12000,
    },
  ],
  [
    "Granular Breath Flute",
    "Pad",
    {
      source: "flute",
      position: 0.4,
      size: 150,
      density: 26,
      spray: 0.2,
      stereo: 0.4,
      attack: 0.15,
      release: 1,
    },
  ],
  [
    "Granular Flute Flock",
    "Texture",
    {
      source: "flute",
      size: 45,
      density: 22,
      spray: 0.9,
      pitchSpread: 7,
      stereo: 1,
      reverse: 0.3,
      attack: 0.02,
      release: 1.4,
    },
  ],
  [
    "Granular Solo Voice",
    "Choir",
    {
      source: "vox",
      position: 0.1,
      scan: 0.08,
      size: 140,
      density: 36,
      spray: 0.04,
      pitch: 12,
      stereo: 0.3,
      attack: 0.1,
      release: 0.9,
    },
  ],
  [
    "Granular Frozen Vowel",
    "Choir",
    {
      source: "vox",
      freeze: true,
      position: 0.72,
      size: 200,
      density: 40,
      spray: 0.03,
      pitch: 12,
      attack: 0.4,
      release: 2.2,
    },
  ],
  [
    "Granular Voice Stutter",
    "Rhythmic",
    {
      source: "vox",
      size: 35,
      density: 10,
      spray: 0.5,
      pitch: 12,
      stereo: 0.9,
      attack: 0.002,
      release: 0.3,
    },
  ],
  [
    "Granular Ghost Tenor",
    "Drone",
    {
      source: "vox",
      freeze: true,
      position: 0.35,
      size: 400,
      density: 18,
      spray: 0.2,
      pitchSpread: 0.15,
      reverse: 0.5,
      attack: 1.5,
      release: 4,
      cutoff: 3200,
    },
  ],
  [
    "Granular Marimba Rain",
    "Pluck",
    {
      source: "marimba",
      position: 0.02,
      size: 90,
      density: 12,
      spray: 0.3,
      pitchSpread: 0,
      stereo: 0.9,
      attack: 0.002,
      release: 0.6,
    },
  ],
  [
    "Granular Wood Roll",
    "Rhythmic",
    {
      source: "marimba",
      freeze: true,
      position: 0.01,
      size: 70,
      density: 24,
      spray: 0.01,
      attack: 0.002,
      release: 0.3,
    },
  ],
  [
    "Granular Kalimba Glow",
    "Pluck",
    {
      source: "kalimba",
      position: 0.01,
      size: 160,
      density: 9,
      spray: 0.25,
      stereo: 0.8,
      attack: 0.002,
      release: 1.2,
    },
  ],
  [
    "Granular Thumb Piano Mist",
    "Pad",
    {
      source: "kalimba",
      position: 0.1,
      size: 260,
      density: 30,
      spray: 0.6,
      reverse: 0.5,
      pitchSpread: 0.08,
      attack: 0.6,
      release: 2.4,
      cutoff: 5200,
    },
  ],
  [
    "Granular Temple Gong",
    "Bell",
    {
      source: "gong",
      position: 0.02,
      scan: 0.2,
      size: 300,
      density: 20,
      spray: 0.05,
      attack: 0.004,
      release: 3.5,
    },
  ],
  [
    "Granular Bronze Drone",
    "Drone",
    {
      source: "gong",
      freeze: true,
      position: 0.3,
      size: 450,
      density: 16,
      spray: 0.3,
      pitch: -12,
      reverse: 0.4,
      attack: 2,
      release: 5,
      cutoff: 2600,
    },
  ],
  [
    "Granular Harp Cascade",
    "Pluck",
    {
      source: "harp",
      position: 0.01,
      size: 120,
      density: 14,
      spray: 0.4,
      pitchSpread: 12,
      stereo: 1,
      attack: 0.002,
      release: 1.4,
    },
  ],
  [
    "Granular Harp Halo",
    "Pad",
    {
      source: "harp",
      position: 0.15,
      size: 240,
      density: 34,
      spray: 0.5,
      reverse: 0.7,
      attack: 0.5,
      release: 2.5,
      cutoff: 7000,
    },
  ],
  [
    "Granular Reese Growl",
    "Drone",
    {
      source: "reese",
      position: 0.4,
      size: 110,
      density: 44,
      spray: 0.3,
      pitch: -12,
      stereo: 0.5,
      attack: 0.02,
      release: 0.4,
      cutoff: 1400,
      resonance: 4,
    },
  ],
  [
    "Granular Torn Bass",
    "Texture",
    {
      source: "reese",
      size: 22,
      density: 60,
      spray: 0.9,
      pitch: -12,
      pitchSpread: 0.4,
      stereo: 0.8,
      attack: 0.004,
      release: 0.3,
      cutoff: 2400,
      resonance: 6,
    },
  ],
  [
    "Granular Vinyl Dust",
    "Texture",
    {
      source: "vinyl",
      size: 80,
      density: 30,
      spray: 1,
      stereo: 1,
      attack: 0.05,
      release: 0.8,
      cutoff: 9000,
    },
  ],
  [
    "Granular Needle Drop",
    "FX",
    {
      source: "vinyl",
      size: 14,
      density: 90,
      spray: 1,
      pitch: 12,
      pitchSpread: 6,
      stereo: 1,
      attack: 0.002,
      release: 0.2,
    },
  ],
  [
    "Granular Night Rain",
    "Texture",
    {
      source: "rain",
      size: 200,
      density: 24,
      spray: 1,
      stereo: 1,
      attack: 0.8,
      release: 3,
      cutoff: 8000,
    },
  ],
  [
    "Granular Rain On Glass",
    "FX",
    {
      source: "rain",
      size: 30,
      density: 70,
      spray: 1,
      pitch: 7,
      pitchSpread: 9,
      stereo: 1,
      reverse: 0.3,
      attack: 0.02,
      release: 1,
    },
  ],
  [
    "Granular Digital Clang",
    "Bell",
    {
      source: "digital",
      position: 0.6,
      freeze: true,
      size: 130,
      density: 26,
      spray: 0.02,
      attack: 0.002,
      release: 1.5,
    },
  ],
  [
    "Granular FM Sweep",
    "FX",
    {
      source: "digital",
      position: 0,
      scan: 0.24,
      size: 90,
      density: 40,
      spray: 0.03,
      stereo: 0.6,
      attack: 0.01,
      release: 0.8,
    },
  ],
  [
    "Granular Data Choir",
    "Pad",
    {
      source: "digital",
      position: 0.12,
      size: 280,
      density: 28,
      spray: 0.15,
      pitchSpread: 0.1,
      reverse: 0.5,
      attack: 0.9,
      release: 2.6,
      cutoff: 4800,
    },
  ],
  [
    "Granular Circuit Bugs",
    "Rhythmic",
    {
      source: "digital",
      size: 18,
      density: 16,
      spray: 1,
      pitchSpread: 12,
      stereo: 1,
      attack: 0.002,
      release: 0.25,
    },
  ],
];
