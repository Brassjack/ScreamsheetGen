# Token Maker: Design

Date: 2026-12-23
Status: implemented 2026-12-23

## Purpose

A local web tool in `tokenmaker/` that turns a character description into a portrait and a matching VTT token for Cyberpunk RED. Style matters most: every character must look like part of the same set. High resolution doesn't matter.

## Decisions

| Topic | Decision |
|---|---|
| Style | One locked house style, "Inked animation", kept in `style/` and shared by every picture. Not selectable in the app |
| Image model | `openai/gpt-image-2.6-flare` at quality `low` through OpenRouter, for new pictures and edits |
| Style references | 3 pictures from the style trial, sent with every new picture. Not sent with edits, where the picture itself carries the style |
| Token | Cropped from the chosen portrait in the browser, so it always matches and costs nothing. Portrait in a ring, not a top-down figure |
| Batch | 1, 2 (default) or 4 pictures, to keep costs down |
| Structure | Its own app on 5175/8789, same stack as mapmaker. The OpenRouter client is copied, not shared |

## Style trial

23 test pictures over 4 rounds, about $0.62:

1. Four renderings of the brief (semi-realistic but stylised, neon, Cyberpunk RED, gritty) came out too similar. Inked was the favourite.
2. Eight wildcards. Euro comic and Painted animation were the favourites.
3. Three mixes of those favourites. Heavy ink neon was dropped because it was hard to read as a token.
4. Euro comic at night against Inked animation, on a Maelstrom ganger and a street kid. **Inked animation won**: clearer at token size, and more expressive.

Two changes were made when locking it: more grime and hatching, and neon colours and settings that vary by character.

## Findings

- Wording alone holds the style well. References add about $0.018 a picture and are kept for consistency. `sendReferences` turns them off.
- Edit prompts must not repeat the lighting, world or background rules: the model then repaints the scene.
- The character's name is left out of image prompts, because image models tend to write it on the picture.

## Gear glossary

Image models don't know Cyberpunk terms: "mantis blades" alone produced arms that ended in blades. `style/gear.json` describes 183 terms in plain physical words, and code adds the matching ones to the prompt. `style/roles.json` does the same for roles.

- A written description fixed mantis blades by itself. An approved reference picture (`ref`) is only for shapes that still come out wrong; mantis blades have one.
- Entries were checked against the Core Rulebook. Each `source` gives the page, or says that the look is from 2077, a guess, or not checked.
- Not built, unless the glossary proves too little: showing recognised terms in the form, adding terms from the page, and an automatic check of each picture.

## Out of scope

- Choosing between styles, uploading photos, top-down figures, a saved character library.
- Recraft V4 Styles, Krea 2 and custom-trained styles. Worth another look only if the style drifts.
- Code shared between tools. This is the third tool with its own OpenRouter client, so extracting it is a sensible separate change.
