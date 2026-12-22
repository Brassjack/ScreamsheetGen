import type { MapSpec, Openness, Question, StoredImage, Version } from "./types";

export interface Tile {
  caption: string;
  twist: string;
  image?: StoredImage;
  error?: string;
  loading?: boolean;
}

export interface Session {
  description: string;
  squaresW: number;
  squaresH: number;
  openness: Openness;
  /** null until questions have been asked for the current brief. */
  questions: Question[] | null;
  /** Answer per question id; empty or missing means skipped. */
  answers: Record<string, string>;
  /** The spec the current batch was made from, reused for edits. */
  batchSpec: MapSpec | null;
  tiles: Tile[] | null;
  versions: Version[];
  currentVersionId: string | null;
}

export const emptySession = (): Session => ({
  description: "",
  squaresW: 20,
  squaresH: 15,
  openness: "mixed",
  questions: null,
  answers: {},
  batchSpec: null,
  tiles: null,
  versions: [],
  currentVersionId: null,
});

const KEY = "mapmaker.session.v1";

export function loadSession(): Session {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptySession();
    const s = { ...emptySession(), ...(JSON.parse(raw) as Partial<Session>) };
    // Requests in flight when the page closed will never finish.
    s.tiles = s.tiles?.map((t) => (t.loading ? { ...t, loading: false, error: t.image ? undefined : "Interrupted, retry." } : t)) ?? null;
    return s;
  } catch {
    return emptySession();
  }
}

export function saveSession(s: Session): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Storage full or disabled: the session just won't survive a reload.
  }
}

export function specFrom(s: Session): MapSpec {
  const answers = (s.questions ?? [])
    .map((q) => ({ question: q.text, answer: (s.answers[q.id] ?? "").trim() }))
    .filter((a) => a.answer);
  return { description: s.description.trim(), squaresW: s.squaresW, squaresH: s.squaresH, openness: s.openness, answers };
}

export const uid = () => Math.random().toString(36).slice(2, 10);

/** "A neon-lit noodle bar under…" → "neon-lit-noodle-bar". */
export function slugify(description: string): string {
  const stop = new Set(["a", "an", "the", "of", "with", "and", "in", "on", "at", "under"]);
  const words = description
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !stop.has(w))
    .slice(0, 4);
  return words.join("-") || "map";
}

