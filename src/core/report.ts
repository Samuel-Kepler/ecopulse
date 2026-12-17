import {
  addRanges,
  buildFootprintResult,
  calculateEquivalences,
} from "../math/calculator.js";
import {
  formatCarbon,
  formatEnergy,
  formatEquivalences,
  formatRange,
  formatWater,
} from "../math/format.js";
import type {
  SessionUsageResult,
  UsageEntry,
} from "../session/claudeCodeLogs.js";
import { resolveModelFamily } from "../profiles/models.js";
import { mapRange } from "../math/calculator.js";
import type { CoolingSystem, Range, Region } from "../types/index.js";

/**
 * Monta a saida da Tool 4 a partir do uso ja lido dos logs. Funcao pura
 * (nenhum I/O), extraida para ser testavel sem depender do McpServer.
 */
export function buildAnalyzeSessionOutput(
  usage: SessionUsageResult,
  args: { cooling_system: CoolingSystem; region: Region },
) {
  const perModelResults: Record<string, unknown> = Object.create(null);
  let totalTiKwh: Range = { min: 0, central: 0, max: 0 };
  let totalKwh: Range = { min: 0, central: 0, max: 0 };
  let totalOnsiteL: Range = { min: 0, central: 0, max: 0 };
  let totalOffsiteL: Range = { min: 0, central: 0, max: 0 };
  let totalWaterL: Range = { min: 0, central: 0, max: 0 };
  let totalCarbonG: Range = { min: 0, central: 0, max: 0 };

  for (const [model, entry] of Object.entries(usage.entries_by_model)) {
    const modelResult = buildFootprintResult({
      inputTokens: entry.input_tokens,
      outputTokens: entry.output_tokens,
      cacheReadTokens: entry.cache_read_tokens,
      cacheWriteTokens: entry.cache_write_tokens,
      model,
      coolingSystem: args.cooling_system,
      region: args.region,
      includeOffsiteWater: true,
    });

    perModelResults[model] = {
      tokens: entry,
      familia_modelo: modelResult.premissas.familia_modelo,
      energia_total_kwh: modelResult.energia.total_kwh,
      agua_total_l: modelResult.agua.total_l,
      carbono_g: modelResult.carbono.co2e_g,
      equivalencias: modelResult.equivalencias,
      formatado: {
        energia_total: modelResult.formatado.energia.total,
        agua_total: modelResult.formatado.agua.total,
        carbono: modelResult.formatado.carbono.co2e,
        equivalencias: modelResult.formatado.equivalencias,
      },
    };

    totalTiKwh = addRanges(totalTiKwh, modelResult.energia.ti_kwh);
    totalKwh = addRanges(totalKwh, modelResult.energia.total_kwh);
    totalOnsiteL = addRanges(totalOnsiteL, modelResult.agua.onsite_l);
    totalOffsiteL = addRanges(totalOffsiteL, modelResult.agua.offsite_l);
    totalWaterL = addRanges(totalWaterL, modelResult.agua.total_l);
    totalCarbonG = addRanges(totalCarbonG, modelResult.carbono.co2e_g);
  }

  // Equivalencias agregadas: recalculadas sobre os totais somados (nao e a
  // soma das equivalencias por modelo, pois a equivalencia em si nao e
  // aditiva — depende so da agua/energia totais, ja aditivas).
  const totalEquivalences = calculateEquivalences(
    totalWaterL.central,
    totalKwh.central,
  );

  return {
    sessoes_lidas: usage.sessions_read,
    linhas_malformadas_ignoradas: usage.malformed_lines_ignored,
    mensagens_deduplicadas: usage.messages_deduplicated,
    tokens_totais: usage.totals,
    relatorio_por_modelo: perModelResults,
    relatorio_agregado: {
      energia: { ti_kwh: totalTiKwh, total_kwh: totalKwh },
      agua: {
        onsite_l: totalOnsiteL,
        offsite_l: totalOffsiteL,
        total_l: totalWaterL,
      },
      carbono: { co2e_g: totalCarbonG },
      equivalencias: totalEquivalences,
      formatado: {
        energia: {
          ti: formatRange(totalTiKwh, formatEnergy),
          total: formatRange(totalKwh, formatEnergy),
        },
        agua: {
          onsite: formatRange(totalOnsiteL, formatWater),
          offsite: formatRange(totalOffsiteL, formatWater),
          total: formatRange(totalWaterL, formatWater),
        },
        carbono: { co2e: formatRange(totalCarbonG, formatCarbon) },
        equivalencias: formatEquivalences(totalEquivalences),
      },
    },
  };
}

export function report(
  rows: UsageEntry[],
  region: Region,
  cooling_system: CoolingSystem,
) {
  const blank = (model: string): UsageEntry => ({
    model,
    input_tokens: 0,
    output_tokens: 0,
    cache_read_tokens: 0,
    cache_write_tokens: 0,
  });
  const totals = blank("total"),
    entries: Record<string, UsageEntry> = Object.create(null);
  for (const row of rows) {
    const entry = (entries[row.model] ??= blank(row.model));
    for (const key of [
      "input_tokens",
      "output_tokens",
      "cache_read_tokens",
      "cache_write_tokens",
    ] as const) {
      entry[key] += row[key];
      totals[key] += row[key];
    }
  }
  const aggregate = buildAnalyzeSessionOutput(
    {
      totals,
      entries_by_model: entries,
      sessions_read: [],
      malformed_lines_ignored: 0,
      messages_deduplicated: 0,
    },
    { region, cooling_system },
  ).relatorio_agregado;
  const input =
    totals.input_tokens + totals.cache_read_tokens + totals.cache_write_tokens;
  const cache = input ? totals.cache_read_tokens / input : 0;
  const insight =
    cache > 0.5
      ? "Preserve o contexto comum entre pedidos."
      : input > totals.output_tokens * 10
        ? "A entrada domina o volume. Restrinja arquivos e logs ao trecho relevante."
        : "Para tarefas simples, compare uma familia menor antes de trocar de modelo.";
  const withoutCacheWh = Object.values(entries).reduce(
    (acc, e) =>
      acc +
      1000 *
        buildFootprintResult({
          model: e.model,
          inputTokens: e.input_tokens + e.cache_read_tokens,
          outputTokens: e.output_tokens,
          cacheReadTokens: 0,
          cacheWriteTokens: e.cache_write_tokens,
          region,
          coolingSystem: cooling_system,
          includeOffsiteWater: true,
        }).energia.total_kwh.central,
    0,
  );
  return {
    region,
    cooling_system,
    withoutCacheWh,
    tokens: input + totals.output_tokens,
    cache,
    insight,
    totals,
    models: Object.keys(entries),
    fallback: Object.keys(entries).some(
      (m) => resolveModelFamily(m).fallback_used,
    ),
    water: mapRange(aggregate.agua.total_l, (l) => l * 1000),
    direct: aggregate.agua.onsite_l.central * 1000,
    indirect: aggregate.agua.offsite_l.central * 1000,
    energy: mapRange(aggregate.energia.total_kwh, (k) => k * 1000),
    carbon: aggregate.carbono.co2e_g,
  };
}
