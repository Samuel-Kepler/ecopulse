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
export function stopCard(r: Summary) {
  const level = Math.min(
    3,
    Math.ceil((3 * r.water.central) / (1000 * BOTTLE_VOLUME_L)),
  );
  const row = (n: number) => (level >= n ? "│≈≈≈│" : "│   │");
  const estimate = (value: number) =>
    value > 0 && value < 0.01
      ? "<0,01"
      : "≈" + value.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
  // Codex 0.178: “Hook · ” na primeira linha, duas colunas nas demais.
  return [
    `╭───╮  EcoPulse · ${r.tokens.toLocaleString("pt-BR")} tokens`,
    `${row(3)}  💧 ${estimate(r.water.central)} mL`,
    `${row(2)}  ⚡ ${estimate(r.energy.central)} Wh`,
    `${row(1)}  🌱 ${estimate(r.carbon.central)} g CO₂e`,
    `╰───╯  ${fmt(r.cache * 100)}% cache`,
  ].join("\n     ");
}
export function short(r: Summary) {
  return `EcoPulse | ${span(r.water, "mL")} | ~${fmt(r.energy.central)} Wh | ~${fmt(r.carbon.central)} g CO2e${r.fallback ? " *medium" : ""}`;
}
// Visual only (TTY interativo): cores por metrica e barras animadas pelo progresso p.
// O comprimento da barra e uma escala de log decorativa, nao uma medicao.
const C = {
  water: "\x1b[36m",
  energy: "\x1b[33m",
  carbon: "\x1b[32m",
  brand: "\x1b[1;35m",
  dim: "\x1b[2m",
  off: "\x1b[0m",
};
const bar = (p: number, central: number, width = 12) => {
  const level = Math.min(1, Math.log10(1 + Math.max(0, central)) / 3);
  const on = Math.round(Math.min(1, Math.max(0, p)) * level * width);
  return `[${"=".repeat(on)}${".".repeat(width - on)}]`;
};
export function animated(r: Summary, p: number) {
  const meters: Record<number, [string, number]> = {
    3: [C.water, r.water.central],
    4: [C.energy, r.energy.central],
    5: [C.carbon, r.carbon.central],
  };
  return frame(r, p)
    .split("\n")
    .map((line, i) => {
      const glass = C.water + line.slice(0, 15) + C.off;
      const label = line.slice(15);
      if (i === 0) return glass + C.brand + "(~) " + label + C.off;
      const m = meters[i];
      if (m) return glass + m[0] + label + " " + bar(p, m[1]) + C.off;
      if (i < 11) return glass + label;
      return C.dim + line + C.off;
    })
    .join("\n");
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
