# Screamsheet Generator (Cyberpunk RED)

Type a few headlines and get a laid-out Night City screamsheet. A text model picks each story's section and writes the kickers, subheads, bylines, datelines, briefs, ads and ticker. An image model generates one or two news photos. Both run through OpenRouter with a single key. **Article bodies are always left blank for you to write.** The output schema has no body field, and replies are checked against it, so a model can't fill them.

## Setup

```bash
cd screamsheet
npm install
cp .env.example .env   # add OPENROUTER_API_KEY
npm run dev            # web UI on http://localhost:5173, API on 127.0.0.1:8787
```

Without a key the app still runs. You can edit the sample sheet by hand and upload your own images.

| Variable | Default | |
|---|---|---|
| `OPENROUTER_API_KEY` | none | Used for both text and images |
| `OPENROUTER_TEXT_MODEL` | `anthropic/claude-opus-5.5` | Must support structured outputs. The app's "Text model" menu lists only those and can change it per browser |
| `OPENROUTER_TEXT_EFFORT` | unset | Optional reasoning effort: `low` / `medium` / `high` |
| `OPENROUTER_IMAGE_MODEL` | `openai/gpt-image-2` | Can also be changed per browser from the app's "Image model" menu |
| `HOST` / `PORT` | `127.0.0.1` / `8787` | |

`npm run build && npm start` serves the built app and the API together on port 8787.

## Using it

- **Headlines → Generate.** Pick a tone: neutral, corp spin, street, or tabloid. If you regenerate a headline you've already written copy for, that copy is kept.
- **Click any text on the sheet to edit it.** For article bodies, Enter adds a new line, a blank line starts a new paragraph, and Cmd/Ctrl+Enter or clicking away saves.
- **Hover a story** to change its priority (lead / major / minor), section, or order, to add an image slot, or to delete it. Stories that don't fit the template show up as headline-only briefs.
- **Hover an image** to regenerate it, edit its prompt, upload your own, or remove it. Images get a treatment to match the style: a purple/pink/cyan duotone with scanlines for Neon HUD, red tritone for Redline.
- **Styles:** Neon HUD (dark AR news-feed overlay) and Redline (hard red/black/white blocks with big story numbers). Both are dark, ink-heavy designs: best for screens and VTTs, or printing with backgrounds on.
- **Output:** *Print / PDF* (US Letter or A4, one page) and *Export PNG* (2x, for VTT handouts). Editing guides and placeholders are left out of both. A warning appears if your copy runs off the page.
- Sheets autosave in the browser. *Save JSON* / *Load JSON* keep them as files. Images live in `data/images/`.

## Layout

- `server/`: Hono API. `text.ts` (text model, structured output, reply validation), `prompts.ts`, `normalize.ts` (exactly one lead, at most 2 image prompts), `openrouter.ts` (Image API and image storage).
- `src/layout/assign.ts`: fills each template's lead, major and minor slots in priority order.
- `src/templates/*.tsx` + `src/styles/*.css`: the two styles.
- `src/image/halftone.ts`: canvas print treatments.

`npm test` runs the layout and normalisation tests. `npm run typecheck` runs the type checker.
