import "./env.ts";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { TEMPLATES, TONES, type GenerateRequest, type ImageRequest } from "../src/types.ts";
import { DEFAULT_IMAGE_MODEL, OpenRouterError, generateImage, hasKey, listImageModels, listTextModels, saveImage } from "./openrouter.ts";
import { DEFAULT_TEXT_MODEL, GenerateError, generateSheet } from "./text.ts";

const app = new Hono();

const fail = (err: unknown) => {
  if (err instanceof GenerateError || err instanceof OpenRouterError) return { message: err.message, status: err.status };
  console.error(err);
  return { message: err instanceof Error ? err.message : "Unexpected server error", status: 500 };
};

app.get("/api/health", (c) =>
  c.json({
    openrouter: hasKey(),
    textModel: DEFAULT_TEXT_MODEL,
    imageModel: DEFAULT_IMAGE_MODEL,
  }),
);

app.post("/api/generate", async (c) => {
  const body = (await c.req.json().catch(() => null)) as Partial<GenerateRequest> | null;
  if (!body || !Array.isArray(body.headlines)) return c.json({ error: "headlines[] required" }, 400);
  const tone = TONES.includes(body.tone as never) ? body.tone! : "neutral";
  try {
    return c.json(await generateSheet({ headlines: body.headlines.map(String), tone, masthead: body.masthead, model: body.model }));
  } catch (err) {
    const { message, status } = fail(err);
    return c.json({ error: message }, status as 400);
  }
});

app.post("/api/image", async (c) => {
  const body = (await c.req.json().catch(() => null)) as Partial<ImageRequest> | null;
  if (!body?.prompt) return c.json({ error: "prompt required" }, 400);
  const style = TEMPLATES.includes(body.style as never) ? body.style! : "hud";
  try {
    return c.json({ src: await generateImage({ prompt: String(body.prompt), style, model: body.model }) });
  } catch (err) {
    const { message, status } = fail(err);
    return c.json({ error: message }, status as 400);
  }
});

// Uploads: raw image bytes in the body, Content-Type set to the image type.
app.post("/api/upload", bodyLimit({ maxSize: 15 * 1024 * 1024 }), async (c) => {
  try {
    const bytes = Buffer.from(await c.req.arrayBuffer());
    return c.json({ src: await saveImage(bytes, c.req.header("content-type") ?? "") });
  } catch (err) {
    const { message, status } = fail(err);
    return c.json({ error: message }, status as 400);
  }
});

app.get("/api/image-models", async (c) => {
  try {
    return c.json({ default: DEFAULT_IMAGE_MODEL, models: await listImageModels() });
  } catch (err) {
    const { message, status } = fail(err);
    return c.json({ error: message, default: DEFAULT_IMAGE_MODEL, models: [] }, status as 400);
  }
});

app.get("/api/text-models", async (c) => {
  try {
    return c.json({ default: DEFAULT_TEXT_MODEL, models: await listTextModels() });
  } catch (err) {
    const { message, status } = fail(err);
    return c.json({ error: message, default: DEFAULT_TEXT_MODEL, models: [] }, status as 400);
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

const port = Number(process.env.PORT) || 8787;
// Localhost only by default: these endpoints spend your API credits.
const hostname = process.env.HOST || "127.0.0.1";
serve({ fetch: app.fetch, port, hostname }, () => console.log(`screamsheet api on http://${hostname}:${port}`));
