import { METRES_PER_SQUARE, type MapSpec, type Openness } from "../src/types.ts";

/** Openness levels as concrete layout guidance in grid squares. */
export const OPENNESS_PROMPT: Record<Openness, string> = {
  cramped:
    "Layout: cramped close-quarters space. Small rooms, narrow corridors 1-2 squares wide, dense hard cover, sightlines mostly shorter than 5 squares.",
  mixed:
    "Layout: mixed. Rooms of different sizes, a few chokepoints 1-2 squares wide, pieces of cover roughly every 3-5 squares, and some long sightlines across the main space.",
  open:
    "Layout: open. Large rooms or yards, scattered cover with clear gaps between it, long sightlines.",
  wide:
    "Layout: wide open. Very few walls, sparse cover, sightlines across most of the map.",
};

const STYLE =
  "A painted top-down tactical battle map for a Cyberpunk RED tabletop RPG session, in the style of hand-painted virtual tabletop battle maps: textured floors, readable furniture and props with soft drop shadows, gritty neon-lit cyberpunk atmosphere with pink, cyan and amber light.";

const VIEW = "Strict top-down orthographic plan view, camera pointing straight down, north at the top.";

const EXCLUDE =
  "Do not draw grid lines or squares. No text, letters, labels, numbers, legends, UI or watermarks. No perspective, isometric or three-quarter tilt. No border or frame: the map fills the whole image edge to edge.";

/** The shared prompt every variation and edit starts from. */
export function basePrompt(spec: MapSpec): string {
  const metresW = spec.squaresW * METRES_PER_SQUARE;
  const metresH = spec.squaresH * METRES_PER_SQUARE;
  const lines = [
    STYLE,
    VIEW,
    `Scale: the map is ${spec.squaresW} × ${spec.squaresH} squares, each square is ${METRES_PER_SQUARE} m, so it covers ${metresW} m × ${metresH} m. Doors, tables, cars and people-sized features should be sized to match.`,
    OPENNESS_PROMPT[spec.openness],
    `Location: ${spec.description.trim()}`,
  ];
  const answers = spec.answers.filter((a) => a.question.trim() && a.answer.trim());
  if (answers.length > 0) {
    lines.push("Details:", ...answers.map((a) => `- ${a.question.trim()} ${a.answer.trim()}`));
  }
  lines.push(EXCLUDE);
  return lines.join("\n");
}

/** Base prompt plus one variation's twist. An empty twist gives the base prompt. */
export function variationPrompt(spec: MapSpec, twist: string): string {
  const base = basePrompt(spec);
  const t = twist.trim();
  return t ? `${base}\nThis version: ${t}` : base;
}

/** Prompt for editing an existing map, sent with that map as a reference image. */
export function editPrompt(spec: MapSpec, instruction: string): string {
  return `${basePrompt(spec)}\nEdit the reference image. Keep the layout, walls, scale, style and camera exactly the same. Change only: ${instruction.trim()}`;
}
