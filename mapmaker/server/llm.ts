import { z } from "zod";
import { METRES_PER_SQUARE, NUM_VARIATIONS, OPENNESS_HINT, type MapSpec, type Question, type Variation } from "../src/types.ts";
import { openrouter } from "./openrouter.ts";

export const DEFAULT_TEXT_MODEL = process.env.OPENROUTER_TEXT_MODEL || "anthropic/claude-opus-5.5";
// Optional: low | medium | high. Only sent when set, because models without
// reasoning support would otherwise be filtered out by require_parameters.
const REASONING_EFFORT = process.env.OPENROUTER_TEXT_EFFORT;

export const QuestionsSchema = z.object({
  questions: z
    .array(
      z.object({
        text: z.string().min(1),
        options: z.array(z.string().min(1)).min(2).max(4),
      }),
    )
    .min(3)
    .max(6),
});

export const VariationsSchema = z.object({
  variations: z
    .array(z.object({ caption: z.string().min(1), twist: z.string().min(1) }))
    .length(NUM_VARIATIONS),
});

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

function briefText(spec: Omit<MapSpec, "answers"> & { answers?: MapSpec["answers"] }): string {
  const lines = [
    `Location: ${spec.description.trim()}`,
    `Size: ${spec.squaresW} × ${spec.squaresH} squares of ${METRES_PER_SQUARE} m (${spec.squaresW * METRES_PER_SQUARE} m × ${spec.squaresH * METRES_PER_SQUARE} m).`,
    `Openness: ${spec.openness}. ${OPENNESS_HINT[spec.openness]}`,
  ];
  const answers = (spec.answers ?? []).filter((a) => a.answer.trim());
  if (answers.length) lines.push("GM's answers:", ...answers.map((a) => `- ${a.question} ${a.answer}`));
  return lines.join("\n");
}

const QUESTIONS_SYSTEM = `You help a Cyberpunk RED game master brief an image model that paints top-down tactical battle maps.
Given the GM's description, ask 3 to 6 short multiple-choice questions whose answers would most change what the map looks like or how a fight on it plays: entrances and exits, how spaces connect, key features and cover, time of day and lighting, condition and clutter.
Rules:
- Each question has 2 to 4 short, concrete options. The GM can also type their own answer, so don't add an "other" option.
- Don't ask about the map size or how open or cramped it is: those are already set. Never contradict the openness level.
- Don't ask about anything the description already answers.
- The map is one flat level seen from above: don't ask about upper floors, basements or anything off the map.
- Don't ask about art style, the grid or the camera angle.`;

/** 3–6 refining questions for a description; an empty list if the model fails twice. */
export async function generateQuestions(
  spec: Omit<MapSpec, "answers">,
  model = DEFAULT_TEXT_MODEL,
  chat: ChatFn = openrouterChat,
): Promise<Question[]> {
  const reply = await askTwice(
    chat,
    { model, system: QUESTIONS_SYSTEM, user: briefText(spec), schemaName: "map_questions", schema: strictSchema(QuestionsSchema) },
    QuestionsSchema,
  );
  return (reply?.questions ?? []).map((q, i) => ({ id: `q${i + 1}`, text: q.text.trim(), options: q.options.map((o) => o.trim()) }));
}

const VARIATIONS_SYSTEM = `You help a Cyberpunk RED game master get ${NUM_VARIATIONS} different takes on one top-down tactical battle map.
Given the brief, write ${NUM_VARIATIONS} variations. Each is:
- twist: 1-2 sentences telling the image model how this version interprets the brief, e.g. where the entrances are, how the main space is arranged, the lighting mood, which props provide cover.
- caption: under 10 words summarising the twist for the GM, e.g. "Alley entrance, harsh pink neon, crates for cover".
Rules:
- Make the ${NUM_VARIATIONS} variations clearly different from each other.
- Stay inside the brief: never change the size, the openness level, the GM's answers, or the location.
- The map is one flat level seen from above: no upper floors or basements.
- Don't mention art style, the grid, text or the camera angle: those are fixed elsewhere.`;

/** Prompt variations; null if the model fails twice (callers fall back to the base prompt). */
export async function generateVariations(
  spec: MapSpec,
  model = DEFAULT_TEXT_MODEL,
  chat: ChatFn = openrouterChat,
): Promise<Variation[] | null> {
  const reply = await askTwice(
    chat,
    { model, system: VARIATIONS_SYSTEM, user: briefText(spec), schemaName: "map_variations", schema: strictSchema(VariationsSchema) },
    VariationsSchema,
  );
  return reply ? reply.variations.map((v) => ({ caption: v.caption.trim(), twist: v.twist.trim() })) : null;
}
