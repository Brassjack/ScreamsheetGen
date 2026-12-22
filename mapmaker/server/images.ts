import { createHash } from "node:crypto";
import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { cropBox, gridSize } from "../src/sizing.ts";
import type { StoredImage } from "../src/types.ts";

export const IMAGE_DIR = path.resolve("data/images");
const ID_PATTERN = /^[0-9a-f]{20}-(\d+)px\.png$/;

/** Crop to the grid's proportions and scale to whole pixels per square. Never stretches. */
export async function fitToGrid(bytes: Buffer, squaresW: number, squaresH: number) {
  const meta = await sharp(bytes).metadata();
  if (!meta.width || !meta.height) throw new Error("Generated image has no dimensions.");
  const box = cropBox(meta.width, meta.height, squaresW, squaresH);
  const size = gridSize(box.width, box.height, squaresW, squaresH);
  const png = await sharp(bytes)
    .extract(box)
    .resize(size.width, size.height, { fit: "fill", kernel: "lanczos3" })
    .png()
    .toBuffer();
  return { png, ...size };
}

/** Fit a generated image to the grid, save it under a content hash, and describe it. */
export async function storeGenerated(bytes: Buffer, squaresW: number, squaresH: number): Promise<StoredImage> {
  const { png, width, height, pxPerSquare } = await fitToGrid(bytes, squaresW, squaresH);
  const imageId = `${createHash("sha256").update(png).digest("hex").slice(0, 20)}-${pxPerSquare}px.png`;
  await mkdir(IMAGE_DIR, { recursive: true });
  const file = path.join(IMAGE_DIR, imageId);
  try {
    await access(file);
  } catch {
    await writeFile(file, png);
  }
  return { imageId, src: `/api/images/${imageId}`, width, height, pxPerSquare };
}

/** Read a stored image as a data: URL, for sending as an edit reference. Rejects unknown ids. */
export async function storedAsDataUrl(imageId: string): Promise<string> {
  if (!ID_PATTERN.test(imageId)) throw new Error("Unknown image id.");
  const bytes = await readFile(path.join(IMAGE_DIR, imageId));
  return `data:image/png;base64,${bytes.toString("base64")}`;
}

export const isImageId = (id: unknown): id is string => typeof id === "string" && ID_PATTERN.test(id);
