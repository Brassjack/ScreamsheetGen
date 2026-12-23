// Shared by the browser and the server.

export const FRAMINGS = ["bust", "half", "full"] as const;
export type Framing = (typeof FRAMINGS)[number];
export const FRAMING_LABEL: Record<Framing, string> = { bust: "Bust", half: "Half body", full: "Full body" };

export const ROLES = [
  "Rockerboy", "Solo", "Netrunner", "Tech", "Medtech", "Media", "Exec", "Lawman", "Fixer", "Nomad", "Ganger", "Civilian",
] as const;

export const SEXES = ["Female", "Male", "Androgynous"] as const;

/** Optional details, in the order they appear in the form and the prompt. */
export const DETAILS = [
  { key: "age", label: "Age", placeholder: "late forties" },
  { key: "build", label: "Build", placeholder: "tall, wiry" },
  { key: "face", label: "Face and skin", placeholder: "dark brown skin, broken nose" },
  { key: "hair", label: "Hair", placeholder: "bleached mohawk" },
  { key: "clothes", label: "Clothes", placeholder: "patched armorjack over a band tee" },
  { key: "cyberware", label: "Cyberware", placeholder: "one chunky cybereye, or none" },
  { key: "gear", label: "Weapon or gear", placeholder: "battered shotgun on the shoulder" },
  { key: "mood", label: "Mood", placeholder: "amused, dangerous" },
  { key: "setting", label: "Setting", placeholder: "rainy rooftop" },
  { key: "neon", label: "Neon colours", placeholder: "amber and cyan" },
] as const;
export type DetailKey = (typeof DETAILS)[number]["key"];
export type Details = Record<DetailKey, string>;

export const emptyDetails = (): Details => Object.fromEntries(DETAILS.map((d) => [d.key, ""])) as Details;

export const COUNTS = [1, 2, 4] as const;

export interface CharacterSpec {
  name: string;
  /** Empty means no particular role. */
  role: string;
  /** Empty means either. */
  sex: string;
  framing: Framing;
  description: string;
  /** Blank details are left to the image model. */
  details: Details;
}

/** One interpretation of a character. */
export interface Take {
  caption: string;
  twist: string;
}

export interface StoredImage {
  imageId: string;
  src: string;
  width: number;
  height: number;
  /** The house style version that made it. */
  styleVersion: number;
}

export interface Version {
  id: string;
  parentId: string | null;
  image: StoredImage;
  instruction: string | null;
}
