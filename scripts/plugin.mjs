import { build } from "esbuild";
import { mkdirSync, copyFileSync } from "node:fs";
const base = "plugins/ecopulse";
mkdirSync(`${base}/ui`, { recursive: true });
copyFileSync("ui/dashboard.html", `${base}/ui/dashboard.html`);
await build({
  entryPoints: ["src/cli.ts"],
  platform: "node",
  target: "node24",
  format: "esm",
  bundle: true,
  outfile: `${base}/dist/cli.mjs`,
  legalComments: "eof",
});
