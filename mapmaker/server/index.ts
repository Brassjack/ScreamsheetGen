import "./env.ts";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono, type Context } from "hono";
import sharp from "sharp";
import { nearestRatio } from "../src/sizing.ts";
import { NUM_VARIATIONS, OPENNESS, sizeError, type MapSpec, type StoredImage, type Variation } from "../src/types.ts";
import { IMAGE_DIR, isImageId, storeGenerated, storedAsDataUrl } from "./images.ts";
import { DEFAULT_TEXT_MODEL, generateQuestions, generateVariations } from "./llm.ts";
import {
  DEFAULT_IMAGE_MODEL,
  DEFAULT_IMAGE_QUALITY,
  OpenRouterError,
  generateImage,
  hasKey,
  imageCapabilities,
  listImageModels,
  listTextModels,
} from "./openrouter.ts";
import { editPrompt, variationPrompt } from "./prompt.ts";

const app = new Hono();

class BadRequest extends Error {}

const REFUSAL_HINT = " (Image models' content filters sometimes refuse violent or gory scenes; try softer wording.)";

function errorInfo(err: unknown): { message: string; status: number } {
  if (err instanceof BadRequest) return { message: err.message, status: 400 };
  if (err instanceof OpenRouterError) {
    const filtered = /safety|moderation|content policy|refus/i.test(err.message);
    return { message: err.message + (filtered ? REFUSAL_HINT : ""), status: err.status };
  }
  console.error(err);
  return { message: err instanceof Error ? err.message : "Unexpected server error", status: 500 };
}

const fail = (c: Context, err: unknown) => {
  const { message, status } = errorInfo(err);
  return c.json({ error: message }, status as 400);
};

/** Validate and clean a MapSpec from a request body. */
function readSpec(raw: unknown, needAnswers = true): MapSpec {
  const s = (raw ?? {}) as Partial<MapSpec>;
  const description = typeof s.description === "string" ? s.description.trim().slice(0, 4000) : "";
  if (!description) throw new BadRequest("Describe the map first.");
  const squaresW = Number(s.squaresW);
  const squaresH = Number(s.squaresH);
  const err = sizeError(squaresW, squaresH);
  if (err) throw new BadRequest(err);
  if (!OPENNESS.includes(s.openness as never)) throw new BadRequest("Pick an openness level.");
  const answers = needAnswers && Array.isArray(s.answers)
    ? s.answers
        .filter((a) => a && typeof a.question === "string" && typeof a.answer === "string" && a.answer.trim())
        .slice(0, 10)
        .map((a) => ({ question: a.question.slice(0, 300), answer: a.answer.slice(0, 500) }))
    : [];
  return { description, squaresW, squaresH, openness: s.openness!, answers };
}

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);

/** Aspect ratio and quality to send for this model and map. */
async function imageParams(model: string, spec: MapSpec, quality?: string) {
  const caps = await imageCapabilities(model);
  const q = quality ?? DEFAULT_IMAGE_QUALITY;
  return {
    aspectRatio: nearestRatio(spec.squaresW, spec.squaresH, caps.aspectRatios),
    quality: caps.qualities.includes(q) ? q : null,
    references: caps.references,
  };
}

app.get("/api/health", (c) =>
  c.json({ openrouter: hasKey(), textModel: DEFAULT_TEXT_MODEL, imageModel: DEFAULT_IMAGE_MODEL, imageQuality: DEFAULT_IMAGE_QUALITY }),
);

app.post("/api/questions", async (c) => {
  try {
    const body = (await c.req.json().catch(() => null)) as { spec?: unknown; textModel?: unknown } | null;
    const spec = readSpec(body?.spec, false);
    return c.json({ questions: await generateQuestions(spec, str(body?.textModel)) });
  } catch (err) {
    return fail(c, err);
  }
});

/** The prompt variations for one batch; falls back to plain takes if the text model fails. */
app.post("/api/variations", async (c) => {
  try {
    const body = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
    const spec = readSpec(body?.spec);
    const variations: Variation[] =
      (await generateVariations(spec, str(body?.textModel))) ??
      Array.from({ length: NUM_VARIATIONS }, (_, i) => ({ caption: `Take ${i + 1}`, twist: "" }));
    return c.json({ variations });
  } catch (err) {
    return fail(c, err);
  }
});

/** One map from the base prompt plus a variation's twist. */
app.post("/api/image", async (c) => {
  try {
    const body = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
    const spec = readSpec(body?.spec);
    const model = str(body?.imageModel) ?? DEFAULT_IMAGE_MODEL;
    const params = await imageParams(model, spec, str(body?.quality));
    const bytes = await generateImage({ model, prompt: variationPrompt(spec, str(body?.twist) ?? ""), ...params });
    return c.json({ image: await storeGenerated(bytes, spec.squaresW, spec.squaresH) });
  } catch (err) {
    return fail(c, err);
  }
});

app.post("/api/edit", async (c) => {
  try {
    const body = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
    const spec = readSpec(body?.spec);
    const instruction = str(body?.instruction);
    if (!instruction) throw new BadRequest("Describe the change.");
    if (!isImageId(body?.imageId)) throw new BadRequest("Unknown image.");
    const model = str(body?.imageModel) ?? DEFAULT_IMAGE_MODEL;
    const params = await imageParams(model, spec, str(body?.quality));
    if (!params.references) throw new BadRequest(`${model} can't edit images. Pick another image model for edits.`);
    const reference = await storedAsDataUrl(body.imageId).catch(() => {
      throw new BadRequest("That image is no longer on disk.");
    });
    const bytes = await generateImage({ model, prompt: editPrompt(spec, instruction.slice(0, 1000)), ...params, reference });
    const image: StoredImage = await storeGenerated(bytes, spec.squaresW, spec.squaresH);
    return c.json({ image });
  } catch (err) {
    return fail(c, err);
  }
});

app.get("/api/image-models", async (c) => {
  try {
    return c.json({ default: DEFAULT_IMAGE_MODEL, models: await listImageModels() });
  } catch (err) {
    return c.json({ error: errorInfo(err).message, default: DEFAULT_IMAGE_MODEL, models: [] }, 502);
  }
});

app.get("/api/image-qualities", async (c) => {
  try {
    const model = c.req.query("model") || DEFAULT_IMAGE_MODEL;
    return c.json({ default: DEFAULT_IMAGE_QUALITY, qualities: (await imageCapabilities(model)).qualities });
  } catch (err) {
    return c.json({ error: errorInfo(err).message, default: DEFAULT_IMAGE_QUALITY, qualities: [] }, 502);
  }
});

app.get("/api/text-models", async (c) => {
  try {
    return c.json({ default: DEFAULT_TEXT_MODEL, models: await listTextModels() });
  } catch (err) {
    return c.json({ error: errorInfo(err).message, default: DEFAULT_TEXT_MODEL, models: [] }, 502);
  }
});

app.use(
  "/api/images/*",
  serveStatic({ root: "data/images", rewriteRequestPath: (p) => p.replace(/^\/api\/images/, "") }),
);

if (process.env.NODE_ENV === "production") {
  app.use("/*", serveStatic({ root: "dist" }));
  app.get("*", serveStatic({ path: "dist/index.html" }));
}

// Keep sharp from holding many decoded images in memory at once.
sharp.cache(false);

const port = Number(process.env.PORT) || 8788;
// Localhost only by default: these endpoints spend your API credits.
const hostname = process.env.HOST || "127.0.0.1";
serve({ fetch: app.fetch, port, hostname }, () => console.log(`mapmaker api on http://${hostname}:${port} (images in ${IMAGE_DIR})`));
