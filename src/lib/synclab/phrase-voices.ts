/**
 * Voices and accents offered for Melody Match's spoken phrase (client-safe list; the server
 * accepts only these ids). The voices are licensed AI voices described by how they sound; an
 * accent is the same AI voice asked to speak with that accent, not a person from that country.
 */
export const PHRASE_VOICES = [
  { id: "g7LVvkPWALzPxOQbF6OE", name: "Jade", group: "Women", about: "young, upbeat" },
  { id: "QtY3JBOUKEB5xzrRfOKc", name: "Maisie", group: "Women", about: "young, friendly" },
  { id: "hpp4J3VqNfWAUOO0d1Us", name: "Bella", group: "Women", about: "bright" },
  { id: "OZ0L6eISlOejga3XjDFt", name: "Talia", group: "Women", about: "warm, soft" },
  { id: "WQP7cQUF5aAS6Axh5yaa", name: "Elara", group: "Women", about: "crisp" },
  { id: "dvbL7qkNGZY1IqPGZAjM", name: "Elowen", group: "Women", about: "lively" },
  { id: "BFd5oBc2DDna33pSi4Gf", name: "Alicia", group: "Women", about: "British, polished" },
  { id: "22N9cF8z0o7y23njdyaY", name: "Florence", group: "Women", about: "British, moody" },
  { id: "YX3sKAzF8vRYXlehXyAf", name: "Hazel", group: "Women", about: "British, young" },
  { id: "Dh68koMHNSYl8A1jH9Je", name: "Addison", group: "Women", about: "Australian, young" },
  { id: "7QN34D2r3hCNwbOYIeK0", name: "Warren", group: "Men", about: "young, relaxed" },
  { id: "l7kNoIfnJKPg7779LI2t", name: "Eddie", group: "Men", about: "young, natural" },
  { id: "AaOhDHYJ1XLZk74lXhdE", name: "Caleb", group: "Men", about: "young, steady" },
  { id: "ktkP7Nsj67dw2zcplQYt", name: "Lawrence", group: "Men", about: "young, bright" },
  { id: "gOupLcAkjEnguROwi4oS", name: "Darian", group: "Men", about: "warm" },
  { id: "5OSluWlAJntR1KG2pWaB", name: "Callum", group: "Men", about: "husky" },
  { id: "10NkTYmU7tSz3Kkl3Lex", name: "Kaelen", group: "Men", about: "deep, tough" },
  { id: "8dEUmyPMdDdK91vboYih", name: "Sawyer", group: "Men", about: "late-night" },
  { id: "FrS6cKLB1wg4WYgPa9GW", name: "Wyatt", group: "Men", about: "older, seasoned" },
  { id: "6WwXjDDEMyNmFG95zycZ", name: "Eldrin", group: "Men", about: "British, deep" },
  { id: "fnYMz3F5gMEDGMWcH1ex", name: "Finley", group: "Men", about: "British, older" },
  { id: "jSuBIjxMKhqIfb0wCK1F", name: "Baxter", group: "Men", about: "Australian, dry" },
] as const;
export type PhraseVoiceId = (typeof PHRASE_VOICES)[number]["id"];
export const PHRASE_VOICE_IDS = PHRASE_VOICES.map((v) => v.id) as [
  PhraseVoiceId,
  ...PhraseVoiceId[],
];
export const DEFAULT_PHRASE_VOICE: PhraseVoiceId = "g7LVvkPWALzPxOQbF6OE";

export const PHRASE_ACCENTS = [
  "Jamaican",
  "Nigerian",
  "Ghanaian",
  "Kenyan",
  "South African",
  "French",
  "Spanish",
  "Mexican",
  "Brazilian",
  "Italian",
  "German",
  "Russian",
  "Indian",
  "Japanese",
  "Chinese",
  "Korean",
  "Arabic",
  "Irish",
  "Scottish",
] as const;
export type PhraseAccent = (typeof PHRASE_ACCENTS)[number];

/** The words as sent to the voice: an accent is a direction in brackets, never spoken aloud. */
export const directedPhrase = (text: string, accent?: PhraseAccent | null) =>
  accent ? `[strong ${accent} accent] ${text}` : text;
