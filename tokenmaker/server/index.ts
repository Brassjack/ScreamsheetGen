import "./env.ts";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono, type Context } from "hono";
import sharp from "sharp";
import { STYLE } from "../src/style.ts";
import { COUNTS, type Take } from "../src/types.ts";
import { IMAGE_DIR, isImageId, storeGenerated, storedAsDataUrl, styleReferences } from "./images.ts";
import { findGear, gearReferences, specGear } from "./gear.ts";
import { DEFAULT_TEXT_MODEL, generateTakes, surprise } from "./llm.ts";
import { OpenRouterError, generateImage, hasKey } from "./openrouter.ts";
import { ASPECT_RATIO, editPrompt, picturePrompt } from "./prompt.ts";
import { BadRequest, readSpec, str } from "./spec.ts";

const app = new Hono();

const REFUSAL_HINT = " (Image models' content filters sometimes refuse violent or gory pictures; try softer wording.)";

function errorInfo(err: unknown): { message: string; status: number } {
  if (err instanceof BadRequest) return { message: err.message, status: 400 };
  if (err instanceof OpenRouterError) {
    const filtered = /safety|moderation|content policy|refus/i.test(err.message);
    return { message: err.message + (filtered ? REFUSAL_HINT : ""), status: err.status };
  }
  console.error(err);
  return { message: err instanceof Error ? err.message : "Unexpected server error", status: 500 };
}

type Body = Record<string, unknown> | null;

/** A JSON POST route with shared error handling. */
function route(path: string, handler: (body: Body) => Promise<object>) {
  app.post(path, async (c: Context) => {
    try {
      return c.json(await handler((await c.req.json().catch(() => null)) as Body));
    } catch (err) {
      const { message, status } = errorInfo(err);
      return c.json({ error: message }, status as 400);
    }
  });
}

app.get("/api/health", (c) => c.json({ openrouter: hasKey(), textModel: DEFAULT_TEXT_MODEL }));

/** Invent whatever the GM left blank. */
route("/api/surprise", async (body) => {
  const spec = await surprise(readSpec(body?.spec, false));
  if (!spec) throw new OpenRouterError(`${DEFAULT_TEXT_MODEL} didn't return a usable character. Try again.`);
  return { spec };
});

/** The takes for one batch; falls back to the plain prompt if the text model fails. */
route("/api/takes", async (body) => {
  const spec = readSpec(body?.spec);
  const count = Number(body?.count);
  if (!COUNTS.includes(count as never)) throw new BadRequest(`Make ${COUNTS.join(", ")} pictures at a time.`);
  const takes: Take[] =
    (await generateTakes(spec, count)) ?? Array.from({ length: count }, (_, i) => ({ caption: `Take ${i + 1}`, twist: "" }));
  return { takes };
});

/** One new picture in the house style. */
route("/api/image", async (body) => {
  const spec = readSpec(body?.spec);
  const { bytes, cost } = await generateImage({
    model: STYLE.imageModel,
    quality: STYLE.quality,
    aspectRatio: ASPECT_RATIO[spec.framing],
    prompt: picturePrompt(spec, (str(body?.twist) ?? "").slice(0, 1000)),
    references: [...(await styleReferences()), ...(await gearReferences(specGear(spec)))],
  });
  return { image: await storeGenerated(bytes), cost };
});

/** Change one thing about an existing picture. */
route("/api/edit", async (body) => {
  const spec = readSpec(body?.spec);
  const instruction = str(body?.instruction);
  if (!instruction) throw new BadRequest("Describe the change.");
  if (!isImageId(body?.imageId)) throw new BadRequest("Unknown image.");
  const picture = await storedAsDataUrl(body.imageId).catch(() => {
    throw new BadRequest("That picture is no longer on disk.");
  });
  const { bytes, cost } = await generateImage({
    model: STYLE.imageModel,
    quality: STYLE.quality,
    aspectRatio: ASPECT_RATIO[spec.framing],
    prompt: editPrompt(instruction.slice(0, 1000)),
    // No style references: the picture already carries the style, and extra faces could leak in.
    references: [picture, ...(await gearReferences(findGear(instruction)))],
  });
  return { image: await storeGenerated(bytes), cost };
});

app.use("/api/images/*", serveStatic({ root: "data/images", rewriteRequestPath: (p) => p.replace(/^\/api\/images/, "") }));
app.use("/api/style/*", serveStatic({ root: "style/refs", rewriteRequestPath: (p) => p.replace(/^\/api\/style/, "") }));

if (process.env.NODE_ENV === "production") {
  app.use("/*", serveStatic({ root: "dist" }));
  app.get("*", serveStatic({ path: "dist/index.html" }));
}

// Keep sharp from holding many decoded images in memory at once.
sharp.cache(false);

const port = Number(process.env.PORT) || 8789;
// Localhost only by default: these endpoints spend your API credits.
const hostname = process.env.HOST || "127.0.0.1";
serve({ fetch: app.fetch, port, hostname }, () => console.log(`tokenmaker api on http://${hostname}:${port} (images in ${IMAGE_DIR})`));
