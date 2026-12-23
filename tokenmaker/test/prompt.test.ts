import { describe, expect, it } from "vitest";
import { editPrompt, picturePrompt } from "../server/prompt.ts";
import { readSpec } from "../server/spec.ts";
import { STYLE } from "../src/style.ts";
import { ROLES, emptyDetails, type CharacterSpec } from "../src/types.ts";

const spec: CharacterSpec = {
  name: "Zyx", role: "Solo", sex: "Female", framing: "bust", description: "A tired bodyguard.",
  details: { ...emptyDetails(), hair: "green mohawk" },
};

describe("picturePrompt", () => {
  it("always leads with the whole house style", () => {
    const p = picturePrompt(spec, "");
    expect(p.startsWith("Art style, most important:")).toBe(true);
    for (const line of [...STYLE.art, STYLE.lighting, STYLE.world, STYLE.exclude]) expect(p).toContain(line);
  });
  it("includes filled details, and leaves out blanks and the name", () => {
    const p = picturePrompt(spec, "");
    expect(p).toContain("Hair: green mohawk");
    expect(p).toContain("Role: a professional fighter");
    expect(p).toContain("Sex: Female");
    expect(picturePrompt({ ...spec, sex: "" }, "")).not.toContain("Sex:");
    expect(p).not.toContain("Clothes:");
    expect(p).not.toContain("Zyx");
  });
  it("uses the default neon only when neither the GM nor a take sets it", () => {
    expect(picturePrompt(spec, "")).toContain(STYLE.defaultNeon);
    expect(picturePrompt(spec, "Amber and cyan alley.")).not.toContain(STYLE.defaultNeon);
    const mine = { ...spec, details: { ...spec.details, neon: "gold" } };
    expect(picturePrompt(mine, "")).not.toContain(STYLE.defaultNeon);
    expect(picturePrompt(mine, "")).toContain("Neon colours: gold");
  });
  it("explains the references only when they are sent", () => {
    expect(picturePrompt(spec, "", true)).toContain("show the art style only");
    expect(picturePrompt(spec, "", false)).not.toContain("Reference images");
  });
});

describe("roles", () => {
  it("describes every role in plain words", () => {
    for (const role of ROLES) expect(picturePrompt({ ...spec, role }, "")).toMatch(/^Role: an? .{20,}/m);
  });
});

describe("editPrompt", () => {
  it("keeps the style and the person and changes one thing", () => {
    const p = editPrompt("add a hat");
    expect(p).toContain(STYLE.art[0]);
    expect(p).toContain("Keep the same person");
    expect(p).toContain("The change: add a hat");
    // These describe a new scene, and make the model repaint the background.
    expect(p).not.toContain(STYLE.background);
    expect(p).not.toContain(STYLE.lighting);
  });
});

describe("readSpec", () => {
  it("cleans good input and drops unknown details", () => {
    expect(readSpec({ ...spec, description: "  hi ", details: { hair: " red ", junk: "x" } })).toEqual({
      ...spec, description: "hi", details: { ...emptyDetails(), hair: "red" },
    });
  });
  it("rejects bad input", () => {
    expect(() => readSpec(null)).toThrow(/Describe/);
    expect(() => readSpec({ ...spec, framing: "wide" })).toThrow(/framing/);
    expect(() => readSpec({ ...spec, role: "Wizard" })).toThrow(/role/);
    expect(() => readSpec({ ...spec, sex: "x" })).toThrow(/sex/);
    expect(readSpec({ framing: "bust" }, false).description).toBe("");
  });
});
