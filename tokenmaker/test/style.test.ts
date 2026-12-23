import { access } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { REFS_DIR, isImageId, styleReferences } from "../server/images.ts";
import { slugify, emptySpec } from "../src/state.ts";
import { STYLE } from "../src/style.ts";

describe("house style", () => {
  it("has every reference image on disk", async () => {
    for (const f of STYLE.references) await access(path.join(REFS_DIR, f));
    expect(await styleReferences()).toHaveLength(STYLE.sendReferences ? STYLE.references.length : 0);
  });
});

describe("isImageId", () => {
  it("accepts stored ids and rejects paths", () => {
    expect(isImageId("0123456789abcdef0123-s1.png")).toBe(true);
    expect(isImageId("../.env")).toBe(false);
    expect(isImageId("0123456789abcdef0123-s1.png/../x")).toBe(false);
  });
});

describe("slugify", () => {
  it("prefers the name and copes with accents and blanks", () => {
    expect(slugify({ ...emptySpec(), name: "Mother Zoë", description: "x" })).toBe("mother-zoe");
    expect(slugify({ ...emptySpec(), description: "A wild Maelstrom mook with spikes" })).toBe("wild-maelstrom-mook-spikes");
    expect(slugify(emptySpec())).toBe("character");
  });
});
