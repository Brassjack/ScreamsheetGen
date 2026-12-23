const BASE = "https://openrouter.ai/api/v1";
const IMAGE_TIMEOUT_MS = 180_000;

export class OpenRouterError extends Error {
  constructor(message: string, readonly status = 502) {
    super(message);
  }
}

export const hasKey = () => Boolean(process.env.OPENROUTER_API_KEY);

function key(): string {
  const k = process.env.OPENROUTER_API_KEY;
  if (!k) throw new OpenRouterError("OPENROUTER_API_KEY is not set in tokenmaker/.env.", 401);
  return k;
}

/** POST to the OpenRouter API. */
export async function openrouter<T>(endpoint: string, body: unknown, timeoutMs = 120_000): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${endpoint}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key()}`, "Content-Type": "application/json", "X-Title": "CPRED Token Maker" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    if (err instanceof OpenRouterError) throw err;
    const e = err as Error;
    if (e.name === "TimeoutError") throw new OpenRouterError(`OpenRouter took longer than ${timeoutMs / 1000}s and was stopped.`, 504);
    throw new OpenRouterError(`Couldn't reach OpenRouter: ${e.message}`);
  }
  const json = (await res.json().catch(() => null)) as (T & { error?: { message?: string } }) | null;
  if (!res.ok) {
    const status = [400, 401, 402, 429].includes(res.status) ? res.status : 502;
    throw new OpenRouterError(`OpenRouter ${res.status}: ${json?.error?.message ?? res.statusText}`, status);
  }
  if (!json) throw new OpenRouterError("OpenRouter returned a non-JSON reply.");
  return json;
}

export interface ImageCall {
  model: string;
  prompt: string;
  aspectRatio: string;
  quality: string;
  /** data: URLs: style references, or the picture to edit. */
  references: string[];
}

/** Generate or edit one image. Returns the raw bytes and what it cost in dollars, if reported. */
export async function generateImage(call: ImageCall): Promise<{ bytes: Buffer; cost: number }> {
  const json = await openrouter<{ data?: { b64_json?: string }[]; usage?: { cost?: number } }>(
    "/images",
    {
      model: call.model,
      prompt: call.prompt,
      n: 1,
      response_format: "b64_json",
      output_format: "png",
      aspect_ratio: call.aspectRatio,
      quality: call.quality,
      ...(call.references.length
        ? { input_references: call.references.map((url) => ({ type: "image_url", image_url: { url } })) }
        : {}),
    },
    IMAGE_TIMEOUT_MS,
  );
  const b64 = json.data?.[0]?.b64_json;
  if (!b64) throw new OpenRouterError("OpenRouter returned no image data.");
  return { bytes: Buffer.from(b64, "base64"), cost: json.usage?.cost ?? 0 };
}
