// Pure sizing helpers, shared by the browser (estimates) and the server (real crops).

/** "4:3" → 1.333…; null for "auto" or anything malformed. */
export function parseRatio(r: string): number | null {
  const m = /^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/.exec(r.trim());
  if (!m) return null;
  const w = Number(m[1]);
  const h = Number(m[2]);
  return w > 0 && h > 0 ? w / h : null;
}

/**
 * The supported aspect ratio closest to squaresW:squaresH, compared on a log scale
 * so 2:1 and 1:2 are equally far from 1:1. Null if the model lists none.
 */
export function nearestRatio(squaresW: number, squaresH: number, supported: readonly string[]): string | null {
  const target = Math.log(squaresW / squaresH);
  let best: string | null = null;
  let bestDist = Infinity;
  for (const r of supported) {
    const v = parseRatio(r);
    if (v === null) continue;
    const dist = Math.abs(Math.log(v) - target);
    if (dist < bestDist) {
      best = r;
      bestDist = dist;
    }
  }
  return best;
}

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Largest centred box in a srcW×srcH image with exactly the proportions squaresW:squaresH. */
export function cropBox(srcW: number, srcH: number, squaresW: number, squaresH: number): Box {
  // Compare in integers to avoid float drift: srcW/srcH vs squaresW/squaresH.
  let width: number;
  let height: number;
  if (srcW * squaresH > srcH * squaresW) {
    // Source is wider than the target: keep full height, trim the sides.
    height = srcH;
    width = Math.round((srcH * squaresW) / squaresH);
  } else {
    width = srcW;
    height = Math.round((srcW * squaresH) / squaresW);
  }
  width = Math.min(width, srcW);
  height = Math.min(height, srcH);
  return { left: Math.floor((srcW - width) / 2), top: Math.floor((srcH - height) / 2), width, height };
}

export interface GridSize {
  pxPerSquare: number;
  width: number;
  height: number;
}

/** Whole pixels per square that fit in a crop, and the exact output size. */
export function gridSize(cropW: number, cropH: number, squaresW: number, squaresH: number): GridSize {
  const pxPerSquare = Math.max(1, Math.floor(Math.min(cropW / squaresW, cropH / squaresH)));
  return { pxPerSquare, width: squaresW * pxPerSquare, height: squaresH * pxPerSquare };
}

/** Typical long edge of a GPT Image 2.6 render through OpenRouter (measured 2026-12-21). */
export const TYPICAL_LONG_EDGE = 1536;

/** Rough pixels per square for the form, before anything has been generated. */
export function estimatePxPerSquare(squaresW: number, squaresH: number, longEdge = TYPICAL_LONG_EDGE): number {
  return Math.floor(longEdge / Math.max(squaresW, squaresH));
}
