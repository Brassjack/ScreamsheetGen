import { z } from "zod";
import { PRIORITIES, SECTIONS, type GenerateRequest, type GeneratedSheet } from "../src/types.ts";
import { normalizeGenerated } from "./normalize.ts";
import { openrouter, OpenRouterError } from "./openrouter.ts";
import { SYSTEM_PROMPT, userPrompt } from "./prompts.ts";

// No body/article field anywhere in this schema: the model cannot return article copy.
// The reply is also validated against it, so a model that ignores the format errors out
// instead of slipping extra text onto the sheet.
const GeneratedSchema = z.object({
  masthead: z.string(),
  tagline: z.string(),
  activeSection: z.enum(SECTIONS),
  stories: z.array(
    z.object({
      index: z.number().int().describe("0-based index of the GM headline this entry frames"),
      section: z.enum(SECTIONS),
      kicker: z.string(),
      subhead: z.string(),
      byline: z.string(),
      dateline: z.string(),
      priority: z.enum(PRIORITIES),
      imagePrompt: z.string().nullable(),
    }),
  ),
  briefs: z.array(z.object({ headline: z.string(), section: z.enum(SECTIONS) })),
  ads: z.array(z.object({ brand: z.string(), tagline: z.string() })),
  ticker: z.array(z.string()),
});

/** JSON schema for strict structured output: drop keywords providers commonly reject. */
function strictSchema(): unknown {
  const strip = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(strip);
    if (!node || typeof node !== "object") return node;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(node)) {
      if (k === "$schema" || k === "minimum" || k === "maximum") continue;
      out[k] = strip(v);
    }
    return out;
  };
  return strip(z.toJSONSchema(GeneratedSchema, { target: "draft-7", io: "output" }));
}
const SCHEMA = strictSchema();

export const DEFAULT_TEXT_MODEL = process.env.OPENROUTER_TEXT_MODEL || "anthropic/claude-opus-5.5";
// Optional: low | medium | high. Only sent when set, because models without
// reasoning support would otherwise be filtered out by require_parameters.
const REASONING_EFFORT = process.env.OPENROUTER_TEXT_EFFORT;

export class GenerateError extends Error {
  constructor(message: string, readonly status = 502) {
    super(message);
  }
}

interface ChatResponse {
  model?: string;
  choices?: {
    finish_reason?: string;
    message?: { content?: string | null; refusal?: string | null };
  }[];
  error?: { message?: string };
}

export async function generateSheet(req: GenerateRequest): Promise<GeneratedSheet> {
  const headlines = req.headlines.map((h) => h.trim()).filter(Boolean).slice(0, 12);
  if (headlines.length === 0) throw new GenerateError("Give at least one headline.", 400);
  const model = req.model || DEFAULT_TEXT_MODEL;

  let json: ChatResponse;
  try {
    json = await openrouter<ChatResponse>("/chat/completions", {
      model,
      max_tokens: 16000,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userPrompt(headlines, req.tone, req.masthead?.trim() || undefined) },
      ],
      response_format: { type: "json_schema", json_schema: { name: "screamsheet", strict: true, schema: SCHEMA } },
      // Fail rather than route to an endpoint that would ignore the schema.
      provider: { require_parameters: true },
      ...(REASONING_EFFORT ? { reasoning: { effort: REASONING_EFFORT } } : {}),
    });
  } catch (err) {
    if (err instanceof OpenRouterError) throw new GenerateError(err.message, err.status);
    throw err;
  }

  const choice = json.choices?.[0];
  if (choice?.message?.refusal) throw new GenerateError(`${model} declined these headlines: ${choice.message.refusal}`, 422);
  if (choice?.finish_reason === "length") throw new GenerateError(`${model} ran out of output tokens; try fewer headlines.`);
  const content = choice?.message?.content;
  if (!content) throw new GenerateError(`${model} returned an empty reply${choice?.finish_reason ? ` (${choice.finish_reason})` : ""}.`);

  let parsed: unknown;
  try {
    // Some models wrap JSON in a code fence even in structured mode.
    parsed = JSON.parse(content.replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, ""));
  } catch {
    throw new GenerateError(`${model} didn't return valid JSON.`);
  }
  const result = GeneratedSchema.safeParse(parsed);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new GenerateError(`${model} returned output that doesn't match the sheet format (${issue.path.join(".")}: ${issue.message}).`);
  }
  return normalizeGenerated(result.data, headlines.length);
}
