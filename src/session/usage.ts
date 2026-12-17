import { isSafeModelName, MAX_TOTAL_TOKENS } from "../types/index.js";
import type { UsageEntry } from "./claudeCodeLogs.js";
export type Agent = "claude" | "codex";
export type Row = UsageEntry & { at: number };
const name = (value: unknown) =>
  typeof value === "string" &&
  isSafeModelName(value) &&
  !Object.hasOwn(Object.prototype, value)
    ? value
    : "desconhecido";
export function parseSession(agent: Agent, raw: string): Row[];
export function parseSession<T>(
  agent: Agent,
  raw: string,
  mapRow: (row: Row, cwd: unknown) => T,
): T[];
export function parseSession<T>(
  agent: Agent,
  raw: string,
  mapRow?: (row: Row, cwd: unknown) => T,
): (Row | T)[] {
  const rows: (Row | T)[] = [];
  const seen = new Set<string>();
  let codexCwd: unknown;
  let model = "desconhecido",
    previous = [0, 0, 0, 0];
  for (const line of raw.split("\n")) {
    let event;
    try {
      event = JSON.parse(line);
    } catch {
      continue;
    }
    if (!event || typeof event !== "object") continue;
    const p = event.payload;
    if (agent === "codex" && event.type === "session_meta") {
      codexCwd = p?.cwd;
      continue;
    }
    if (agent === "codex" && event.type === "turn_context") {
      model = name(p?.model);
      continue;
    }
    const claude = agent === "claude";
    const usage = claude
      ? event.type === "assistant" && event.message?.usage
      : event.type === "event_msg" &&
        p?.type === "token_count" &&
        p.info?.total_token_usage;
    if (!usage) continue;
    const values = [
      usage.input_tokens ?? 0,
      usage.output_tokens ?? 0,
      (claude ? usage.cache_read_input_tokens : usage.cached_input_tokens) ?? 0,
      (claude
        ? usage.cache_creation_input_tokens
        : usage.cache_write_input_tokens) ?? 0,
    ];
    if (
      values.some(
        (n) => !Number.isSafeInteger(n) || n < 0 || n > MAX_TOTAL_TOKENS,
      )
    )
      continue;
    let [input, output, cache, write] = values;
    if (!claude) {
      // Codex includes cached input and reasoning output in the two totals.
      if (values.some((v, i) => v < previous[i]) || cache + write > input)
        continue;
      [input, output, cache, write] = values.map((v, i) => v - previous[i]);
      if (input < cache + write) continue;
      previous = values;
      input -= cache + write;
    }
    if (typeof event.timestamp !== "string") continue;
    const at = Date.parse(event.timestamp);
    if (!Number.isFinite(at)) continue;
    if (claude) {
      const id = event.message.id;
      if (typeof id === "string") {
        if (seen.has(id)) continue;
        seen.add(id);
      }
      model = name(event.message.model);
    }
    if (input + output + cache + write > 0) {
      const row: Row = {
        at,
        model,
        input_tokens: input,
        output_tokens: output,
        cache_read_tokens: cache,
        cache_write_tokens: write,
      };
      rows.push(mapRow ? mapRow(row, claude ? event.cwd : codexCwd) : row);
    }
  }
  return rows;
}
