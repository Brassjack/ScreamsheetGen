import { readFile } from "node:fs/promises";
import path from "node:path";
import gear from "../style/gear.json";
import { DETAILS, type CharacterSpec } from "../src/types.ts";

/** What a Cyberpunk term looks like. The image model can't be trusted to know the game's terms. */
export interface Gear {
  /** Groups the file by topic. "group" entries are a usual look, which the character's own details override. */
  kind: string;
  name: string;
  /** Lowercase words that trigger this entry. Plurals and punctuation are handled. */
  match: string[];
  looks: string;
  /** The mistakes to rule out. */
  avoid?: string;
  /** Where the description comes from, for people checking it. Not sent to the model. */
  source: string;
  /** An approved picture in style/gear/ showing it drawn right. */
  ref?: string;
}

export const GEAR: Gear[] = gear;
export const GEAR_DIR = path.resolve("style/gear");
const MAX_REFS = 3;

const plain = (s: string) => ` ${s.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, " ").trim()} `;

/** Every trigger, longest first, so "popup shotgun" wins over "shotgun". */
const TRIGGERS = GEAR.flatMap((g) => g.match.map((m) => ({ g, m }))).sort((a, b) => b.m.length - a.m.length);

/** Glossary entries mentioned in some text, in the order they appear, skipping ones it rules out ("no mantis blades"). */
export function findGear(text: string): Gear[] {
  let t = plain(text);
  const at = new Map<Gear, number>();
  for (const { g, m } of TRIGGERS) {
    t = t.replace(new RegExp(` ((?:no|without) )?${m}s?(?= )`, "g"), (hit: string, no: string | undefined, pos: number) => {
      if (!no) at.set(g, Math.min(pos, at.get(g) ?? Infinity));
      return " ".padEnd(hit.length, "#"); // used up, so shorter triggers can't match inside it
    });
  }
  return [...at].sort((a, b) => a[1] - b[1]).map(([g]) => g);
}

export const specGear = (spec: CharacterSpec): Gear[] =>
  findGear([spec.description, ...DETAILS.map((d) => spec.details[d.key])].join(" . "));

/** Prompt lines describing the gear. `firstRef` is the position of the first gear reference among the images sent. */
export function gearLines(found: Gear[], firstRef: number): string[] {
  if (!found.length) return [];
  let n = firstRef;
  const refs = new Set(gearWithRefs(found));
  return [
    "Get these right. This is what they look like. If the character's own details above say otherwise, follow those:",
    ...found.map((g) => {
      const ref = refs.has(g) ? ` Reference image ${n++} shows its correct construction: copy that, not the person or pose.` : "";
      return `- ${g.name}: ${g.looks}${g.avoid ? ` ${g.avoid}` : ""}${ref}`;
    }),
  ];
}

const gearWithRefs = (found: Gear[]) => found.filter((g) => g.ref).slice(0, MAX_REFS);

/** The gear's approved pictures as data: URLs, in the order gearLines numbers them. */
export const gearReferences = (found: Gear[]): Promise<string[]> =>
  Promise.all(
    gearWithRefs(found).map(async (g) => `data:image/webp;base64,${(await readFile(path.join(GEAR_DIR, g.ref!))).toString("base64")}`),
  );
