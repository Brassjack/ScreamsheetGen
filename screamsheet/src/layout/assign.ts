import type { Priority, Story, TemplateId } from "../types";

export interface LayoutSpec {
  /** Number of large "major" slots under the lead. */
  major: number;
  /** Number of small "minor" slots. */
  minor: number;
  /** How many stories may show an image. */
  images: number;
}

export const SPECS: Record<TemplateId, LayoutSpec> = {
  hud: { major: 2, minor: 2, images: 2 },
  redline: { major: 2, minor: 2, images: 2 },
};

export interface Layout {
  lead?: Story;
  majors: Story[];
  minors: Story[];
  /** Stories that didn't fit: shown as headline-only items with the briefs. */
  overflow: Story[];
  /** Ids of stories allowed to show their image. */
  imageIds: Set<string>;
}

const RANK: Record<Priority, number> = { lead: 0, major: 1, minor: 2 };

/**
 * Fill a template's slots in priority order. Within a priority tier the GM's
 * story order wins. Large slots fill first, so a sheet of all-minor stories
 * still gets a lead and majors.
 */
export function assign(stories: Story[], spec: LayoutSpec): Layout {
  const queue = stories
    .map((s, i) => ({ s, i }))
    .sort((a, b) => RANK[a.s.priority] - RANK[b.s.priority] || a.i - b.i)
    .map((x) => x.s);

  const lead = queue.shift();
  const majors = queue.splice(0, spec.major);
  const minors = queue.splice(0, spec.minor);
  const overflow = queue;

  const imageIds = new Set<string>();
  for (const s of [lead, ...majors, ...minors]) {
    if (imageIds.size >= spec.images) break;
    if (s?.image && (s.image.prompt || s.image.src)) imageIds.add(s.id);
  }

  return { lead, majors, minors, overflow, imageIds };
}
