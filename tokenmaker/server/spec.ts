import { DETAILS, FRAMINGS, ROLES, SEXES, type CharacterSpec, type Details } from "../src/types.ts";

export class BadRequest extends Error {}

export const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);

/** Validate and clean a character from a request body. */
export function readSpec(raw: unknown, needDescription = true): CharacterSpec {
  const s = (raw ?? {}) as Partial<CharacterSpec>;
  const description = (str(s.description) ?? "").slice(0, 2000);
  if (needDescription && !description) throw new BadRequest("Describe the character first.");
  if (!FRAMINGS.includes(s.framing as never)) throw new BadRequest("Pick a framing.");
  const role = str(s.role) ?? "";
  if (role && !ROLES.includes(role as never)) throw new BadRequest("Unknown role.");
  const sex = str(s.sex) ?? "";
  if (sex && !SEXES.includes(sex as never)) throw new BadRequest("Unknown sex.");
  const d = (s.details ?? {}) as Partial<Details>;
  const details = Object.fromEntries(DETAILS.map(({ key }) => [key, (str(d[key]) ?? "").slice(0, 300)])) as Details;
  return { name: (str(s.name) ?? "").slice(0, 80), role, sex, framing: s.framing!, description, details };
}
