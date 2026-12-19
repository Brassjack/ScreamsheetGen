import { TEMPLATES } from "./types";
import type { Ad, Brief, GeneratedSheet, Paper, Priority, Section, Sheet, Story, StoryImage, TemplateId, Tone } from "./types";

export const uid = () => Math.random().toString(36).slice(2, 10);

const today = () => {
  const d = new Date();
  return `${d.toLocaleDateString("en-US", { month: "long", day: "numeric" })}, 2045`;
};

export function blankStory(headline = "New story", priority: Priority = "minor"): Story {
  return {
    id: uid(),
    headline,
    section: "NEWS",
    kicker: "",
    subhead: "",
    byline: "",
    dateline: "NIGHT CITY",
    priority,
    body: "",
  };
}

export const sampleSheet = (): Sheet => ({
  masthead: "Night City Scream",
  tagline: "All the news the corps couldn't bury",
  issue: "Vol. 45 No. 112",
  date: today(),
  price: "2eb",
  activeSection: "NEWS",
  template: "hud",
  tone: "neutral",
  paper: "letter",
  stories: [
    {
      ...blankStory("Militech convoy ambushed in the Badlands", "lead"),
      section: "NEWS",
      kicker: "BADLANDS VIOLENCE",
      subhead: "Three cargo haulers burned out on the old interstate. Militech isn't saying what they were carrying.",
      byline: "By Rosa Achterberg, City Desk",
      dateline: "THE BADLANDS",
    },
    {
      ...blankStory("Trauma Team strike enters third week", "major"),
      section: "CORP",
      kicker: "LABOR WATCH",
      subhead: "Platinum clients still covered, says management. Everyone else: good luck.",
      byline: "By Dev Marchetti, Corp Desk",
      dateline: "CITY CENTER",
    },
    {
      ...blankStory("Maelstrom claims Northside factory", "major"),
      section: "STREET",
      kicker: "GANG TURF",
      subhead: "Workers report chrome-heavy squatters and a lot of new speaker cabinets.",
      byline: "By Kenji Alvarado, Street Desk",
      dateline: "WATSON",
    },
    {
      ...blankStory("Braindance star vanishes after Pacifica gig", "minor"),
      section: "ENTERTAINMENT",
      kicker: "MISSING",
      subhead: "Fans hold a vigil outside the Grand Imperial Mall.",
      byline: "By Tasha Wren, Scene Desk",
      dateline: "PACIFICA",
    },
  ],
  briefs: [
    { id: uid(), headline: "NCPD: Heywood curfew 'working as intended'", section: "NEWS" },
    { id: uid(), headline: "Rogue AI scare closes Data Pool node for 6 hrs", section: "NET" },
    { id: uid(), headline: "Combat Zone food riot quelled with noodles", section: "STREET" },
    { id: uid(), headline: "Red skies forecast to clear 'any year now'", section: "NEWS" },
  ],
  ads: [
    { id: uid(), brand: "Kiroshi Optics", tagline: "See the city the way it sees you." },
    { id: uid(), brand: "Smash Beer", tagline: "Tastes like a Friday night in Kabuki." },
  ],
  ticker: [
    "BIOTECHNICA +2.4",
    "AIR QUALITY: HAZARDOUS",
    "RAD COUNT NOMINAL",
    "NC CYCLONE 3, AZTECA 1",
    "AVOID I-9 N — NOMAD CARAVAN",
    "PETROCHEM -1.1",
  ],
});

export type Action =
  | { type: "load"; sheet: Sheet }
  | { type: "sheet"; patch: Partial<Sheet> }
  | { type: "story"; id: string; patch: Partial<Story> }
  | { type: "storyImage"; id: string; patch: Partial<StoryImage> | null }
  | { type: "moveStory"; id: string; dir: -1 | 1 }
  | { type: "removeStory"; id: string }
  | { type: "addStory" }
  | { type: "brief"; id: string; patch: Partial<Brief> }
  | { type: "removeBrief"; id: string }
  | { type: "addBrief" }
  | { type: "ad"; id: string; patch: Partial<Ad> }
  | { type: "ticker"; index: number; text: string }
  | { type: "generated"; headlines: string[]; gen: GeneratedSheet; tone: Tone };

