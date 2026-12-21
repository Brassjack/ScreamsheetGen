import { describe, expect, it } from "vitest";
import { normalizeGenerated } from "../../server/normalize";
import { applyGenerated, blankStory, migrate, sampleSheet } from "../state";
import type { GeneratedSheet, Priority, Story } from "../types";
import { assign, SPECS } from "./assign";

const story = (headline: string, priority: Priority, image = false): Story => ({
  ...blankStory(headline, priority),
  image: image ? { prompt: "a photo", status: "idle" } : undefined,
});

describe("assign", () => {
  it("puts the lead first, then majors, then minors", () => {
    const l = assign(
      [story("m1", "minor"), story("M1", "major"), story("L", "lead"), story("M2", "major"), story("m2", "minor")],
      SPECS.hud,
    );
    expect(l.lead?.headline).toBe("L");
    expect(l.majors.map((s) => s.headline)).toEqual(["M1", "M2"]);
    expect(l.minors.map((s) => s.headline)).toEqual(["m1", "m2"]);
    expect(l.overflow).toEqual([]);
  });

  it("keeps GM order within a tier", () => {
    const l = assign([story("b", "major"), story("a", "major"), story("L", "lead")], SPECS.hud);
    expect(l.majors.map((s) => s.headline)).toEqual(["b", "a"]);
  });

  it("promotes into empty big slots when there's no lead", () => {
    const l = assign([story("x", "minor"), story("y", "minor"), story("z", "minor")], SPECS.hud);
    expect(l.lead?.headline).toBe("x");
    expect(l.majors.map((s) => s.headline)).toEqual(["y", "z"]);
  });

  it("sends extra stories to overflow", () => {
    const many = Array.from({ length: 8 }, (_, i) => story(`s${i}`, i === 0 ? "lead" : "minor"));
    const l = assign(many, SPECS.hud); // 1 + 2 + 2 = 5 slots
    expect(l.overflow.map((s) => s.headline)).toEqual(["s5", "s6", "s7"]);
  });

  it("handles 1 and 0 stories", () => {
    expect(assign([story("only", "minor")], SPECS.redline).lead?.headline).toBe("only");
    const empty = assign([], SPECS.redline);
    expect(empty.lead).toBeUndefined();
    expect(empty.majors).toEqual([]);
  });

  it("caps images per template, lead first", () => {
    const s = [story("N", "major", true), story("M", "major", true), story("L", "lead", true)];
    const ids = assign(s, SPECS.hud).imageIds;
    expect(ids.size).toBe(2);
    expect(ids.has(s[2].id)).toBe(true);
  });
});

const gen = (over: Partial<GeneratedSheet["stories"][number]>[]): GeneratedSheet => ({
  masthead: "Test",
  tagline: "t",
  activeSection: "NEWS",
  stories: over.map((o, i) => ({
    index: i,
    section: "NEWS",
    kicker: "",
    subhead: "",
    byline: "",
    dateline: "",
    priority: "minor",
    imagePrompt: null,
    ...o,
  })),
  briefs: [],
  ads: [],
  ticker: [],
});

describe("normalizeGenerated", () => {
  it("forces exactly one lead", () => {
    const n = normalizeGenerated(gen([{ priority: "lead" }, { priority: "lead" }, {}]), 3);
    expect(n.stories.filter((s) => s.priority === "lead")).toHaveLength(1);
    expect(n.stories[0].priority).toBe("lead");
  });

  it("caps briefs, ads and ticker items", () => {
    const g = gen([{}]);
    g.briefs = Array.from({ length: 9 }, (_, i) => ({ headline: `b${i}`, section: "NEWS" as const }));
    g.ads = Array.from({ length: 4 }, (_, i) => ({ brand: `a${i}`, tagline: "" }));
    g.ticker = Array.from({ length: 10 }, (_, i) => `t${i}`);
    const n = normalizeGenerated(g, 1);
    expect([n.briefs.length, n.ads.length, n.ticker.length]).toEqual([5, 2, 6]);
  });

  it("highlights the lead story's section", () => {
    const g = gen([{ section: "CORP" }, { priority: "lead", section: "STREET" }]);
    g.activeSection = "WORLD";
    expect(normalizeGenerated(g, 2).activeSection).toBe("STREET");
  });

  it("promotes a major when there is no lead", () => {
    const n = normalizeGenerated(gen([{}, { priority: "major" }]), 2);
    expect(n.stories[1].priority).toBe("lead");
  });

  it("fills missing headlines and drops bad indexes", () => {
    const g = gen([{}]);
    g.stories.push({ ...g.stories[0], index: 9 });
    const n = normalizeGenerated(g, 3);
    expect(n.stories.map((s) => s.index)).toEqual([0, 1, 2]);
  });

  it("allows at most two image prompts, lead first", () => {
    const n = normalizeGenerated(
      gen([{ imagePrompt: "a" }, { imagePrompt: "b" }, { priority: "lead", imagePrompt: "c" }]),
      3,
    );
    expect(n.stories.map((s) => s.imagePrompt)).toEqual(["a", null, "c"]);
  });
});

describe("migrate", () => {
  it("falls back to the default template for removed templates", () => {
    const old = { ...sampleSheet(), template: "classic" };
    expect(migrate(old).template).toBe("hud");
    expect(migrate({ ...sampleSheet(), template: "redline" }).template).toBe("redline");
  });
});

describe("applyGenerated", () => {
  it("never fills bodies, but keeps a body the GM already wrote", () => {
    const base = sampleSheet();
    base.stories[0].body = "GM copy";
    const headlines = [base.stories[0].headline, "Brand new story"];
    const out = applyGenerated(base, headlines, gen([{ priority: "lead" }, { imagePrompt: "pic" }]), "street");
    expect(out.stories[0].body).toBe("GM copy");
    expect(out.stories[1].body).toBe("");
    expect(out.stories[1].image).toEqual({ prompt: "pic", status: "idle" });
    expect(out.tone).toBe("street");
  });
});
