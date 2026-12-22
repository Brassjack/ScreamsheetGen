# Map Maker (Cyberpunk RED)

Describe a location and get top-down painted battle maps for a 2 m grid. A text model asks a few questions about your description and writes 4 different takes on it. An image model paints all 4, you pick one, optionally edit it with plain-language instructions, and download the PNG. No grid is drawn: the image is sized so the grid lines up when your VTT or converter adds one.

## Setup

```bash
cd mapmaker
npm install
cp .env.example .env   # add OPENROUTER_API_KEY (the same key as screamsheet)
npm run dev            # web UI on http://localhost:5174, API on 127.0.0.1:8788
```

It runs alongside screamsheet, which uses 5173/8787.

| Variable | Default | |
|---|---|---|
| `OPENROUTER_API_KEY` | none | Used for both text and images |
| `OPENROUTER_TEXT_MODEL` | `anthropic/claude-opus-5.5` | Writes the questions and variations. Must support structured outputs |
| `OPENROUTER_TEXT_EFFORT` | unset | Optional reasoning effort: `low` / `medium` / `high` |
| `OPENROUTER_IMAGE_MODEL` | `openai/gpt-image-2.6-flare` | Must support `input_references` to allow edits |
| `OPENROUTER_IMAGE_QUALITY` | `low` | Sent only to models that support a quality setting |
| `HOST` / `PORT` | `127.0.0.1` / `8788` | |

All three model settings can also be changed per browser from the menus at the top of the app.

## Using it

1. **Describe the map**, pick a size in squares (presets or custom, 4–60 a side, at most 3:1), and pick an **openness** level: cramped, mixed, open or wide open. Openness controls corridor widths, how dense the cover is and how long the sightlines are.
2. **Answer the questions** (all optional) or type your own answers.
3. **Generate 4 maps.** Each has a caption saying how it differs. Retry a single failed map, or make a whole new batch.
4. **Click a map** to pick it. Edits such as "add a row of dumpsters along the alley wall" make new versions, and you can go back to any version.
5. **Download PNG.** It's saved as `<description-slug>-<W>x<H>.png`.

### Size

GPT Image 2.6 on OpenRouter only takes an aspect ratio, not a pixel size, and returns about 1536 px on the long edge. The server picks the supported ratio closest to your map's, crops to the exact proportions, and scales to a whole number of pixels per square. For example, 20×15 comes out at 1520 × 1140, 76 px per square. Cost is about $0.023 per image at low quality, so roughly $0.10 per batch.

Sessions autosave in the browser. Images live in `data/images/` and are never deleted automatically.

## Layout

- `server/`: Hono API. `llm.ts` (questions and variations, structured output, schema validation, retry and fallback), `prompt.ts` (prompt building), `images.ts` (crop to grid with sharp, storage), `openrouter.ts` (API client and model capabilities).
- `src/sizing.ts`: aspect ratio matching, crop box and pixels per square. Shared by the server and the browser.
- `src/steps/`: the four UI steps. `src/state.ts`: session state.

`npm test` runs the unit tests. `npm run typecheck` runs the type checker.
