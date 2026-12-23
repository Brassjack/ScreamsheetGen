import type { CharacterSpec, StoredImage, Take } from "./types";

export interface Health {
  openrouter: boolean;
  textModel: string;
}
export interface Painted {
  image: StoredImage;
  cost: number;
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
  surprise: (spec: CharacterSpec) => post<{ spec: CharacterSpec }>("/api/surprise", { spec }),
  takes: (spec: CharacterSpec, count: number) => post<{ takes: Take[] }>("/api/takes", { spec, count }),
  image: (spec: CharacterSpec, twist: string) => post<Painted>("/api/image", { spec, twist }),
  edit: (spec: CharacterSpec, imageId: string, instruction: string) => post<Painted>("/api/edit", { spec, imageId, instruction }),
};

/** Download a blob under a chosen filename. */
export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadImage(src: string, filename: string): Promise<void> {
  const res = await fetch(src);
  if (!res.ok) throw new Error("the picture is no longer on disk");
  saveBlob(await res.blob(), filename);
}
