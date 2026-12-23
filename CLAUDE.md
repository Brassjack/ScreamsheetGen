# CPRED Tools

Each tool is a self-contained npm project in its own top-level directory.

## Running

- `make tools`: run every tool and open each in the browser. Ctrl+C stops them all.
- `make <tool>` (e.g. `make mapmaker`): run one tool.
- `make`: list the tools and their URLs.

## Adding a tool

The root `Makefile` picks up any top-level directory with a `package.json`, so it needs no edits. The tool must have:

- an `npm run dev` script that starts everything it needs
- a `vite.config.ts` with `port: <number>` on its own line (the Makefile reads the web URL from it)
- a committed `package-lock.json` and `.env.example`
- web and API ports no other tool uses (taken: screamsheet 5173/8787, mapmaker 5174/8788, tokenmaker 5175/8789)

Also add it to the table in the root `README.md`.
