import type { Framing } from "./types.ts";

// Token geometry. Pure, so it can be tested without a canvas.

export const TOKEN_PX = 512;
export const SHAPES = ["circle", "hex", "square"] as const;
export type Shape = (typeof SHAPES)[number];
export const MIN_CROP = 0.15;

/** A square crop: its centre as fractions of the picture's width and height, its side as a fraction of the width. */
export interface Crop {
  x: number;
  y: number;
  size: number;
}

/** Starting crops, close on where the prompt puts the face. */
export const DEFAULT_CROP: Record<Framing, Crop> = {
  bust: { x: 0.5, y: 0.33, size: 0.68 },
  half: { x: 0.5, y: 0.25, size: 0.5 },
  full: { x: 0.5, y: 0.16, size: 0.34 },
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Keep the crop square inside the picture. */
export function clampCrop(c: Crop, width: number, height: number): Crop {
  const size = clamp(c.size, MIN_CROP, Math.min(1, height / width));
  const halfX = size / 2;
  const halfY = (size * width) / height / 2;
  return { size, x: clamp(c.x, halfX, 1 - halfX), y: clamp(c.y, halfY, 1 - halfY) };
}

/** Move the crop after dragging the preview by dx, dy (as fractions of the preview's side). */
export function panCrop(c: Crop, dx: number, dy: number, width: number, height: number): Crop {
  return clampCrop({ size: c.size, x: c.x - dx * c.size, y: c.y - (dy * c.size * width) / height }, width, height);
}

/** The crop in picture pixels. */
export function cropRect(crop: Crop, width: number, height: number) {
  const c = clampCrop(crop, width, height);
  const side = c.size * width;
  return { sx: c.x * width - side / 2, sy: c.y * height - side / 2, side };
}

/** Corner points for a straight-sided token, `inset` px in from the edge. Circles have none. */
export function corners(shape: Shape, px: number, inset: number): [number, number][] {
  const c = px / 2;
  if (shape === "square") return [[inset, inset], [px - inset, inset], [px - inset, px - inset], [inset, px - inset]];
  if (shape === "hex") {
    // The corners sit further out than the edges, so scale the inset to keep the ring an even width.
    const r = c - inset / Math.cos(Math.PI / 6);
    return Array.from({ length: 6 }, (_, i) => {
      const a = (Math.PI / 3) * i - Math.PI / 2;
      return [c + r * Math.cos(a), c + r * Math.sin(a)];
    });
  }
  return [];
}
