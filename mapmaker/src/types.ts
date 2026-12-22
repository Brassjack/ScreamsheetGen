// Shared by the browser and the server.

export const OPENNESS = ["cramped", "mixed", "open", "wide"] as const;
export type Openness = (typeof OPENNESS)[number];

export const OPENNESS_LABEL: Record<Openness, string> = {
  cramped: "Cramped",
  mixed: "Mixed",
  open: "Open",
  wide: "Wide open",
};

/** One-line explanation shown under the openness picker. */
export const OPENNESS_HINT: Record<Openness, string> = {
  cramped: "Small rooms, 1–2 square corridors, dense hard cover, sightlines mostly under 5 squares.",
  mixed: "Rooms of different sizes, a few chokepoints, cover every 3–5 squares, some long sightlines.",
  open: "Large rooms or yards, scattered cover with gaps, long sightlines.",
  wide: "Few walls, sparse cover, sightlines across most of the map.",
};

export const SIZE_PRESETS = [
  { label: "Small", w: 15, h: 10 },
  { label: "Medium", w: 20, h: 15 },
  { label: "Large", w: 30, h: 20 },
] as const;

export const METRES_PER_SQUARE = 2;
export const MIN_SQUARES = 4;
export const MAX_SQUARES = 60;
export const MAX_RATIO = 3;
export const NUM_VARIATIONS = 4;

export interface Answer {
  question: string;
  answer: string;
}

export interface MapSpec {
  description: string;
  squaresW: number;
  squaresH: number;
  openness: Openness;
  /** Skipped questions are left out. */
  answers: Answer[];
}

export interface Question {
  id: string;
  text: string;
  /** 2–4 options; the UI adds "Other". */
  options: string[];
}

export interface Variation {
  caption: string;
  twist: string;
}

export interface StoredImage {
  imageId: string;
  src: string;
  width: number;
  height: number;
  pxPerSquare: number;
}

export interface Version {
  id: string;
  parentId: string | null;
  image: StoredImage;
  instruction: string | null;
}

/** Returns an error message, or null if the size is usable. */
export function sizeError(w: number, h: number): string | null {
  if (!Number.isInteger(w) || !Number.isInteger(h)) return "Width and height must be whole numbers of squares.";
  if (w < MIN_SQUARES || h < MIN_SQUARES || w > MAX_SQUARES || h > MAX_SQUARES)
    return `Each side must be ${MIN_SQUARES}–${MAX_SQUARES} squares.`;
  if (Math.max(w / h, h / w) > MAX_RATIO) return `The map can be at most ${MAX_RATIO}× longer than it is wide.`;
  return null;
}
