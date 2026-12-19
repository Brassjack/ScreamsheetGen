import { SECTIONS, type GeneratedSheet, type Section } from "../src/types.ts";

type GenStory = GeneratedSheet["stories"][number];

export const LIMITS = { briefs: 5, ads: 2, ticker: 6 };

/**
 * Make the text model's output safe to lay out: one entry per headline (in input order),
 * exactly one lead, and at most `maxImages` image prompts (lead first).
 */
export function normalizeGenerated(
  gen: GeneratedSheet,
  headlineCount: number,
  maxImages = 2,
): GeneratedSheet {
  const byIndex = new Map<number, GenStory>();
  for (const s of gen.stories) {
    if (Number.isInteger(s.index) && s.index >= 0 && s.index < headlineCount && !byIndex.has(s.index)) {
      byIndex.set(s.index, s);
    }
  }

  const stories: GenStory[] = [];
  for (let i = 0; i < headlineCount; i++) {
    stories.push(
      byIndex.get(i) ?? {
        index: i,
        section: "NEWS",
        kicker: "",
        subhead: "",
        byline: "",
        dateline: "NIGHT CITY",
        priority: "minor",
        imagePrompt: null,
      },
    );
  }

  // Exactly one lead: keep the first one the model marked, else promote the first major, else story 0.
  let leadIdx = stories.findIndex((s) => s.priority === "lead");
  if (leadIdx === -1) leadIdx = stories.findIndex((s) => s.priority === "major");
  if (leadIdx === -1) leadIdx = 0;
  stories.forEach((s, i) => {
    if (i === leadIdx) s.priority = "lead";
    else if (s.priority === "lead") s.priority = "major";
  });

  // Image budget: lead first, then others in order.
  const order = [leadIdx, ...stories.map((_, i) => i).filter((i) => i !== leadIdx)];
  let used = 0;
  for (const i of order) {
    const s = stories[i];
    if (s.imagePrompt && s.imagePrompt.trim() && used < maxImages) used++;
    else s.imagePrompt = null;
  }

  // The highlighted section tab is always the lead story's section (models don't reliably follow this).
  const isSection = (x: string): x is Section => (SECTIONS as readonly string[]).includes(x);
  const leadSection = stories[leadIdx]?.section;
  const activeSection = leadSection && isSection(leadSection) ? leadSection : "NEWS";

  // Page space is fixed: cap the filler whatever the model sent.
  return {
    ...gen,
    activeSection,
    stories,
    briefs: gen.briefs.slice(0, LIMITS.briefs),
    ads: gen.ads.slice(0, LIMITS.ads),
    ticker: gen.ticker.slice(0, LIMITS.ticker),
  };
}
