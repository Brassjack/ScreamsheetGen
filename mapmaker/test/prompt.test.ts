import { describe, expect, it } from "vitest";
import { OPENNESS_PROMPT, basePrompt, editPrompt, variationPrompt } from "../server/prompt.ts";
import { OPENNESS, type MapSpec } from "../src/types.ts";

const spec: MapSpec = {
  description: "  A noodle bar under an overpass.  ",
  squaresW: 20,
  squaresH: 15,
  openness: "mixed",
  answers: [
    { question: "How does the kitchen connect?", answer: "Serving hatch" },
    { question: "Skipped?", answer: "   " },
  ],
};

describe("basePrompt", () => {
  it("includes each openness level's wording", () => {
    for (const o of OPENNESS) expect(basePrompt({ ...spec, openness: o })).toContain(OPENNESS_PROMPT[o]);
  });
  it("states the grid footprint in squares and metres", () => {
    const p = basePrompt(spec);
    expect(p).toContain("20 × 15 squares");
    expect(p).toContain("40 m × 30 m");
  });
  it("always forbids a drawn grid and text, and asks for top-down", () => {
    const p = basePrompt(spec);
    expect(p).toMatch(/Do not draw grid lines/);
    expect(p).toMatch(/No text/);
    expect(p).toMatch(/top-down orthographic/);
  });
  it("includes answers and leaves out skipped ones", () => {
    const p = basePrompt(spec);
    expect(p).toContain("How does the kitchen connect? Serving hatch");
    expect(p).not.toContain("Skipped?");
    expect(p).toContain("Location: A noodle bar under an overpass.");
  });
  it("has no Details section without answers", () => {
    expect(basePrompt({ ...spec, answers: [] })).not.toContain("Details:");
  });
});

describe("variationPrompt", () => {
  it("appends the twist to the base prompt", () => {
    const p = variationPrompt(spec, "Entrance on the alley side.");
    expect(p.startsWith(basePrompt(spec))).toBe(true);
    expect(p).toContain("This version: Entrance on the alley side.");
  });
  it("is the base prompt when the twist is empty", () => {
    expect(variationPrompt(spec, "  ")).toBe(basePrompt(spec));
  });
});

describe("editPrompt", () => {
  it("keeps the base prompt and adds the instruction", () => {
    const p = editPrompt(spec, " add a dumpster in the alley ");
    expect(p.startsWith(basePrompt(spec))).toBe(true);
    expect(p).toContain("Keep the layout, walls, scale, style and camera exactly the same");
    expect(p).toContain("Change only: add a dumpster in the alley");
  });
});
