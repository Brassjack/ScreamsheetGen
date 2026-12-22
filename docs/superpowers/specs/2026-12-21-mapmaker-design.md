# Map Maker: Design

Date: 2026-12-21
Status: implemented 2026-12-21

## Purpose

A local web tool in `mapmaker/` that turns a text description into a top-down tactical battle map for Cyberpunk RED, for a friend group's sessions. The output is a single PNG whose proportions match a grid of 2 m squares. The user's own converter turns it into a Foundry VTT scene and handles the grid. The PNG has no grid drawn on it, and no sidecar files are produced.

## Decisions

| Topic | Decision |
|---|---|
| Map type | Tactical battle maps only, on a 2 m grid |
| Output | One PNG, exactly `squaresW × px` by `squaresH × px` pixels, where `px` is a whole number worked out from the generated image. No grid drawn |
| Style | Painted top-down: the classic VTT battle-map look, with textured floors, shadows and neon lighting. Orthographic overhead view |
| Generation | One batch of 4 images, each from a slightly different prompt. The user picks one. There is no separate draft or final stage: the chosen image is the output |
| Refinement | Fixed form (size, openness), then 3–6 AI-written questions |
| Edits | Optional text-edit rounds on the chosen image, keeping a version history |
| Image model | `openai/gpt-image-2.6-flare` through OpenRouter, quality `low` by default. Model and quality can be changed from menus |
| Text model | Same as screamsheet: `anthropic/claude-opus-5.5` with structured outputs. Can be changed from a menu |
| Provider | OpenRouter only, using the same key as screamsheet (the key is meant for all CPRED tools) |
| Structure | Its own app, same stack as screamsheet (Vite + React + Hono + zod + vitest). Shares no code with it |

### Model findings (tested 2026-12-21)

- Through OpenRouter, GPT Image 2.6 accepts no pixel `size`. It takes only an `aspect_ratio` from a fixed list (1:1, 3:2, 2:3, 4:3, 3:4, 16:9, 9:16, 21:9, 4:5, 5:4, 2:1, 1:2, 3:1, 1:3) and a `quality` setting.
- A 4:3 image came back at 1536 × 1152 at quality low, high and max. Prices were $0.023, $0.049 and $0.196.
- The low-quality Flare output was judged good enough for the table. Maps are therefore about 1500 px on the long edge, roughly 75 px per square for a 20-square-wide map, and that is accepted.

## User flow

Everything is on one page. Each step opens below the previous one, and the user can go back to any earlier step.

1. **Describe and size.**
   - A description box.
   - **Size:** presets Small 15×10, Medium 20×15 (default), Large 30×20, or custom width × height in squares.
   - The form shows metres (2 m per square) and an estimated pixels per square, assuming a long edge of 1536 px.
   - **Openness:** Cramped / Mixed (default) / Open / Wide open, with a one-line explanation of the selected level.
2. **AI questions.** 3–6 multiple-choice questions written for the description, size and openness. Each has 2–4 options and an "Other…" free-text box. Each question can be skipped.
3. **Generate 4.**
   - The text model turns the brief into 4 prompt variations, then 4 images are generated in parallel. Images appear as they arrive.
   - Each image has a short caption saying how it differs, e.g. "entrance on the alley side, harsh pink neon".
   - The user can generate a new batch, go back and change answers, or pick an image.
4. **Edit rounds (optional).**
   - A large preview, a row of versions (v1 is the picked image), and the instruction that made each version.
   - Typing a change makes a new version from the one currently selected.
   - Any version can be selected again.
5. **Download.** Downloads the selected version as `<slug>-<W>x<H>.png`, where the slug is the first few words of the description, e.g. `noodle-bar-20x15.png`. Every stored image is already at its final size.

### Openness levels

Each level becomes concrete wording in the prompt, given in grid squares:

| Level | Prompt guidance |
|---|---|
| Cramped | Small rooms, 1–2 square corridors, dense hard cover, sightlines mostly under 5 squares |
| Mixed | Rooms of different sizes, a few 1–2 square chokepoints, cover about every 3–5 squares, some long sightlines across the main space |
| Open | Large rooms or yards, scattered cover with gaps, long sightlines |
| Wide open | Few walls, sparse cover, sightlines across most of the map |

The question generator and the variation writer both get the openness level, so they don't contradict it. Edit prompts repeat it, so edits don't change it. Image models follow these instructions loosely, and that is accepted: an unusual layout is flavour.

### Prompt variations

- One text-model call (structured output) takes the MapSpec and returns 4 variations, each `{caption, twist}`.
- A twist is 1–2 sentences that vary the interpretation within the brief: where the entrances are, how the main space is arranged, the lighting mood, which props are used for cover.
- A twist must not change the size, the openness, the answers or the style.
- The full image prompt is the shared base prompt (built in code) plus the twist.
- If the variation call fails twice, the 4 images use the base prompt with no twist. That still gives variety, because each generation differs.

## Architecture

