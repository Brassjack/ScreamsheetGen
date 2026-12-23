import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { STYLE } from "../src/style.ts";
import type { StoredImage } from "../src/types.ts";

export const IMAGE_DIR = path.resolve("data/images");
export const REFS_DIR = path.resolve("style/refs");
const ID_PATTERN = /^[0-9a-f]{20}-s\d+\.png$/;

/** Save a generated picture under a content hash plus the style version that made it. */
export async function storeGenerated(bytes: Buffer): Promise<StoredImage> {
  const { data: png, info } = await sharp(bytes).png().toBuffer({ resolveWithObject: true });
  const imageId = `${createHash("sha256").update(png).digest("hex").slice(0, 20)}-s${STYLE.version}.png`;
  await mkdir(IMAGE_DIR, { recursive: true });
  await writeFile(path.join(IMAGE_DIR, imageId), png);
  return { imageId, src: `/api/images/${imageId}`, width: info.width, height: info.height, styleVersion: STYLE.version };
}

export const isImageId = (id: unknown): id is string => typeof id === "string" && ID_PATTERN.test(id);

/** Read a stored picture as a data: URL, for sending as an edit reference. Rejects unknown ids. */
export async function storedAsDataUrl(imageId: string): Promise<string> {
  if (!isImageId(imageId)) throw new Error("Unknown image id.");
  const bytes = await readFile(path.join(IMAGE_DIR, imageId));
  return `data:image/png;base64,${bytes.toString("base64")}`;
}

let refs: Promise<string[]> | null = null;

/** The house style's reference images as data: URLs. Empty when the style doesn't send them. */
export function styleReferences(): Promise<string[]> {
  if (!STYLE.sendReferences) return Promise.resolve([]);
  refs ??= Promise.all(
    STYLE.references.map(async (f) => `data:image/webp;base64,${(await readFile(path.join(REFS_DIR, f))).toString("base64")}`),
  );
  return refs;
}
