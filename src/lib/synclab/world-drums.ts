import type { DrumKitId, DrumPad } from "./types";

/**
 * Drums from around the world, modelled with original synthesis (no recordings of real
 * instruments). Each voice is a small recipe of parts: a struck skin, a gliding pitch (tabla
 * bass, Chinese opera gongs), ringing metal, wood, or noise for rattles and snares.
 */
type Part =
  | ["mem", number, number, number, number?] // skin: Hz, tail s, level, pitch bend
  | ["glide", number, number, number, number, number] // Hz from → to, glide s, tail s, level
  | ["harm", number, number, number, number[]] // Hz, tail s, level, harmonic levels
  | ["modal", number, number, number] // struck bar: Hz, tail s, level
  | ["metal", number[], number, number] // ringing partials, tail s, level
  | ["sq", number[], number, number] // iron bell: square partials, tail s, level
  | ["hiss", number, number, number?] // bright noise: tail s, level, fade-in s
  | ["low", number, number, number?]; // dark noise
export interface WorldVoice {
  name: string;
  kind: DrumPad["kind"];
  parts: Part[];
  /** Start times (s) when the voice is several quick strokes. */
  rep?: number[];
  long?: boolean;
  drive?: number;
}

export const WORLD_VOICES: Record<string, WorldVoice> = {
  tabla_ge: {
    name: "TABLA GE (BASS)",
    kind: "kick",
    parts: [
      ["glide", 85, 135, 0.12, 0.5, 0.9],
      ["low", 0.01, 0.3],
    ] as Part[],
  },
  tabla_na: {
    name: "TABLA NA",
    kind: "snare",
    parts: [
      ["harm", 560, 0.14, 0.6, [1, 0.7, 0.45, 0.2]],
      ["hiss", 0.004, 0.35],
    ] as Part[],
  },
  tabla_te: {
    name: "TABLA TE",
    kind: "clap",
    parts: [
      ["mem", 620, 0.018, 0.5],
      ["hiss", 0.012, 0.6],
    ] as Part[],
  },
  ghungroo: {
    name: "GHUNGROO BELLS",
    kind: "hat",
    parts: [
      ["metal", [4300, 5600, 7100, 8900], 0.05, 0.5],
      ["hiss", 0.03, 0.35],
    ] as Part[],
    rep: [0, 0.018, 0.041],
  },
  manjira: {
    name: "MANJIRA",
    kind: "openhat",
    parts: [["metal", [2950, 5900, 8300], 0.6, 0.7]] as Part[],
    long: true,
  },
  tabla_tin: {
    name: "TABLA TIN",
    kind: "tom",
    parts: [
      ["harm", 410, 0.3, 0.6, [1, 0.5, 0.3]],
      ["hiss", 0.004, 0.25],
    ] as Part[],
  },
  tabla_ke: {
    name: "TABLA KE",
    kind: "perc",
    parts: [
      ["mem", 150, 0.03, 0.6],
      ["low", 0.02, 0.9],
    ] as Part[],
  },
  dholak_hi: {
    name: "DHOLAK HIGH",
    kind: "rim",
    parts: [
      ["mem", 480, 0.07, 0.7, 0.05],
      ["hiss", 0.006, 0.4],
    ] as Part[],
  },
  dhol_bass: {
    name: "DHOL BASS",
    kind: "crash",
    parts: [
      ["mem", 72, 0.32, 0.95, 0.35],
      ["hiss", 0.008, 0.3],
      ["modal", 260, 0.05, 0.2],
    ] as Part[],
  },
  dholak_lo: {
    name: "DHOLAK LOW",
    kind: "ride",
    parts: [
      ["glide", 170, 120, 0.05, 0.22, 0.85],
      ["low", 0.01, 0.3],
    ] as Part[],
  },
  tabla_slide: {
    name: "TABLA SLIDE",
    kind: "fx",
    parts: [["glide", 80, 190, 0.18, 0.6, 0.9]] as Part[],
    long: true,
  },
  odaiko: {
    name: "O-DAIKO",
    kind: "kick",
    parts: [
      ["mem", 52, 0.9, 0.95, 0.5],
      ["low", 0.05, 0.5],
      ["hiss", 0.006, 0.25],
    ] as Part[],
    long: true,
  },
  shime: {
    name: "SHIME-DAIKO",
    kind: "snare",
    parts: [
      ["mem", 430, 0.07, 0.8, 0.06],
      ["hiss", 0.006, 0.45],
      ["modal", 1250, 0.02, 0.2],
    ] as Part[],
  },
  hyoshigi: {
    name: "HYOSHIGI",
    kind: "clap",
    parts: [
      ["modal", 1850, 0.035, 0.9],
      ["modal", 2700, 0.02, 0.3],
    ] as Part[],
  },
  taiko_ka: {
    name: "KA (RIM)",
    kind: "hat",
    parts: [
      ["modal", 980, 0.018, 0.7],
      ["hiss", 0.004, 0.5],
    ] as Part[],
  },
  chappa: {
    name: "CHAPPA CYMBALS",
    kind: "openhat",
    parts: [
      ["metal", [3100, 4700, 6900, 9200], 0.3, 0.45],
      ["hiss", 0.12, 0.35],
    ] as Part[],
  },
  chudaiko: {
    name: "CHU-DAIKO",
    kind: "tom",
    parts: [
      ["mem", 105, 0.45, 0.9, 0.3],
      ["low", 0.03, 0.4],
      ["hiss", 0.006, 0.25],
    ] as Part[],
  },
  okedo: {
    name: "OKEDO",
    kind: "perc",
    parts: [
      ["mem", 165, 0.3, 0.85, 0.2],
      ["hiss", 0.006, 0.3],
    ] as Part[],
  },
  ka_hi: {
    name: "STICK CLICK",
    kind: "rim",
    parts: [
      ["modal", 1500, 0.012, 0.8],
      ["hiss", 0.003, 0.4],
    ] as Part[],
  },
  dora: {
    name: "DORA GONG",
    kind: "crash",
    parts: [
      ["metal", [210, 333, 498, 741, 1130], 1.1, 1.3],
      ["low", 0.4, 0.25],
    ] as Part[],
    long: true,
  },
  atarigane: {
    name: "ATARIGANE",
    kind: "ride",
    parts: [["metal", [2050, 3320, 4990], 0.12, 0.9]] as Part[],
  },
  taiko_roll: {
    name: "TAIKO ROLL",
    kind: "fx",
    parts: [
      ["mem", 105, 0.3, 0.8, 0.3],
      ["hiss", 0.006, 0.25],
    ] as Part[],
    rep: [0, 0.07, 0.14, 0.21, 0.28, 0.35],
    long: true,
  },
  dundun: {
    name: "DUNDUNBA",
    kind: "kick",
    parts: [
      ["mem", 66, 0.4, 0.95, 0.25],
      ["low", 0.02, 0.3],
    ] as Part[],
  },
  djembe_slap: {
    name: "DJEMBE SLAP",
    kind: "snare",
    parts: [
      ["mem", 720, 0.045, 0.5, 0.04],
      ["hiss", 0.02, 0.75],
    ] as Part[],
  },
  djembe_tone: {
    name: "DJEMBE TONE",
    kind: "clap",
    parts: [
      ["mem", 390, 0.12, 0.8, 0.05],
      ["hiss", 0.005, 0.3],
    ] as Part[],
  },
  shekere_short: {
    name: "SHEKERE TAP",
    kind: "hat",
    parts: [["hiss", 0.035, 0.75, 0.006]] as Part[],
  },
  shekere: { name: "SHEKERE", kind: "openhat", parts: [["hiss", 0.16, 0.7, 0.03]] as Part[] },
  djembe_bass: {
    name: "DJEMBE BASS",
    kind: "tom",
    parts: [
      ["mem", 78, 0.28, 0.95, 0.15],
      ["hiss", 0.005, 0.2],
    ] as Part[],
  },
  kenkeni: {
    name: "KENKENI",
    kind: "perc",
    parts: [
      ["mem", 170, 0.2, 0.85, 0.12],
      ["hiss", 0.005, 0.3],
    ] as Part[],
  },
  gankogui_hi: {
    name: "GANKOGUI HIGH",
    kind: "rim",
    parts: [
      ["sq", [880, 1318], 0.18, 0.5],
      ["modal", 880, 0.2, 0.4],
    ] as Part[],
  },
  sangban: {
    name: "SANGBAN",
    kind: "crash",
    parts: [
      ["mem", 112, 0.3, 0.9, 0.18],
      ["hiss", 0.005, 0.3],
    ] as Part[],
  },
  gankogui_lo: {
    name: "GANKOGUI LOW",
    kind: "ride",
    parts: [
      ["sq", [587, 880], 0.22, 0.5],
      ["modal", 587, 0.25, 0.4],
    ] as Part[],
  },
  surdo: {
    name: "SURDO",
    kind: "kick",
    parts: [
      ["mem", 74, 0.6, 0.95, 0.12],
      ["low", 0.03, 0.3],
    ] as Part[],
    long: true,
  },
  caixa: {
    name: "CAIXA",
    kind: "snare",
    parts: [
      ["modal", 230, 0.05, 0.4],
      ["hiss", 0.11, 0.8],
    ] as Part[],
  },
  tamborim: {
    name: "TAMBORIM",
    kind: "clap",
    parts: [
      ["mem", 920, 0.035, 0.7, 0.03],
      ["hiss", 0.01, 0.5],
    ] as Part[],
  },
  ganza: { name: "GANZÁ", kind: "hat", parts: [["hiss", 0.06, 0.7, 0.012]] as Part[] },
  pandeiro: {
    name: "PANDEIRO",
    kind: "openhat",
    parts: [
      ["metal", [5200, 7400, 9300], 0.12, 0.45],
      ["mem", 190, 0.06, 0.5],
      ["hiss", 0.05, 0.3],
    ] as Part[],
  },
  repinique: {
    name: "REPINIQUE",
    kind: "tom",
    parts: [
      ["harm", 340, 0.16, 0.65, [1, 0.6, 0.35]],
      ["hiss", 0.006, 0.4],
    ] as Part[],
  },
  agogo_hi: {
    name: "AGOGÔ HIGH",
    kind: "perc",
    parts: [
      ["sq", [900, 1350], 0.14, 0.4],
      ["modal", 900, 0.18, 0.5],
    ] as Part[],
  },
  surdo_rim: {
    name: "SURDO RIM",
    kind: "rim",
    parts: [
      ["modal", 640, 0.02, 0.7],
      ["hiss", 0.004, 0.4],
    ] as Part[],
  },
  apito: {
    name: "SAMBA WHISTLE",
    kind: "crash",
    parts: [
      ["harm", 2550, 0.25, 0.5, [1, 0.2]],
      ["hiss", 0.2, 0.12, 0.01],
    ] as Part[],
  },
  agogo_lo: {
    name: "AGOGÔ LOW",
    kind: "ride",
    parts: [
      ["sq", [600, 900], 0.16, 0.4],
      ["modal", 600, 0.2, 0.5],
    ] as Part[],
  },
  cuica: {
    name: "CUÍCA",
    kind: "fx",
    parts: [["glide", 380, 720, 0.07, 0.28, 0.6]] as Part[],
    drive: 2,
  },
  doum: {
    name: "DOUM",
    kind: "kick",
    parts: [
      ["mem", 92, 0.3, 0.95, 0.2],
      ["modal", 270, 0.08, 0.15],
      ["hiss", 0.004, 0.2],
    ] as Part[],
  },
  tek: {
    name: "TEK",
    kind: "snare",
    parts: [
      ["harm", 690, 0.07, 0.55, [1, 0.6, 0.5, 0.3]],
      ["hiss", 0.008, 0.5],
    ] as Part[],
  },
  ka: {
    name: "KA",
    kind: "clap",
    parts: [
      ["harm", 610, 0.04, 0.5, [1, 0.5, 0.4]],
      ["hiss", 0.012, 0.55],
    ] as Part[],
  },
  riq_tick: {
    name: "RIQ TICK",
    kind: "hat",
    parts: [
      ["metal", [5600, 7900, 10100], 0.035, 0.5],
      ["hiss", 0.02, 0.35],
    ] as Part[],
  },
  riq_shake: {
    name: "RIQ SHAKE",
    kind: "openhat",
    parts: [
      ["metal", [5600, 7900, 10100], 0.25, 0.45],
      ["hiss", 0.2, 0.4, 0.02],
    ] as Part[],
  },
  bendir: {
    name: "BENDIR",
    kind: "tom",
    parts: [
      ["mem", 118, 0.35, 0.85, 0.1],
      ["hiss", 0.18, 0.3],
    ] as Part[],
  },
  darbuka_slap: {
    name: "DARBUKA SLAP",
    kind: "perc",
    parts: [
      ["mem", 350, 0.03, 0.5],
      ["hiss", 0.03, 0.7],
    ] as Part[],
  },
  zills_closed: {
    name: "ZILLS CLOSED",
    kind: "rim",
    parts: [["metal", [3400, 5150, 8100], 0.04, 0.75]] as Part[],
  },
  daf: {
    name: "DAF",
    kind: "crash",
    parts: [
      ["mem", 98, 0.4, 0.8, 0.1],
      ["metal", [4800, 6900], 0.3, 0.25],
      ["hiss", 0.1, 0.3],
    ] as Part[],
  },
  zills: {
    name: "ZILLS OPEN",
    kind: "ride",
    parts: [["metal", [3400, 5150, 8100], 0.5, 0.75]] as Part[],
    long: true,
  },
  darbuka_roll: {
    name: "DARBUKA ROLL",
    kind: "fx",
    parts: [
      ["harm", 690, 0.05, 0.5, [1, 0.6, 0.5]],
      ["hiss", 0.008, 0.45],
    ] as Part[],
    rep: [0, 0.06, 0.12, 0.18, 0.24],
  },
  tanggu: {
    name: "TANGGU",
    kind: "kick",
    parts: [
      ["mem", 82, 0.3, 0.95, 0.3],
      ["low", 0.03, 0.4],
      ["hiss", 0.006, 0.3],
    ] as Part[],
  },
  bangu: {
    name: "BANGU",
    kind: "snare",
    parts: [
      ["mem", 840, 0.03, 0.75, 0.02],
      ["hiss", 0.006, 0.45],
    ] as Part[],
  },
  paiban: {
    name: "PAIBAN CLAPPER",
    kind: "clap",
    parts: [
      ["modal", 1250, 0.03, 0.85],
      ["modal", 2050, 0.015, 0.3],
    ] as Part[],
  },
  muyu: {
    name: "MUYU WOODFISH",
    kind: "hat",
    parts: [
      ["modal", 720, 0.06, 0.9],
      ["modal", 1090, 0.03, 0.3],
    ] as Part[],
  },
  xiaobo: {
    name: "XIAOBO CYMBALS",
    kind: "openhat",
    parts: [
      ["metal", [3900, 5700, 8300], 0.35, 0.5],
      ["hiss", 0.1, 0.3],
    ] as Part[],
  },
  tanggu_hi: {
    name: "TANGGU HIGH",
    kind: "tom",
    parts: [
      ["mem", 135, 0.25, 0.9, 0.25],
      ["hiss", 0.006, 0.3],
    ] as Part[],
  },
  xiaoluo: {
    name: "XIAOLUO (RISING GONG)",
    kind: "perc",
    parts: [
      ["glide", 640, 860, 0.12, 0.45, 0.7],
      ["glide", 1610, 2160, 0.12, 0.3, 0.25],
    ] as Part[],
  },
  bangzi: { name: "BANGZI", kind: "rim", parts: [["modal", 1600, 0.025, 0.9]] as Part[] },
  daluo: {
    name: "DALUO (FALLING GONG)",
    kind: "crash",
    parts: [
      ["glide", 430, 330, 0.15, 1.1, 0.6],
      ["glide", 1080, 830, 0.15, 0.9, 0.25],
      ["metal", [2100, 3300, 4700], 0.6, 0.25],
    ] as Part[],
    long: true,
  },
  yunluo: {
    name: "YUNLUO BELL",
    kind: "ride",
    parts: [
      ["harm", 1240, 0.6, 0.6, [1, 0, 0.3]],
      ["modal", 1240, 0.5, 0.3],
    ] as Part[],
    long: true,
  },
  naobo: {
    name: "NAOBO CYMBALS",
    kind: "fx",
    parts: [
      ["metal", [1700, 2600, 3800, 5600, 7900], 0.5, 0.7],
      ["hiss", 0.15, 0.4],
    ] as Part[],
    drive: 1.5,
    long: true,
  },
  kendang_dah: {
    name: "KENDANG DAH",
    kind: "kick",
    parts: [
      ["mem", 98, 0.3, 0.95, 0.2],
      ["low", 0.02, 0.3],
    ] as Part[],
  },
  kendang_tak: {
    name: "KENDANG TAK",
    kind: "snare",
    parts: [
      ["mem", 520, 0.03, 0.5],
      ["hiss", 0.02, 0.7],
    ] as Part[],
  },
  kendang_tung: {
    name: "KENDANG TUNG",
    kind: "clap",
    parts: [
      ["mem", 235, 0.14, 0.85, 0.1],
      ["hiss", 0.004, 0.25],
    ] as Part[],
  },
  ceng_ceng: {
    name: "CENG-CENG",
    kind: "hat",
    parts: [
      ["metal", [4100, 6100, 8600], 0.04, 0.6],
      ["hiss", 0.02, 0.3],
    ] as Part[],
  },
  ceng_open: {
    name: "CENG-CENG OPEN",
    kind: "openhat",
    parts: [
      ["metal", [4100, 6100, 8600], 0.3, 0.6],
      ["hiss", 0.1, 0.3],
    ] as Part[],
  },
  kempul: {
    name: "KEMPUL",
    kind: "tom",
    parts: [
      ["harm", 155, 1.0, 0.75, [1, 0.35, 0.2]],
      ["modal", 157, 0.9, 0.3],
    ] as Part[],
    long: true,
  },
  saron: {
    name: "SARON",
    kind: "perc",
    parts: [
      ["modal", 622, 0.7, 0.75],
      ["harm", 1717, 0.25, 0.2, [1]],
    ] as Part[],
    long: true,
  },
  kethuk: {
    name: "KETHUK",
    kind: "rim",
    parts: [
      ["modal", 330, 0.07, 0.85],
      ["low", 0.01, 0.2],
    ] as Part[],
  },
  gong_ageng: {
    name: "GONG AGENG",
    kind: "crash",
    parts: [
      ["harm", 62, 1.2, 0.7, [1, 0.5, 0.25]],
      ["modal", 63.5, 1.1, 0.4],
    ] as Part[],
    long: true,
  },
  bonang: {
    name: "BONANG",
    kind: "ride",
    parts: [
      ["modal", 480, 0.5, 0.8],
      ["hiss", 0.004, 0.2],
    ] as Part[],
    long: true,
  },
  gender: {
    name: "GENDER SHIMMER",
    kind: "fx",
    parts: [
      ["harm", 880, 1.1, 0.45, [1, 0.15]],
      ["harm", 886, 1.1, 0.45, [1, 0.15]],
    ] as Part[],
    long: true,
  },
  bodhran_lo: {
    name: "BODHRÁN LOW",
    kind: "kick",
    parts: [
      ["mem", 76, 0.22, 0.95, 0.2],
      ["low", 0.015, 0.4],
      ["hiss", 0.004, 0.25],
    ] as Part[],
  },
  bodhran_hi: {
    name: "BODHRÁN HIGH",
    kind: "snare",
    parts: [
      ["mem", 152, 0.13, 0.85, 0.15],
      ["hiss", 0.005, 0.45],
    ] as Part[],
  },
  bodhran_rim: {
    name: "BODHRÁN RIM",
    kind: "clap",
    parts: [
      ["modal", 1050, 0.02, 0.8],
      ["hiss", 0.004, 0.35],
    ] as Part[],
  },
  spoons: {
    name: "SPOONS",
    kind: "hat",
    parts: [["modal", 1400, 0.02, 0.8]] as Part[],
    rep: [0, 0.035],
  },
  bodhran_mid: {
    name: "BODHRÁN MID",
    kind: "tom",
    parts: [
      ["mem", 110, 0.18, 0.9, 0.18],
      ["hiss", 0.005, 0.35],
    ] as Part[],
  },
  bones: {
    name: "BONES",
    kind: "perc",
    parts: [
      ["modal", 1150, 0.018, 0.9],
      ["modal", 1900, 0.01, 0.3],
    ] as Part[],
  },
  tipper_click: {
    name: "TIPPER CLICK",
    kind: "rim",
    parts: [["modal", 1750, 0.01, 0.8]] as Part[],
  },
  lambeg: {
    name: "LAMBEG DRUM",
    kind: "crash",
    parts: [
      ["mem", 185, 0.16, 0.8, 0.1],
      ["hiss", 0.05, 0.7],
    ] as Part[],
    drive: 1,
  },
  bodhran_triplet: {
    name: "BODHRÁN TRIPLET",
    kind: "fx",
    parts: [
      ["mem", 152, 0.1, 0.8, 0.15],
      ["hiss", 0.005, 0.4],
    ] as Part[],
    rep: [0, 0.09, 0.18],
  },
  log_drum: {
    name: "LOG DRUM",
    kind: "kick",
    parts: [
      ["glide", 120, 58, 0.03, 0.5, 0.9],
      ["harm", 116, 0.12, 0.3, [0, 1]],
    ] as Part[],
    drive: 1.2,
  },
};

