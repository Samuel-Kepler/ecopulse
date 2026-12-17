import type { Observation } from "../session/history.js";
import type { Region, CoolingSystem, Range } from "../types/index.js";
import { report } from "./report.js";
import { BOTTLE_VOLUME_L, LED_BULB_POWER_W } from "../math/benchmarks.js";
export function select(rows: Observation[], period: string, now = new Date()) {
  if (period === "all") return rows;
  if (!["today", "week", "month"].includes(period))
    return rows.filter((r) => r.session === rows[0]?.session);
  const day = new Date(now);
  day.setHours(0, 0, 0, 0);
  day.setDate(
    day.getDate() - (period === "today" ? 0 : period === "week" ? 6 : 29),
  );
  return rows.filter((r) => r.at >= +day && r.at <= +now);
}
export function summary(
  rows: Observation[],
  region: Region,
  cooling: CoolingSystem,
) {
  return {
    ...report(rows, region, cooling),
    sessions: new Set(rows.map((r) => r.session)).size,
    agents: [...new Set(rows.map((r) => r.agent))],
  };
}
export type Summary = ReturnType<typeof summary>;
const fmt = (n: number) =>
  n.toLocaleString("pt-BR", { maximumSignificantDigits: 4 });
const span = (r: Range, u: string) =>
  `~${fmt(r.central)} ${u}  [${fmt(r.min)} - ${fmt(r.max)}]`;
export function short(r: Summary) {
  return `EcoPulse | ${span(r.water, "mL")} | ~${fmt(r.energy.central)} Wh | ~${fmt(r.carbon.central)} g CO2e${r.fallback ? " *medium" : ""}`;
}
export function frame(r: Summary, p: number) {
  const bottles = r.water.central / (BOTTLE_VOLUME_L * 1000);
  const units = Math.max(1, Math.ceil(bottles));
  const height = Math.round(((p * bottles) / units) * 7);
  const rows = [
    p < 1 ? "    .   " : "    ____",
    "   |    |",
    " /        \\",
    ...Array.from(
      { length: 7 },
      (_, i) =>
        " |" +
        (i < 7 - height
          ? "        "
          : i === 7 - height
            ? "~~~~~~~~"
            : "########") +
        "|",
    ),
    " +--------+",
  ];
  const labels = [
    "ECOPULSE  /  " + r.agents.join(" + "),
    `${r.sessions} ${r.sessions === 1 ? "sessao" : "sessoes"}  |  ${r.tokens.toLocaleString("pt-BR")} tokens`,
    "",
    span(r.water, "mL"),
    span(r.energy, "Wh"),
    span(r.carbon, "g CO2e"),
    "",
    `Local ~${fmt(r.direct)} mL + rede ~${fmt(r.indirect)} mL`,
    `~${fmt(bottles)} garrafas de 500 mL (escala: ${units})`,
    `~${fmt(r.energy.central / LED_BULB_POWER_W)} h de LED de ${LED_BULB_POWER_W} W`,
  ];
  return (
    rows.map((s, i) => s.padEnd(15) + (labels[i] || "")).join("\n") +
    `\nEstimativa, nao medicao | ${r.region} / ${r.cooling_system}${r.fallback ? " | perfil medium por aproximacao" : ""}\n${fmt(r.cache * 100)}% de cache | Sem reuso: ~${fmt(r.withoutCacheWh)} Wh (simulacao)\n${r.insight}`
  );
}
