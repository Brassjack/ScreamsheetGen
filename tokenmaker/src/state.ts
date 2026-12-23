import type { TokenLook } from "./drawToken";
import { STYLE } from "./style";
import type { Crop } from "./token";
import { emptyDetails, type CharacterSpec, type StoredImage, type Version } from "./types";

export interface Tile {
  caption: string;
  twist: string;
  image?: StoredImage;
  error?: string;
  loading?: boolean;
}

export interface Session {
  spec: CharacterSpec;
  /** Pictures per batch. */
  count: number;
  /** The spec the current batch was made from. */
  batchSpec: CharacterSpec | null;
  tiles: Tile[] | null;
  /** The spec the picked picture was made from, reused for edits and filenames. */
  pickedSpec: CharacterSpec | null;
  versions: Version[];
  currentVersionId: string | null;
  /** Token crop per version id; missing means the default for the framing. */
  crops: Record<string, Crop>;
  look: TokenLook;
  /** Dollars spent on pictures for this character. */
  spent: number;
}

export const emptySpec = (): CharacterSpec => ({ name: "", role: "", sex: "", framing: "bust", description: "", details: emptyDetails() });

export const emptySession = (): Session => ({
  spec: emptySpec(),
  count: 2,
  batchSpec: null,
  tiles: null,
  pickedSpec: null,
  versions: [],
  currentVersionId: null,
  crops: {},
  look: { shape: "circle", colour: STYLE.ring.defaultColour },
  spent: 0,
});

const KEY = "tokenmaker.session.v1";

export function loadSession(): Session {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptySession();
    const s = { ...emptySession(), ...(JSON.parse(raw) as Partial<Session>) };
    // Sessions saved before a field existed get its blank value.
    s.spec = { ...emptySpec(), ...s.spec };
    // Requests in flight when the page closed will never finish.
    s.tiles = s.tiles?.map((t) => (t.loading ? { ...t, loading: false, error: "Interrupted, retry." } : t)) ?? null;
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

export const uid = () => Math.random().toString(36).slice(2, 10);

/** Filename stem: the name if there is one, otherwise the first words of the description. */
export function slugify(spec: CharacterSpec): string {
  const stop = new Set(["a", "an", "the", "of", "with", "and", "in", "on", "at"]);
  const words = (spec.name.trim() || spec.description)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !stop.has(w))
    .slice(0, 4);
  return words.join("-") || "character";
}
