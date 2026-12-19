import { createHash } from "node:crypto";
import { mkdir, writeFile, access } from "node:fs/promises";
import path from "node:path";
import type { ImageRequest } from "../src/types.ts";
import { imagePrompt } from "./prompts.ts";

export const IMAGE_DIR = path.resolve("data/images");
const BASE = "https://openrouter.ai/api/v1";
export const DEFAULT_IMAGE_MODEL = process.env.OPENROUTER_IMAGE_MODEL || "openai/gpt-image-2";

export class OpenRouterError extends Error {
  constructor(message: string, readonly status = 502) {
    super(message);
  }
}

export const hasKey = () => Boolean(process.env.OPENROUTER_API_KEY);

function key(): string {
  const k = process.env.OPENROUTER_API_KEY;
  if (!k) throw new OpenRouterError("OPENROUTER_API_KEY is not set in .env.", 401);
  return k;
}

/** Call the OpenRouter API: POST when a body is given, GET otherwise. */
export async function openrouter<T>(endpoint: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${endpoint}`, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        Authorization: `Bearer ${key()}`,
        "Content-Type": "application/json",
        "X-Title": "CPRED Screamsheet",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (err) {
    throw new OpenRouterError(`Couldn't reach OpenRouter: ${(err as Error).message}`);
  }
  const json = (await res.json().catch(() => null)) as (T & { error?: { message?: string } }) | null;
  if (!res.ok) {
    const status = res.status === 401 || res.status === 402 || res.status === 429 ? res.status : 502;
    throw new OpenRouterError(`OpenRouter ${res.status}: ${json?.error?.message ?? res.statusText}`, status);
  }
  if (!json) throw new OpenRouterError("OpenRouter returned a non-JSON reply.");
  return json;
}

const EXT: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

/** Save image bytes under a content hash and return the served path. */
export async function saveImage(bytes: Buffer, mediaType: string): Promise<string> {
  const ext = EXT[mediaType];
  if (!ext) throw new OpenRouterError(`Unsupported image type ${mediaType}.`, 415);
  const name = `${createHash("sha256").update(bytes).digest("hex").slice(0, 20)}.${ext}`;
  await mkdir(IMAGE_DIR, { recursive: true });
  const file = path.join(IMAGE_DIR, name);
  try {
    await access(file);
  } catch {
    await writeFile(file, bytes);
  }
  return `/api/images/${name}`;
}

export async function generateImage(req: ImageRequest): Promise<string> {
  const prompt = req.prompt?.trim();
  if (!prompt) throw new OpenRouterError("Image prompt is empty.", 400);
  const json = await openrouter<{ data?: { b64_json?: string; media_type?: string }[] }>("/images", {
    model: req.model || DEFAULT_IMAGE_MODEL,
    prompt: imagePrompt(prompt, req.style),
    aspect_ratio: "4:3",
    n: 1,
    response_format: "b64_json",
    output_format: "png",
  });
  const img = json.data?.[0];
  if (!img?.b64_json) throw new OpenRouterError("OpenRouter returned no image data.");
  return saveImage(Buffer.from(img.b64_json, "base64"), img.media_type ?? "image/png");
}

export interface ModelInfo {
  id: string;
  name: string;
}

const byId = (a: ModelInfo, b: ModelInfo) => a.id.localeCompare(b.id);

export async function listImageModels(): Promise<ModelInfo[]> {
  const json = await openrouter<{ data: ModelInfo[] }>("/images/models");
  return json.data.map(({ id, name }) => ({ id, name })).sort(byId);
}

/** Text models that support strict structured output (required for sheet generation). */
export async function listTextModels(): Promise<ModelInfo[]> {
  const json = await openrouter<{
    data: (ModelInfo & { supported_parameters?: string[]; architecture?: { output_modalities?: string[] } })[];
  }>("/models");
  return json.data
    .filter((m) => m.supported_parameters?.includes("structured_outputs"))
    .filter((m) => m.architecture?.output_modalities?.includes("text") ?? true)
    .filter((m) => !m.id.endsWith(":batch"))
    .map(({ id, name }) => ({ id, name }))
    .sort(byId);
}