export function reducer(s: Sheet, a: Action): Sheet {
  switch (a.type) {
    case "load":
      return a.sheet;
    case "sheet":
      return { ...s, ...a.patch };
    case "story":
      return { ...s, stories: s.stories.map((x) => (x.id === a.id ? { ...x, ...a.patch } : x)) };
    case "storyImage":
      return {
        ...s,
        stories: s.stories.map((x) => {
          if (x.id !== a.id) return x;
          if (a.patch === null) return { ...x, image: undefined };
          return { ...x, image: { prompt: "", status: "idle", ...x.image, ...a.patch } };
        }),
      };
    case "moveStory": {
      const i = s.stories.findIndex((x) => x.id === a.id);
      const j = i + a.dir;
      if (i < 0 || j < 0 || j >= s.stories.length) return s;
      const stories = [...s.stories];
      [stories[i], stories[j]] = [stories[j], stories[i]];
      return { ...s, stories };
    }
    case "removeStory":
      return { ...s, stories: s.stories.filter((x) => x.id !== a.id) };
    case "addStory":
      return { ...s, stories: [...s.stories, blankStory()] };
    case "brief":
      return { ...s, briefs: s.briefs.map((x) => (x.id === a.id ? { ...x, ...a.patch } : x)) };
    case "removeBrief":
      return { ...s, briefs: s.briefs.filter((x) => x.id !== a.id) };
    case "addBrief":
      return { ...s, briefs: [...s.briefs, { id: uid(), headline: "New brief", section: "NEWS" as Section }] };
    case "ad":
      return { ...s, ads: s.ads.map((x) => (x.id === a.id ? { ...x, ...a.patch } : x)) };
    case "ticker":
      return { ...s, ticker: s.ticker.map((t, i) => (i === a.index ? a.text : t)).filter((t) => t.trim()) };
    case "generated":
      return applyGenerated(s, a.headlines, a.gen, a.tone);
  }
}

/**
 * Build stories from the text model's framing. Bodies always start empty, except that a
 * body the GM already wrote is kept when the same headline is regenerated.
 */
export function applyGenerated(s: Sheet, headlines: string[], gen: GeneratedSheet, tone: Tone): Sheet {
  const norm = (h: string) => h.trim().toLowerCase();
  const previous = new Map(s.stories.map((x) => [norm(x.headline), x]));
  const stories: Story[] = gen.stories.map((g) => {
    const headline = headlines[g.index];
    const prev = previous.get(norm(headline));
    return {
      id: uid(),
      headline,
      section: g.section,
      kicker: g.kicker,
      subhead: g.subhead,
      byline: g.byline,
      dateline: g.dateline,
      priority: g.priority,
      body: prev?.body ?? "",
      image: g.imagePrompt ? { prompt: g.imagePrompt, status: "idle" } : undefined,
    };
  });
  return {
    ...s,
    tone,
    masthead: gen.masthead || s.masthead,
    tagline: gen.tagline || s.tagline,
    activeSection: gen.activeSection,
    stories,
    briefs: gen.briefs.map((b) => ({ id: uid(), ...b })),
    ads: gen.ads.map((ad) => ({ id: uid(), ...ad })),
    ticker: gen.ticker,
  };
}

const KEY = "cpred-screamsheet:v1";

export function loadSaved(): Sheet | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? migrate(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function save(sheet: Sheet) {
  // Don't persist transient loading/error image state.
  const clean: Sheet = {
    ...sheet,
    stories: sheet.stories.map((x) =>
      x.image && x.image.status === "loading" ? { ...x, image: { ...x.image, status: x.image.src ? "done" : "idle" } } : x,
    ),
  };
  localStorage.setItem(KEY, JSON.stringify(clean));
}

/** Accept a parsed JSON file and fill any missing fields with defaults. */
export function migrate(raw: unknown): Sheet {
  if (!raw || typeof raw !== "object" || !Array.isArray((raw as Sheet).stories)) throw new Error("Not a screamsheet file");
  const base = sampleSheet();
  const r = raw as Partial<Sheet>;
  return {
    ...base,
    ...r,
    // Sheets saved with a template that has since been removed fall back to the default.
    template: TEMPLATES.includes(r.template as TemplateId) ? r.template! : base.template,
    stories: (r.stories ?? []).map((x) => ({ ...blankStory(), ...x })),
    briefs: r.briefs ?? [],
    ads: r.ads ?? [],
    ticker: r.ticker ?? [],
  };
}

export type { Paper, TemplateId };
