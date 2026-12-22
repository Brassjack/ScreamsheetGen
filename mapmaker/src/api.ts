import type { MapSpec, Question, StoredImage, Variation } from "./types";

export interface Health {
  openrouter: boolean;
  textModel: string;
  imageModel: string;
  imageQuality: string;
}
export interface ModelList {
  default: string;
  models: { id: string; name: string }[];
}
export interface Models {
  textModel?: string;
  imageModel?: string;
  quality?: string;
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
  questions: (spec: Omit<MapSpec, "answers">, m: Models) => post<{ questions: Question[] }>("/api/questions", { spec, ...m }),
  variations: (spec: MapSpec, m: Models) => post<{ variations: Variation[] }>("/api/variations", { spec, ...m }),
  image: (spec: MapSpec, twist: string, m: Models) => post<{ image: StoredImage }>("/api/image", { spec, twist, ...m }),
  edit: (spec: MapSpec, imageId: string, instruction: string, m: Models) =>
    post<{ image: StoredImage }>("/api/edit", { spec, imageId, instruction, ...m }),
  textModels: () => call<ModelList>("/api/text-models"),
  imageModels: () => call<ModelList>("/api/image-models"),
  qualities: (model: string) => call<{ default: string; qualities: string[] }>(`/api/image-qualities?model=${encodeURIComponent(model)}`),
};

/** Download a stored image under a chosen filename. */
export async function downloadImage(src: string, filename: string): Promise<void> {
  const blob = await (await fetch(src)).blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
