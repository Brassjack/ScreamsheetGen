// Shared between the web app and the API server.

export const SECTIONS = [
  "NEWS",
  "CORP",
  "STREET",
  "NET",
  "WORLD",
  "SPORTS",
  "ENTERTAINMENT",
] as const;
export type Section = (typeof SECTIONS)[number];

export const PRIORITIES = ["lead", "major", "minor"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const TONES = ["neutral", "corp", "street", "tabloid"] as const;
export type Tone = (typeof TONES)[number];

export const TEMPLATES = ["hud", "redline"] as const;
export type TemplateId = (typeof TEMPLATES)[number];

export type Paper = "letter" | "a4";

export interface StoryImage {
  prompt: string;
  src?: string;
  status: "idle" | "loading" | "error" | "done";
  error?: string;
}

export interface Story {
  id: string;
  headline: string;
  section: Section;
  kicker: string;
  subhead: string;
  byline: string;
  dateline: string;
  priority: Priority;
  /** Always written by the GM. Never generated. */
  body: string;
  image?: StoryImage;
}

export interface Brief {
  id: string;
  headline: string;
  section: Section;
}

export interface Ad {
  id: string;
  brand: string;
  tagline: string;
}

export interface Sheet {
  masthead: string;
  tagline: string;
  issue: string;
  date: string;
  price: string;
  activeSection: Section;
  template: TemplateId;
  tone: Tone;
  paper: Paper;
  stories: Story[];
  briefs: Brief[];
  ads: Ad[];
  ticker: string[];
}

// ---- API contracts ----

export interface GenerateRequest {
  headlines: string[];
  tone: Tone;
  masthead?: string;
  /** OpenRouter model id; server default when omitted. */
  model?: string;
}

/** What the text model returns. Deliberately has no body/article text field. */
export interface GeneratedSheet {
  masthead: string;
  tagline: string;
  activeSection: Section;
  stories: {
    index: number;
    section: Section;
    kicker: string;
    subhead: string;
    byline: string;
    dateline: string;
    priority: Priority;
    imagePrompt: string | null;
  }[];
  briefs: { headline: string; section: Section }[];
  ads: { brand: string; tagline: string }[];
  ticker: string[];
}

export type ImageStyle = TemplateId;

export interface ImageRequest {
  prompt: string;
  style: ImageStyle;
  model?: string;
}

export interface ImageResponse {
  src: string;
}
