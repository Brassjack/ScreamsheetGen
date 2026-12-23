import { z } from "zod";
import { DETAILS, FRAMING_LABEL, ROLES, SEXES, type CharacterSpec, type Details, type Take } from "../src/types.ts";
import { gearLines, specGear } from "./gear.ts";
import { openrouter } from "./openrouter.ts";

export const DEFAULT_TEXT_MODEL = process.env.OPENROUTER_TEXT_MODEL || "anthropic/claude-opus-5.5";
// Optional: low | medium | high. Only sent when set, because models without
// reasoning support would otherwise be filtered out by require_parameters.
const REASONING_EFFORT = process.env.OPENROUTER_TEXT_EFFORT;

export const takesSchema = (count: number) =>
  z.object({
    takes: z.array(z.object({ caption: z.string().min(1), twist: z.string().min(1) })).length(count),
  });

export const SurpriseSchema = z.object({
  name: z.string().min(1),
  role: z.enum(ROLES),
  sex: z.enum(SEXES),
  description: z.string().min(1),
  details: z.object(Object.fromEntries(DETAILS.map((d) => [d.key, z.string()])) as Record<keyof Details, z.ZodString>),
});
export type Surprise = z.infer<typeof SurpriseSchema>;

/** JSON schema for strict structured output: drop keywords providers commonly reject. */
function strictSchema(schema: z.ZodType): unknown {
  const drop = new Set(["$schema", "minimum", "maximum", "minItems", "maxItems", "minLength", "maxLength"]);
  const strip = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(strip);
    if (!node || typeof node !== "object") return node;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(node)) if (!drop.has(k)) out[k] = strip(v);
    return out;
  };
  return strip(z.toJSONSchema(schema, { target: "draft-7", io: "output" }));
}

export interface ChatRequest {
  model: string;
  system: string;
  user: string;
  schemaName: string;
  schema: unknown;
}

/** Sends one structured-output chat request and returns the raw reply text. */
export type ChatFn = (req: ChatRequest) => Promise<string>;

interface ChatResponse {
  choices?: { finish_reason?: string; message?: { content?: string | null; refusal?: string | null } }[];
}

export const openrouterChat: ChatFn = async (req) => {
  const json = await openrouter<ChatResponse>("/chat/completions", {
    model: req.model,
    max_tokens: 8000,
    messages: [
      { role: "system", content: req.system },
      { role: "user", content: req.user },
    ],
    response_format: { type: "json_schema", json_schema: { name: req.schemaName, strict: true, schema: req.schema } },
    // Fail rather than route to an endpoint that would ignore the schema.
    provider: { require_parameters: true },
    ...(REASONING_EFFORT ? { reasoning: { effort: REASONING_EFFORT } } : {}),
  });
  const choice = json.choices?.[0];
  if (choice?.message?.refusal) throw new Error(`${req.model} declined: ${choice.message.refusal}`);
  const content = choice?.message?.content;
  if (!content) throw new Error(`${req.model} returned an empty reply${choice?.finish_reason ? ` (${choice.finish_reason})` : ""}.`);
  return content;
};

/** Parse a reply against a schema; throws with a short reason if it doesn't match. */
export function parseReply<T>(content: string, schema: z.ZodType<T>): T {
  let parsed: unknown;
  try {
    // Some models wrap JSON in a code fence even in structured mode.
    parsed = JSON.parse(content.replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, ""));
  } catch {
    throw new Error("reply was not valid JSON");
  }
  const result = schema.safeParse(parsed);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new Error(`reply didn't match the format (${issue.path.join(".")}: ${issue.message})`);
  }
  return result.data;
}

/** Ask once, retry once on any failure; null if both attempts fail. */
async function askTwice<T>(chat: ChatFn, req: ChatRequest, schema: z.ZodType<T>): Promise<T | null> {
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      return parseReply(await chat(req), schema);
    } catch (err) {
      console.warn(`${req.schemaName} attempt ${attempt} failed: ${(err as Error).message}`);
    }
  }
  return null;
}