const KINDS: DrumPad["kind"][] = [
  "kick",
  "snare",
  "clap",
  "hat",
  "openhat",
  "tom",
  "perc",
  "rim",
  "crash",
  "ride",
  "fx",
];
const pads = (voices: string) =>
  Object.fromEntries(voices.split(" ").map((v, i) => [KINDS[i]!, v])) as Record<
    DrumPad["kind"],
    string
  >;
/** Which voice each of the eleven standard pads plays in a world kit. */
export const WORLD_PADS: Partial<Record<DrumKitId, Record<DrumPad["kind"], string>>> = {
  india: pads(
    "tabla_ge tabla_na tabla_te ghungroo manjira tabla_tin tabla_ke dholak_hi dhol_bass dholak_lo tabla_slide",
  ),
  japan: pads(
    "odaiko shime hyoshigi taiko_ka chappa chudaiko okedo ka_hi dora atarigane taiko_roll",
  ),
  westafrica: pads(
    "dundun djembe_slap djembe_tone shekere_short shekere djembe_bass kenkeni gankogui_hi sangban gankogui_lo talking_drum",
  ),
  brazil: pads(
    "surdo caixa tamborim ganza pandeiro repinique agogo_hi surdo_rim apito agogo_lo cuica",
  ),
  middleeast: pads(
    "doum tek ka riq_tick riq_shake bendir darbuka_slap zills_closed daf zills darbuka_roll",
  ),
  china: pads("tanggu bangu paiban muyu xiaobo tanggu_hi xiaoluo bangzi daluo yunluo naobo"),
  indonesia: pads(
    "kendang_dah kendang_tak kendang_tung ceng_ceng ceng_open kempul saron kethuk gong_ageng bonang gender",
  ),
  celtic: pads(
    "bodhran_lo bodhran_hi bodhran_rim spoons tambourine bodhran_mid bones tipper_click lambeg triangle bodhran_triplet",
  ),
};

