import { STYLE } from "../src/style.ts";
import roles from "../style/roles.json";
import { DETAILS, type CharacterSpec, type Framing } from "../src/types.ts";
import { findGear, gearLines, specGear } from "./gear.ts";

export const FRAMING_PROMPT: Record<Framing, string> = {
  bust: "Framing: chest-up portrait, face large in the upper centre, whole head in frame with space around it.",
  half: "Framing: waist-up portrait, face in the upper centre, whole head in frame with space above it.",
  full: "Framing: full-body portrait from head to boots, standing in the centre, whole figure in frame with a little space above the head.",
};

export const ASPECT_RATIO: Record<Framing, string> = { bust: "4:5", half: "4:5", full: "2:3" };

const REFERENCE_NOTE =
  `Reference images 1 to ${STYLE.references.length} show the art style only. Match their linework, brushwork, colour and finish exactly. Do not copy their people, faces, clothes, props, poses or locations.`;

/** The locked part of every prompt. */
function styleLines(): string[] {
  return [`Art style, most important: ${STYLE.art.join(" ")}`, `Lighting: ${STYLE.lighting}`, `World: ${STYLE.world}`];
}

/** What the character looks like. The name is left out, because image models tend to write it on the picture. */
function subjectLines(spec: CharacterSpec): string[] {
  const lines = [`Subject: ${spec.description.trim()}`];
  if (spec.sex) lines.push(`Sex: ${spec.sex}`);
  if (spec.role) lines.push(`Role: ${roles[spec.role as keyof typeof roles]}`);
  for (const { key, label } of DETAILS) {
    const value = spec.details[key].trim();
    if (value) lines.push(`${label}: ${value}`);
  }
  return lines;
}

const closing = () => [
  STYLE.background,
  STYLE.exclude,
  "If the subject or details mention another art style, ignore that and keep the art style above.",
];

/** Prompt for a new picture. */
export function picturePrompt(spec: CharacterSpec, twist: string, withReferences = STYLE.sendReferences): string {
  const t = twist.trim();
  // A take picks its own neon and setting, so the default only applies when nothing else does.
  const neon = !spec.details.neon.trim() && !t ? [`Neon colours: ${STYLE.defaultNeon}`] : [];
  return [
    ...styleLines(),
    ...(withReferences ? [REFERENCE_NOTE] : []),
    ...subjectLines(spec),
    ...gearLines(specGear(spec), withReferences ? STYLE.references.length + 1 : 1),
    ...neon,
    ...(t ? [`This version: ${t}`] : []),
    FRAMING_PROMPT[spec.framing],
    ...closing(),
  ].join("\n");
}

/**
 * Prompt for changing a picture, sent with that picture as the reference.
 * Leaves out the lighting, world and background rules: repeating them makes the model repaint the scene.
 */
export function editPrompt(instruction: string): string {
  return [
    "Edit reference image 1. Make exactly one change and leave everything else as it is.",
    `The change: ${instruction.trim()}`,
    // The picture being edited is reference image 1.
    ...gearLines(findGear(instruction), 2),
    "Keep the same person, face, expression, pose, clothes, props, framing and lighting. Keep the same background, with every object in it.",
    `Keep the same art style: ${STYLE.art.join(" ")}`,
    STYLE.exclude,
  ].join("\n");
}
