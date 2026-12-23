# CPRED Tools

Tools for running Cyberpunk RED games. Each tool lives in its own directory with its own README and dependencies.

| Tool | Description |
|---|---|
| [screamsheet](screamsheet/) | Turn a few headlines into a laid-out Night City screamsheet (AI-assisted copy and images, print/PNG export) |
| [mapmaker](mapmaker/) | Describe a location and get 4 painted top-down battle maps for a 2 m grid to pick from, with plain-language edits and PNG download |
| [tokenmaker](tokenmaker/) | Describe a character and get portraits in one locked house style, with plain-language edits and a matching round, hex or square VTT token |

## Running

```bash
make tools         # run everything and open each tool in the browser
make mapmaker      # http://localhost:5174
make screamsheet   # http://localhost:5173
make tokenmaker    # http://localhost:5175
```

This installs dependencies when needed and creates `.env` from the example if it's missing. Add your `OPENROUTER_API_KEY` there.
