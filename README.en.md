# EcoPulse

Local usage reports and environmental scenarios for Claude Code and Codex. Counts are observed in local logs; energy, water and carbon are **illustrative estimates**, never provider measurements. Unknown models use an explicit medium proxy. No cloud service, inference or API key is required by the CLI.

![Actual Codex session, cumulative estimates](docs/media/ecopulse.gif)

## Quick start · Node.js 24 or 26

```sh
npm install -g --ignore-scripts https://github.com/Samuel-Kepler/llm-eco-footprint-mcp/releases/download/v0.4.2/llm-eco-footprint-mcp-0.4.2.tgz
ecopulse dashboard
```

For the prebuilt plugins follow the [Codex](README.md#codex) or [Claude Code](README.md#claude-code) commands. In Codex, review the Stop hook via `/hooks` after updating. The card describes the entire session, not the last prompt.

## From source

With Node.js 24 or 26, run `npm ci --ignore-scripts`, `npm run build`, then `npm run eco -- report`, `npm run eco -- watch --agent codex` or `npm run eco -- dashboard`. The offline dashboard exports a PNG. `--project` filters results by current directory; without filters all available projects are included. Outputs are in Portuguese. The original MCP remains available via `npm start`.

The build creates the local plugin package. From the repository root, use `claude plugin marketplace add .` then `claude plugin install ecopulse@samuel-local`, or `codex plugin marketplace add .` then `codex plugin add ecopulse@samuel-local`. Restart the client, review hook permissions and select the eco skill. A Stop hook can save an aggregate if the host exposes a compatible transcript. The standalone watch command works without a hook.

The index stores counts, timestamps, sanitized model names and pseudonymous IDs under `~/.ecopulse` (`ECOPULSE_HOME`). No prompts are saved there. Remove the index to clear it. Share only the reviewed PNG, never session logs or the SQLite file. See [method and assumptions](README.md#premissas-e-fontes). Cache comparisons are counterfactual; energy factors are heuristics. Missing or duplicated log records can affect totals.
