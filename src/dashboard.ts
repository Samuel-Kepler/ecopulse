import { readFileSync } from "node:fs";
import type { Observation } from "./session/history.js";
import { select, summary } from "./core/pulse.js";
import { REGION_PRESETS, WUE_ONSITE, PUE } from "./math/benchmarks.js";
import type { Region, CoolingSystem } from "./types/index.js";

export function dashboard(
  rows: Observation[],
  region: Region,
  cooling: CoolingSystem,
  share: boolean,
  period = "week",
) {
  const projects = [...new Set(rows.map((r) => r.project))].sort();
  const sources = share ? ["all"] : ["all", "claude", "codex"];
  const views: Record<string, unknown> = {};
  for (const source of sources) {
    const pool = rows.filter((r) => source === "all" || r.agent === source);
    for (const key of share
      ? [period]
      : ["report", "today", "week", "month", "all"]) {
      const slice = select(pool, key);
      if (!slice.length) continue;
      const s = summary(slice, region, cooling);
      const by: Record<string, Record<string, number>> = {};
      if (!share) {
        for (const row of slice) {
          const date = new Date(row.at).toLocaleDateString("sv-SE");
          for (const [kind, id] of [
            ["date", date],
            ["model", row.model],
            ["project", "Projeto " + (1 + projects.indexOf(row.project))],
          ]) {
            const group = (by[kind] ??= Object.create(null));
            group[id] =
              (group[id] || 0) +
              row.input_tokens +
              row.output_tokens +
              row.cache_read_tokens +
              row.cache_write_tokens;
          }
        }
      }
      views[source + key] = {
        ...s,
        models: undefined,
        totals: undefined,
        by,
        first: new Date(slice.at(-1)!.at).toLocaleDateString("pt-BR"),
        last: new Date(slice[0].at).toLocaleDateString("pt-BR"),
      };
    }
  }
  const data = {
    views,
    region,
    cooling,
    share,
    period,
    regions: REGION_PRESETS,
    wue: WUE_ONSITE,
    pue: PUE.central,
  };
  return readFileSync(
    new URL("../ui/dashboard.html", import.meta.url),
    "utf8",
  ).replace("/*DATA*/", () => JSON.stringify(data).replace(/</g, "\\u003c"));
}
