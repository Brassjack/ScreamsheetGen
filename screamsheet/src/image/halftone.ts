import type { TemplateId } from "../types";

export type ImageMode = "neon" | "redtone";

export const MODE_FOR: Record<TemplateId, ImageMode> = {
  hud: "neon",
  redline: "redtone",
};

type RGB = [number, number, number];

/** Gradient maps: luminance 0..1 → colour. */
const GRADIENT: Record<ImageMode, [number, RGB][]> = {
  neon: [
    [0, [7, 8, 12]],
    [0.35, [58, 12, 163]],
    [0.62, [255, 42, 109]],
    [1, [5, 217, 232]],
  ],
  redtone: [
    [0, [13, 13, 13]],
    [0.5, [228, 0, 43]],
    [1, [244, 241, 234]],
  ],
};

const CONTRAST: Record<ImageMode, number> = { neon: 1.3, redtone: 1.6 };

function mapGradient(stops: [number, RGB][], v: number): RGB {
  for (let i = 1; i < stops.length; i++) {
    const [p1, c1] = stops[i];
    const [p0, c0] = stops[i - 1];
    if (v <= p1) {
      const t = (v - p0) / (p1 - p0 || 1);
      return [c0[0] + (c1[0] - c0[0]) * t, c0[1] + (c1[1] - c0[1]) * t, c0[2] + (c1[2] - c0[2]) * t];
    }
  }
  return stops[stops.length - 1][1];
}

/**
 * Draw `img` onto `canvas` as a tritone gradient map (plus scanlines for the HUD).
 * Width in CSS px drives the canvas resolution.
 */
export function renderTreated(img: HTMLImageElement, canvas: HTMLCanvasElement, mode: ImageMode, width = 900) {
  const ratio = img.naturalHeight / img.naturalWidth || 0.75;
  const w = Math.round(width);
  const h = Math.round(width * ratio);
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, w, h);

  const src = ctx.getImageData(0, 0, w, h);
  const d = src.data;
  const stops = GRADIENT[mode];
  const amount = CONTRAST[mode];
  for (let y = 0; y < h; y++) {
    const scan = mode === "neon" && y % 3 === 0 ? 0.72 : 1;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const luma = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      const v = Math.max(0, Math.min(255, (luma - 128) * amount + 128)) / 255;
      const [r, g, b] = mapGradient(stops, v);
      d[i] = r * scan;
      d[i + 1] = g * scan;
      d[i + 2] = b * scan;
    }
  }
  ctx.putImageData(src, 0, 0);
}
