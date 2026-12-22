import { describe, expect, it } from "vitest";
import { cropBox, estimatePxPerSquare, gridSize, nearestRatio, parseRatio } from "../src/sizing.ts";
import { sizeError } from "../src/types.ts";

// GPT Image 2.6's list on OpenRouter (2026-12-21).
const GPT = ["1:1", "3:2", "2:3", "4:3", "3:4", "16:9", "9:16", "21:9", "auto", "4:5", "5:4", "2:1", "1:2", "3:1", "1:3"];

describe("parseRatio", () => {
  it("parses ratios and rejects auto or junk", () => {
    expect(parseRatio("4:3")).toBeCloseTo(4 / 3);
    expect(parseRatio("2.35:1")).toBeCloseTo(2.35);
    expect(parseRatio("auto")).toBeNull();
    expect(parseRatio("0:1")).toBeNull();
  });
});

describe("nearestRatio", () => {
  it("matches the presets", () => {
    expect(nearestRatio(15, 10, GPT)).toBe("3:2");
    expect(nearestRatio(20, 15, GPT)).toBe("4:3");
    expect(nearestRatio(30, 20, GPT)).toBe("3:2");
  });
  it("handles long and portrait maps", () => {
    expect(nearestRatio(30, 10, GPT)).toBe("3:1");
    expect(nearestRatio(10, 30, GPT)).toBe("1:3");
    expect(nearestRatio(30, 12, GPT)).toBe("21:9");
    expect(nearestRatio(10, 10, GPT)).toBe("1:1");
  });
  it("returns null when no ratios are listed", () => {
    expect(nearestRatio(20, 15, [])).toBeNull();
    expect(nearestRatio(20, 15, ["auto"])).toBeNull();
  });
});

describe("cropBox", () => {
  it("keeps the whole image when proportions already match", () => {
    expect(cropBox(1536, 1152, 20, 15)).toEqual({ left: 0, top: 0, width: 1536, height: 1152 });
  });
  it("trims the sides of a wider image, centred", () => {
    const b = cropBox(1536, 1024, 4, 3); // 3:2 source, 4:3 target
    expect(b.height).toBe(1024);
    expect(b.width).toBe(1365);
    expect(b.left).toBe(Math.floor((1536 - 1365) / 2));
  });
  it("trims top and bottom of a taller image", () => {
    const b = cropBox(1536, 1152, 30, 20); // 4:3 source, 3:2 target
    expect(b).toEqual({ left: 0, top: 64, width: 1536, height: 1024 });
  });
  it("never exceeds the source", () => {
    for (const [w, h] of [[30, 8], [8, 30], [17, 13], [60, 59]]) {
      const b = cropBox(1536, 1152, w, h);
      expect(b.left + b.width).toBeLessThanOrEqual(1536);
      expect(b.top + b.height).toBeLessThanOrEqual(1152);
    }
  });
});

describe("gridSize", () => {
  it("uses whole pixels per square and exact dimensions", () => {
    expect(gridSize(1536, 1152, 20, 15)).toEqual({ pxPerSquare: 76, width: 1520, height: 1140 });
    expect(gridSize(1536, 1024, 30, 20)).toEqual({ pxPerSquare: 51, width: 1530, height: 1020 });
  });
  it("fits within the crop for odd sizes", () => {
    const box = cropBox(1536, 1152, 17, 13);
    const g = gridSize(box.width, box.height, 17, 13);
    expect(g.width).toBe(17 * g.pxPerSquare);
    expect(g.height).toBe(13 * g.pxPerSquare);
    expect(g.width).toBeLessThanOrEqual(box.width);
    expect(g.height).toBeLessThanOrEqual(box.height);
  });
});

describe("estimatePxPerSquare", () => {
  it("estimates from the long side", () => {
    expect(estimatePxPerSquare(20, 15)).toBe(76);
    expect(estimatePxPerSquare(15, 30)).toBe(51);
  });
});

describe("sizeError", () => {
  it("accepts presets and rejects bad sizes", () => {
    expect(sizeError(20, 15)).toBeNull();
    expect(sizeError(30, 10)).toBeNull();
    expect(sizeError(31, 10)).toMatch(/longer/);
    expect(sizeError(3, 10)).toMatch(/4–60/);
    expect(sizeError(61, 30)).toMatch(/4–60/);
    expect(sizeError(10.5, 10)).toMatch(/whole/);
  });
});
