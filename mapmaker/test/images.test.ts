import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { fitToGrid } from "../server/images.ts";

const png = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: "#204060" } }).png().toBuffer();

describe("fitToGrid", () => {
  it("gives exact grid dimensions for a matching 4:3 image", async () => {
    const out = await fitToGrid(await png(1536, 1152), 20, 15);
    expect(out).toMatchObject({ pxPerSquare: 76, width: 1520, height: 1140 });
    const meta = await sharp(out.png).metadata();
    expect([meta.width, meta.height]).toEqual([1520, 1140]);
  });
  it("crops rather than stretches when proportions differ", async () => {
    const out = await fitToGrid(await png(1536, 1024), 20, 15); // 3:2 → 4:3
    const meta = await sharp(out.png).metadata();
    expect(meta.width! / meta.height!).toBeCloseTo(20 / 15, 5);
    expect(meta.width).toBe(20 * out.pxPerSquare);
  });
  it("handles a long thin map", async () => {
    const out = await fitToGrid(await png(1536, 512), 30, 10);
    const meta = await sharp(out.png).metadata();
    expect([meta.width, meta.height]).toEqual([30 * out.pxPerSquare, 10 * out.pxPerSquare]);
  });
});
