import type { GeneratedSheet, GenerateRequest, ImageRequest, ImageResponse } from "./types";

export interface Health {
  openrouter: boolean;
  textModel: string;
  imageModel: string;
}
export interface ModelList {
  default: string;
  models: { id: string; name: string }[];
}

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const json = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
  return json as T;
}

const post = <T,>(url: string, body: unknown) =>
  call<T>(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

export const api = {
  health: () => call<Health>("/api/health"),
  generate: (req: GenerateRequest) => post<GeneratedSheet>("/api/generate", req),
  image: (req: ImageRequest) => post<ImageResponse>("/api/image", req),
  upload: (file: File) => call<ImageResponse>("/api/upload", { method: "POST", headers: { "Content-Type": file.type }, body: file }),
  imageModels: () => call<ModelList>("/api/image-models"),
  textModels: () => call<ModelList>("/api/text-models"),
};
