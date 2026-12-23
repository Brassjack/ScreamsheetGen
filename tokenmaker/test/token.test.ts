import { describe, expect, it } from "vitest";
import { DEFAULT_CROP, clampCrop, corners, cropRect, panCrop } from "../src/token.ts";
import { FRAMINGS } from "../src/types.ts";

const W = 800, H = 1000;

describe("crop", () => {
  it("leaves every default crop inside the picture", () => {
    for (const f of FRAMINGS) expect(clampCrop(DEFAULT_CROP[f], W, H)).toEqual(DEFAULT_CROP[f]);
  });
  it("stays inside the picture however far it is dragged", () => {
    for (const [dx, dy] of [[9, 9], [-9, -9]]) {
      const { sx, sy, side } = cropRect(panCrop(DEFAULT_CROP.bust, dx, dy, W, H), W, H);
      expect(sx).toBeGreaterThanOrEqual(-1e-6);
      expect(sy).toBeGreaterThanOrEqual(-1e-6);
      expect(sx + side).toBeLessThanOrEqual(W + 1e-6);
      expect(sy + side).toBeLessThanOrEqual(H + 1e-6);
    }
  });
  it("moves the picture with the pointer, one to one in both directions", () => {
    const c = { x: 0.5, y: 0.5, size: 0.4 };
    const a = cropRect(c, W, H);
    const b = cropRect(panCrop(c, 0.1, 0.1, W, H), W, H);
    expect(a.sx - b.sx).toBeCloseTo(0.1 * a.side);
    expect(a.sy - b.sy).toBeCloseTo(0.1 * a.side);
  });
  it("limits zoom, including on wide pictures", () => {
    expect(clampCrop({ x: 0.5, y: 0.5, size: 0 }, W, H).size).toBe(0.15);
    expect(cropRect({ x: 0.5, y: 0.5, size: 1 }, 1000, 500).side).toBe(500);
  });
});

describe("corners", () => {
  it("fits hexes and squares inside the token", () => {
    expect(corners("hex", 512, 0)).toHaveLength(6);
    expect(corners("square", 512, 10)[0]).toEqual([10, 10]);
    for (const [x, y] of [...corners("hex", 512, 0), ...corners("square", 512, 0)]) {
      expect(Math.min(x, y)).toBeGreaterThanOrEqual(-1e-6);
      expect(Math.max(x, y)).toBeLessThanOrEqual(512 + 1e-6);
    }
  });
});