/** Deterministic PCM for one world voice (same shaping as the other built-in drums). */
export function renderWorldVoice(
  voice: WorldVoice,
  seedText: string,
  decay: number,
  sampleRate: number,
  bright = 1,
): Float32Array {
  const d = Math.max(0.1, Math.min(2, decay + 0.1));
  const last = voice.rep?.[voice.rep.length - 1] ?? 0;
  const seconds = Math.min(4, (voice.long ? 3.2 : 1) * d + last);
  const pcm = new Float32Array(Math.ceil(seconds * sampleRate));
  let seed = 2166136261;
  for (const c of seedText) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  const random = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 2147483648 - 1;
  };
  const TAU = 2 * Math.PI;
  const offsets = voice.rep ?? [0];
  const drive = voice.drive ?? 0;
  let low = 0;
  for (let i = 0; i < pcm.length; i++) {
    const now = i / sampleRate;
    const n = random();
    low += (n - low) * 0.2;
    const hiss = n - low;
    let s = 0;
    for (const at of offsets) {
      const t = now - at;
      if (t < 0) continue;
      const onset = Math.min(1, (t * sampleRate) / 8);
      let hit = 0;
      for (const part of voice.parts) {
        switch (part[0]) {
          case "mem": {
            const [, f, tail, g, bend = 0.08] = part;
            hit +=
              g *
              (Math.sin(TAU * f * (1 + bend * Math.exp(-t / 0.03)) * t) *
                Math.exp(-t / (tail * d)) +
                0.3 * Math.sin(TAU * f * 1.505 * t) * Math.exp(-t / (tail * 0.4 * d)));
            break;
          }
          case "glide": {
            const [, f0, f1, time, tail, g] = part;
            const phase = TAU * (f1 * t + (f0 - f1) * time * (1 - Math.exp(-t / time)));
            hit += g * Math.sin(phase) * Math.exp(-t / (tail * d));
            break;
          }
          case "harm": {
            const [, f, tail, g, amps] = part;
            let sum = 0;
            for (let k = 0; k < amps.length; k++)
              sum +=
                (amps[k] ?? 0) *
                Math.sin(TAU * f * (k + 1) * t) *
                Math.exp(-t / ((tail * d) / (1 + 0.35 * k)));
            hit += g * sum;
            break;
          }
          case "modal": {
            const [, f, tail, g] = part;
            hit +=
              g *
              (Math.sin(TAU * f * t) * Math.exp(-t / (tail * d)) +
                0.4 * Math.sin(TAU * f * 1.593 * t) * Math.exp(-t / (tail * 0.5 * d)) +
                0.2 * Math.sin(TAU * f * 2.137 * t) * Math.exp(-t / (tail * 0.3 * d)));
            break;
          }
          case "metal":
          case "sq": {
            const [type, fs, tail, g] = part;
            let sum = 0;
            for (const f of fs) {
              const w = Math.sin(TAU * f * bright * t);
              sum += type === "sq" ? Math.sign(w) : w;
            }
            hit += ((g * sum) / fs.length) * Math.exp(-t / (tail * d));
            break;
          }
          default: {
            const [type, tail, g, fade = 0] = part;
            const src = type === "low" ? low * 2.2 : hiss;
            hit += g * src * (fade > 0 ? Math.min(1, t / fade) : 1) * Math.exp(-t / (tail * d));
          }
        }
      }
      s += hit * onset;
    }
    if (drive > 0) s = Math.tanh(s * (1 + drive));
    pcm[i] = Math.tanh(s) * 0.85;
  }
  for (let i = Math.max(0, pcm.length - 128); i < pcm.length; i++)
    pcm[i] = ((pcm[i] ?? 0) * (pcm.length - i)) / 128;
  return pcm;
}