```
mapmaker/
  server/
    index.ts       Hono routes, serves data/images and (in production) dist
    env.ts         loads .env
    openrouter.ts  OpenRouter client: chat with structured output, image generate/edit, model lists and parameters
    llm.ts         text-model tasks: questions and variations (zod-validated, retried once)
    prompt.ts      MapSpec → base prompt; base + twist; edit prompt (pure)
    images.ts      save to data/images; crop and resize to the exact grid size with sharp
  src/
    App.tsx
    steps/Describe.tsx, Questions.tsx, Results.tsx, Edit.tsx
    api.ts         fetch wrappers
    state.ts       session state, autosaved to localStorage
    sizing.ts      nearest supported aspect ratio; crop box and whole-number px per square (pure, shared with the server)
    types.ts       shared types and limits
```

Ports: web on 5174 and API on 127.0.0.1:8788, so the tool can run alongside screamsheet (5173/8787). The server binds to localhost by default.

### Types

```ts
type Openness = "cramped" | "mixed" | "open" | "wide";
interface MapSpec {
  description: string;
  squaresW: number; squaresH: number;   // each 4–60; proportions at most 3:1
  openness: Openness;
  answers: { question: string; answer: string }[]; // skipped questions are left out
}
interface Question { id: string; text: string; options: string[] } // 2–4 options; "Other" is added by the UI
interface Variation { caption: string; twist: string }
interface StoredImage { imageId: string; src: string; width: number; height: number; pxPerSquare: number }
interface Version { id: string; parentId: string | null; image: StoredImage; instruction: string | null }
```

### API

| Route | Body | Returns |
|---|---|---|
| `GET /api/health` | | `{openrouter: boolean, textModel, imageModel}` |
| `POST /api/questions` | `{spec (without answers), textModel?}` | `{questions: Question[]}` (empty if generation failed) |
| `POST /api/variations` | `{spec, textModel?}` | `{variations: Variation[]}`, 4 entries (plain takes if the text model fails) |
| `POST /api/image` | `{spec, twist, imageModel?, quality?}` | `{image: StoredImage}`. The browser calls this once per variation, so images appear as they finish and a retry is the same call |
| `POST /api/edit` | `{spec, imageId, instruction, imageModel?, quality?}` | `{image: StoredImage}` |
| `GET /api/text-models`, `GET /api/image-models` | | `{default, models}` |
| `GET /api/image-qualities?model=` | | `{default, qualities}` for the quality menu |
| `GET /api/images/*` | | stored image files |

`imageId` is the stored filename (a content hash plus extension). The server only accepts ids that match that pattern and exist in `data/images/`.

## Data flow

- **Generate:**
  - The browser fetches the variations, then requests the 4 images in parallel.
  - Work out the aspect ratio: the target ratio is `squaresW / squaresH`, and the server picks the nearest ratio the chosen model supports, from OpenRouter's model parameter list (cached).
  - Each image call sends `quality` only if the model supports it.
  - Process each result: centre-crop to the exact target ratio, set `px = floor(min(croppedW / squaresW, croppedH / squaresH))`, resize to `squaresW·px × squaresH·px` with sharp, then save.
  - One failed image doesn't fail the batch: its entry carries the error.
- **Edit:**
  - Send the selected image as an input reference.
  - The prompt is the base prompt plus "Keep the layout, walls, scale and camera exactly the same. Change only: <instruction>." It uses the same aspect ratio.
  - The result goes through the same crop and resize.
- **Prompt content:**
  - Top-down orthographic plan view, north up.
  - The painted battle-map style with cyberpunk neon.
  - The map's footprint ("W × H squares, each 2 m; the map covers X m × Y m").
  - The openness wording, the description and the answers.
  - What to leave out: no grid lines, no text, labels or UI, no perspective or isometric tilt, no border or frame.

## Error handling

- **No API key:** the app loads and the form works. The Generate buttons are disabled with a "set OPENROUTER_API_KEY in mapmaker/.env" message.
- **Bad question or variation reply:** if it doesn't match the schema, retry once. If it fails again, questions are skipped, or variations fall back to the base prompt.
- **Image call fails or is refused:** the provider's message is shown on that tile or version, with a retry button. The message mentions that content filters can refuse violent scenes.
- **Invalid size:** out of range, or proportions over 3:1. Caught in the form, and the server returns 400.
- **Slow calls:** a spinner with elapsed time. The server timeout is 180 s. There are no automatic retries on image calls.
- **Storage:** images go in `data/images/` (git-ignored) and are never deleted automatically.

## Testing

- **Vitest unit tests:**
  - `sizing.ts`: nearest ratio for each preset and for odd proportions (30×8, 10×30); crop box; whole-number px per square; exact output dimensions; size limits.
  - `prompt.ts`: each openness wording, the grid footprint, the "no grid" instruction, answers included and skipped ones left out, the twist appended, and that edit prompts contain the base prompt plus the instruction.
  - `llm.ts`: the schemas accept or reject replies correctly, and the retry-then-fallback works (OpenRouter is mocked).
  - `images.ts`: cropping and resizing a generated PNG gives the exact dimensions.
- **Type check:** `npm run typecheck`.
- **Manual end-to-end run on the real key:** describe → questions → 4 images → one edit → download, then check the PNG's dimensions with a script. About $0.15.

## Out of scope

- A grid drawn on the image, sidecar JSON, and Foundry walls or lighting.
- Resolutions above what the model returns: no AI upscaling.
- Layout drafts or procedural map generation.
- Code shared with screamsheet. Extract shared code only when a third tool needs it.
- Area or district maps, and multi-level maps.
