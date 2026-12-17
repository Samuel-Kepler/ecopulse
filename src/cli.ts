#!/usr/bin/env node
import { parseArgs } from "node:util";
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { RegionEnum, CoolingSystemEnum } from "./types/index.js";
import { collect, locations, projectKey } from "./session/history.js";
import {
  select,
  summary,
  frame,
  short,
  animated,
  stopCard,
} from "./core/pulse.js";
import { dashboard } from "./dashboard.js";
const print = (s: string) => process.stdout.write(s + "\n");
const help = `EcoPulse | Estimativas locais a partir dos tokens registrados
  ecopulse report                  ultima sessao com uso registrado
  ecopulse today | week | month | all
  ecopulse watch                   atualizar a cada 5 s (Ctrl+C para sair)
  ecopulse dashboard               painel offline com simulador
  ecopulse share                   cartao sem nomes, exportavel em PNG
  ecopulse status                  JSON da statusline via stdin
  --agent claude|codex   --project (pasta atual)   --json
  --period report|today|week|month|all    --no-open   --once
  --region global|brazil|us|eu   --cooling evaporative|hybrid|closed_loop|direct_to_chip`;
async function main() {
  const { positionals, values: v } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: "boolean", short: "h" },
      json: { type: "boolean" },
      project: { type: "boolean" },
      agent: { type: "string" },
      region: { type: "string" },
      cooling: { type: "string" },
      period: { type: "string" },
      "no-open": { type: "boolean" },
      once: { type: "boolean" },
    },
  });
  const action = positionals[0] ?? "report";
  if (v.help || action === "help") return print(help);
  const periods = ["report", "today", "week", "month", "all"];
  if (
    positionals.length > 1 ||
    ![
      ...periods,
      "status",
      "hook",
      "watch",
      "dashboard",
      "share",
      "insights",
    ].includes(action)
  )
    throw Error();
  const period =
    v.period ??
    (action === "dashboard"
      ? "week"
      : periods.includes(action)
        ? action
        : "report");
  const agent = v.agent;
  if (
    (agent !== undefined && agent !== "claude" && agent !== "codex") ||
    !periods.includes(period)
  )
    throw Error();
  const region = RegionEnum.parse(v.region ?? "global"),
    cooling = CoolingSystemEnum.parse(v.cooling ?? "evaporative");
  const paths = locations();
  let showCard = false;
  let only: string | undefined;
  if (action === "status" || action === "hook") {
    if (process.stdin.isTTY) return;
    const payload = JSON.parse(readFileSync(0, "utf8"));
    only = payload?.transcript_path;
    showCard =
      payload?.hook_event_name === "Stop" &&
      !payload?.agent_id &&
      process.env.ECOPULSE_QUIET !== "1";
    if (typeof only !== "string" || !only) return;
  }
  const tty =
    process.stdout.isTTY &&
    !process.env.NO_COLOR &&
    process.env.TERM !== "dumb" &&
    process.stdout.columns >= 80;
  const watch =
    action === "watch" && !v.once && !!process.stdout.isTTY && !v.json;
  let prev = "";
  do {
    const all = collect(paths, only, agent).filter(
      (x) => !v.project || x.project === projectKey(process.cwd()),
    );
    const rows = select(all, period);
    if (action === "dashboard" || action === "share") {
      const share = action === "share";
      if (!(share ? rows : all).length) throw new Error("empty");
      const path = join(paths.home, action + ".html");
      writeFileSync(
        path,
        dashboard(all, region, cooling, share, rows.length ? period : "all"),
        { mode: 0o600 },
      );
      print(path);
      if (!v["no-open"]) {
        const cmd =
          process.platform === "win32"
            ? "explorer.exe"
            : process.platform === "darwin"
              ? "open"
              : "xdg-open";
        const child = spawn(cmd, [path], { detached: true, stdio: "ignore" });
        child.on("error", () => console.error("Abra o arquivo acima."));
        child.unref();
      }
      return;
    }
    if (rows.length === 0) {
      if (action === "status" || action === "hook") return;
      if (!prev)
        print(v.json ? "null" : "Nenhum registro de uso neste filtro.");
      prev = "empty";
    } else {
      const r = summary(rows, region, cooling);
      if (action === "hook") {
        writeFileSync(
          join(paths.home, r.agents[0] + "-last.json"),
          JSON.stringify({ ...r, estimated: true, at: rows[0].at }),
          { mode: 0o600 },
        );
        if (showCard && r.agents[0] === "codex")
          print(JSON.stringify({ systemMessage: stopCard(r) }));
        return;
      }
      if (action === "status") return print(short(r));
      if (v.json) return print(JSON.stringify({ ...r, estimated: true }));
      const signature = JSON.stringify(r);
      if (signature !== prev) {
        if (tty && watch) process.stdout.write("\x1b[2J\x1b[H");
        if (
          tty &&
          !v.once &&
          !process.env.ECOPULSE_REDUCED_MOTION &&
          process.stdout.rows > 15 &&
          animated(r, 1)
            .split("\n")
            .slice(0, 11)
            .every(
              (line) =>
                line.replace(/\x1b\[[0-9;]*m/g, "").length <
                process.stdout.columns,
            )
        ) {
          for (let i = 0; i < 12; i++) {
            process.stdout.write(
              animated(r, i / 12)
                .split("\n")
                .slice(0, 11)
                .join("\n") + "\x1b[0m\x1b[10A\r",
            );
            await wait(48);
          }
        }
        print(tty ? animated(r, 1) : frame(r, 1));
        prev = signature;
      }
    }
    if (watch) await wait(5000);
  } while (watch);
}
main().catch((e) => {
  if (["status", "hook"].includes(process.argv[2])) return;
  console.error(
    e.message === "empty"
      ? "Sem registros no periodo escolhido."
      : "Nao foi possivel gerar o relatorio. Confira as opcoes e as permissoes locais. Use ecopulse --help.",
  );
  process.exitCode = 1;
});
