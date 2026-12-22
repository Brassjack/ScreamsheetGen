# CPRED Tools

Tools for running Cyberpunk RED games. Each tool lives in its own directory with its own README and dependencies.

| Tool | Description |
|---|---|
| [screamsheet](screamsheet/) | Turn a few headlines into a laid-out Night City screamsheet (AI-assisted copy and images, print/PNG export) |

## Running

```bash
make tools         # run everything and open each tool in the browser
make mapmaker      # http://localhost:5174
make screamsheet   # http://localhost:5173
```

This installs dependencies when needed and creates `.env` from the example if it's missing. Add your `OPENROUTER_API_KEY` there.
