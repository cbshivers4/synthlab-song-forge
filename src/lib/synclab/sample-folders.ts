/** Category folders offered whenever a sample is saved to My Library. */
export const SAMPLE_FOLDERS = [
  "Drums",
  "Bass",
  "Vocals",
  "Keys & Synths",
  "Guitars",
  "Loops",
  "FX",
  "Recordings",
  "Music",
  "Video",
] as const;
export type SampleFolder = (typeof SAMPLE_FOLDERS)[number];

const RULES: [SampleFolder, RegExp][] = [
  ["Video", /\.mp4$/],
  ["Loops", /\b(loops?|breaks?|breakbeat|groove)\b|\d{2,3}\s?bpm/],
  [
    "Drums",
    /\b(kicks?|snares?|hi-?hats?|hats?|claps?|toms?|cymbals?|crash|ride|rims?|rimshot|perc|percussion|drums?|808|909|cowbell|shaker|conga|bongo|tambourine|snap)\b/,
  ],
  ["Bass", /\b(bass|sub|reese)\b/],
  ["Vocals", /\b(vox|vocals?|voice|acapella|adlibs?|chant|choir|spoken|rap|sing|shout)\b/],
  ["Guitars", /\b(guitars?|gtr|strum|riff)\b/],
  [
    "Keys & Synths",
    /\b(piano|keys|rhodes|organ|synth|pad|lead|pluck|chords?|stab|strings?|brass|bells?|arp)\b/,
  ],
  ["FX", /\b(fx|sfx|riser|sweep|impact|noise|whoosh|siren|scratch|laser|downlifter|uplifter)\b/],
  ["Recordings", /\b(rec|recording|take|mic|memo|sampled|idea)\b/],
];

/**
 * Best-guess category from the file or sample name. Songs (MP3 with no instrument word) go to
 * Music; anything unrecognised goes to `fallback`.
 */
export function sampleFolderFor(name: string, fallback: SampleFolder = "Recordings"): string {
  const text = name.toLowerCase().replace(/[_]+/g, " ");
  for (const [folder, rule] of RULES) if (rule.test(text)) return folder;
  return /\.mp3$/.test(text) ? "Music" : fallback;
}