function briefText(spec: CharacterSpec): string {
  const lines = [
    `Name: ${spec.name || "(blank)"}`,
    `Role: ${spec.role || "(blank)"}`,
    `Sex: ${spec.sex || "(blank)"}`,
    `Description: ${spec.description.trim() || "(blank)"}`,
    `Framing: ${FRAMING_LABEL[spec.framing]}`,
  ];
  for (const { key, label } of DETAILS) lines.push(`${label}: ${spec.details[key].trim() || "(blank)"}`);
  lines.push(...gearLines(specGear(spec).map((g) => ({ ...g, ref: undefined })), 1));
  return lines.join("\n");
}

const takesSystem = (count: number) => `You help a Cyberpunk RED game master get ${count === 1 ? "a strong portrait" : `${count} different portraits`} of one character.
Given the brief, write exactly ${count} take${count === 1 ? "" : "s"}. Each is:
- twist: 1-2 sentences telling the image model the pose, expression, simple background location and the two neon colours lighting this version.
- caption: under 8 words summarising the twist for the GM, e.g. "Side-eye at the bar, amber and cyan".
Rules:
- It is always the same person: never change or add to their sex, age, body, face, hair, clothes, cyberware or gear.
- Anything the GM filled in is fixed, including mood, setting and neon colours. Vary only what is blank.
- Choose places and neon colours that suit the character. Don't default to a violet and green bar.
- If the brief includes notable cyberware or weapons, choose a pose that shows them clearly and whole, without describing how they are built.
- Keep the face clearly visible and facing at least partly towards the viewer.
- Never mention art style, medium, rendering, camera or text: those are fixed elsewhere.`;

/** Different takes on one character; null if the model fails twice (callers fall back to the plain prompt). */
export async function generateTakes(
  spec: CharacterSpec,
  count: number,
  model = DEFAULT_TEXT_MODEL,
  chat: ChatFn = openrouterChat,
): Promise<Take[] | null> {
  const schema = takesSchema(count);
  const reply = await askTwice(
    chat,
    { model, system: takesSystem(count), user: briefText(spec), schemaName: "character_takes", schema: strictSchema(schema) },
    schema,
  );
  return reply ? reply.takes.map((t) => ({ caption: t.caption.trim(), twist: t.twist.trim() })) : null;
}

const SURPRISE_SYSTEM = `You help a Cyberpunk RED game master invent characters for Night City in 2045, the Time of the Red.
Fill in the blank parts of the character brief so it describes one specific, memorable person who can be drawn.
Rules:
- Repeat anything the GM filled in, and make everything else fit it.
- Avoid clichés: give each character one surprising visual detail. Vary age, build, ethnicity and sex.
- Description: 1-2 sentences on who they are and what stands out about how they look. Under 40 words.
- Each detail: a short phrase of under 12 words, only things that can be seen.
- Not everyone is dangerous or heavily chromed. Write "none" for cyberware or gear when that suits them.
- Never mention art style, medium or rendering.`;

/** Fill only the blanks: whatever the GM typed always stays. */
export function fillBlanks(spec: CharacterSpec, s: Surprise): CharacterSpec {
  const keep = (mine: string, theirs: string) => (mine.trim() ? mine : theirs.trim());
  return {
    name: keep(spec.name, s.name),
    role: keep(spec.role, s.role),
    sex: keep(spec.sex, s.sex),
    framing: spec.framing,
    description: keep(spec.description, s.description),
    details: Object.fromEntries(DETAILS.map(({ key }) => [key, keep(spec.details[key], s.details[key])])) as Details,
  };
}

/** Invent the blank parts of a character; null if the model fails twice. */
export async function surprise(
  spec: CharacterSpec,
  model = DEFAULT_TEXT_MODEL,
  chat: ChatFn = openrouterChat,
): Promise<CharacterSpec | null> {
  const reply = await askTwice(
    chat,
    { model, system: SURPRISE_SYSTEM, user: briefText(spec), schemaName: "character", schema: strictSchema(SurpriseSchema) },
    SurpriseSchema,
  );
  return reply && fillBlanks(spec, reply);
}
