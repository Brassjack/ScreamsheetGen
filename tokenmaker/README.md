# Token Maker (Cyberpunk RED)

Describe a character and get portraits in one fixed house style, then a matching token for your VTT. A text model can fill in the blanks and plans a different pose and lighting for each picture. An image model draws them, you pick one, optionally change it with plain-language instructions, and download the picture and the token.

## Setup

```bash
make tokenmaker        # from the repo root: installs, creates .env, runs on http://localhost:5175
```

Add your `OPENROUTER_API_KEY` to `tokenmaker/.env` (the same key as the other tools). The API runs on 127.0.0.1:8789.

| Variable | Default | |
|---|---|---|
| `OPENROUTER_API_KEY` | none | Used for both text and images |
| `OPENROUTER_TEXT_MODEL` | `anthropic/claude-opus-5.5` | Fills blanks and writes the takes. Must support structured outputs |
| `OPENROUTER_TEXT_EFFORT` | unset | Optional reasoning effort: `low` / `medium` / `high` |
| `HOST` / `PORT` | `127.0.0.1` / `8789` | |

## Using it

1. **Describe the character.** Only the description is required. **Surprise me** fills in whatever is blank and never replaces what you typed.
2. **Make 1, 2 or 4 pictures** and click one to pick it. Failed pictures can be retried one at a time.
3. **Tweak it**, e.g. "swap the hat for a green beanie". Each change makes a new version, and you can go back to any of them.
4. **Set up the token.** Drag to move, zoom, pick a circle, hex or square and a ring colour. The small preview is about one square of a 20×15 map. This happens in the browser and costs nothing.

Files are saved as `<name>-portrait.png` (about 1232 × 1536) and `<name>-token.png` (512 × 512, transparent).

A picture costs about $0.045 and a change about $0.04 (measured December 2026), plus a little for the text model. The header shows what the current character's pictures have cost.

The current character autosaves in the browser. Pictures live in `data/images/` and are never deleted automatically.

## The house style

Everything about the look lives in `style/`, so every picture matches:

- `house.json`: the art, lighting, world and background wording, the image model and quality, and the token ring.
- `refs/`: reference pictures sent with every new picture. The prompt tells the model to copy their style, not their people.

To change the look, edit those files and raise `version`. Each picture's filename records the style version that made it (`…-s1.png`).

The references add about $0.018 a picture. Set `sendReferences` to `false` to rely on the wording alone: cheaper, but the style may drift more.

## Cyberpunk gear

Image models don't reliably know the game's terms: "mantis blades" alone gave arms that ended in blades. `style/gear.json` is a glossary of about 180 terms that fixes this: cyberware, weapons, armour, gear, gangs and other groups, fashion and places. When a character or a tweak mentions one, its description goes into the prompt. If several terms overlap, the longest wins, so "popup shotgun" isn't also a shotgun. `style/roles.json` does the same for the Role menu.

To add or correct an item, edit that file and restart the tool:

- `kind`: the topic, only for keeping the file tidy.
- `match`: lowercase words that trigger it. Avoid everyday words: "scavenger" would turn any street kid into an organ thief. Plurals and punctuation are handled, and "no mantis blades" is ignored.
- `looks`: what it looks like, in plain physical terms: which parts stay normal, what is added, where it attaches.
- `avoid` (optional): the mistakes to rule out.
- `source`: where the description comes from: a Core Rulebook page, 2077, or "not checked". "Look not described" means the book names it but the appearance is a guess. Not sent to the model.
- `ref` (optional): a WebP in `style/gear/` showing it drawn correctly, sent along with the prompt.

## Layout

- `server/`: Hono API. `prompt.ts` (style + character → prompt), `gear.ts` (gear glossary), `llm.ts` (takes and Surprise me), `images.ts` (storage and references), `spec.ts` (input checks), `openrouter.ts` (API client).
- `src/token.ts`: crop and shape geometry. `src/drawToken.ts`: draws the token on a canvas.
- `src/steps/`: the four UI steps. `src/state.ts`: session state.

`npm test` runs the unit tests. `npm run typecheck` runs the type checker.
