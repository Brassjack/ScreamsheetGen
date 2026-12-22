const BASE = "https://openrouter.ai/api/v1";
export const DEFAULT_IMAGE_MODEL = process.env.OPENROUTER_IMAGE_MODEL || "openai/gpt-image-2.6-flare";
export const DEFAULT_IMAGE_QUALITY = process.env.OPENROUTER_IMAGE_QUALITY || "low";
const IMAGE_TIMEOUT_MS = 180_000;

export class OpenRouterError extends Error {
  constructor(message: string, readonly status = 502) {
    super(message);
  }
}

export const hasKey = () => Boolean(process.env.OPENROUTER_API_KEY);

function key(): string {
  const k = process.env.OPENROUTER_API_KEY;
  if (!k) throw new OpenRouterError("OPENROUTER_API_KEY is not set in mapmaker/.env.", 401);
  return k;
}

/** Call the OpenRouter API: POST when a body is given, GET otherwise. */
export async function openrouter<T>(endpoint: string, body?: unknown, timeoutMs = 120_000): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${endpoint}`, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        Authorization: `Bearer ${key()}`,
        "Content-Type": "application/json",
        "X-Title": "CPRED Map Maker",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    const e = err as Error;
    if (e.name === "TimeoutError") throw new OpenRouterError(`OpenRouter took longer than ${timeoutMs / 1000}s and was stopped.`, 504);
    throw new OpenRouterError(`Couldn't reach OpenRouter: ${e.message}`);
  }
  const json = (await res.json().catch(() => null)) as (T & { error?: { message?: string } }) | null;
  if (!res.ok) {
    const status = res.status === 400 || res.status === 401 || res.status === 402 || res.status === 429 ? res.status : 502;
    throw new OpenRouterError(`OpenRouter ${res.status}: ${json?.error?.message ?? res.statusText}`, status);
  }
  if (!json) throw new OpenRouterError("OpenRouter returned a non-JSON reply.");
  return json;
}

export interface ModelInfo {
  id: string;
  name: string;
}

interface Param {
  type?: string;
  values?: string[];
}
interface ImageModelEntry extends ModelInfo {
  supported_parameters?: Record<string, Param>;
}

let imageModelCache: { at: number; models: ImageModelEntry[] } | null = null;
const CACHE_MS = 60 * 60 * 1000;

async function imageModelEntries(): Promise<ImageModelEntry[]> {
  if (imageModelCache && Date.now() - imageModelCache.at < CACHE_MS) return imageModelCache.models;
  const json = await openrouter<{ data: ImageModelEntry[] }>("/images/models");
  imageModelCache = { at: Date.now(), models: json.data };
  return json.data;
}

export interface ImageCapabilities {
  aspectRatios: string[];
  qualities: string[];
  references: boolean;
}

/** What an image model accepts, from OpenRouter's catalog (cached for an hour). */
export async function imageCapabilities(model: string): Promise<ImageCapabilities> {
  const entry = (await imageModelEntries()).find((m) => m.id === model);
  if (!entry) throw new OpenRouterError(`Unknown image model ${model}.`, 400);
  const p = entry.supported_parameters ?? {};
  return {
    aspectRatios: p.aspect_ratio?.values ?? [],
    qualities: p.quality?.values ?? [],
    references: Boolean(p.input_references),
  };
}

export async function listImageModels(): Promise<ModelInfo[]> {
  return (await imageModelEntries()).map(({ id, name }) => ({ id, name })).sort((a, b) => a.id.localeCompare(b.id));
}

/** Text models that support strict structured output. */
export async function listTextModels(): Promise<ModelInfo[]> {
  const json = await openrouter<{
    data: (ModelInfo & { supported_parameters?: string[]; architecture?: { output_modalities?: string[] } })[];
  }>("/models");
  return json.data
    .filter((m) => m.supported_parameters?.includes("structured_outputs"))
    .filter((m) => m.architecture?.output_modalities?.includes("text") ?? true)
    .filter((m) => !m.id.endsWith(":batch"))
    .map(({ id, name }) => ({ id, name }))
    .sort((a, b) => a.id.localeCompare(b.id));
}

export interface ImageCall {
  model: string;
  prompt: string;
  aspectRatio: string | null;
  quality: string | null;
  /** A data: URL of the image to edit. */
  reference?: string;
}

/** Generate (or, with a reference, edit) one image. Returns the raw bytes. */
export async function generateImage(call: ImageCall): Promise<Buffer> {
  const json = await openrouter<{ data?: { b64_json?: string }[] }>(
    "/images",
    {
      model: call.model,
      prompt: call.prompt,
      n: 1,
      response_format: "b64_json",
      output_format: "png",
      ...(call.aspectRatio ? { aspect_ratio: call.aspectRatio } : {}),
      ...(call.quality ? { quality: call.quality } : {}),
      ...(call.reference ? { input_references: [{ type: "image_url", image_url: { url: call.reference } }] } : {}),
    },
    IMAGE_TIMEOUT_MS,
  );
  const b64 = json.data?.[0]?.b64_json;
  if (!b64) throw new OpenRouterError("OpenRouter returned no image data.");
  return Buffer.from(b64, "base64");
}
