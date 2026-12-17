import { expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { parseSession } from "../src/session/usage.js";
const data = readFileSync("tests/fixtures/codex.jsonl", "utf8");
test("Codex: deltas por dia, sem repetir cache, raciocinio ou snapshots", () => {
  const rows = parseSession("codex", data);
  expect(rows).toHaveLength(2);
  expect(rows[1]).toMatchObject({
    input_tokens: 220,
    cache_read_tokens: 80,
    output_tokens: 45,
  });
  expect(JSON.stringify(rows)).not.toContain("SECRET");
});
import { report } from "../src/core/report.js";
test("mesmo motor, perfil substituto explicito e impacto separado", () => {
  const r = report(parseSession("codex", data), "brazil", "evaporative");
  expect(r.tokens).toBe(455);
  expect(r.fallback).toBe(true);
  expect(r.water.central).toBeCloseTo(r.direct + r.indirect, 8);
  expect(r.water.min).toBeLessThan(r.water.max);
});
test("Claude: ignora repeticao e contagens invalidas", () => {
  const line = JSON.stringify({
    type: "assistant",
    timestamp: "2026-01-01",
    message: { id: "a", model: "__proto__", usage: { input_tokens: 9 } },
  });
  expect(
    parseSession("claude", [line, line, line.replace(":9", ":-9")].join("\n")),
  ).toMatchObject([{ model: "desconhecido", input_tokens: 9 }]);
});
test("Claude: ignora timestamps não textuais sem abortar o histórico", () => {
  const raw = [{ toString: null }, 0, "2026-01-01T00:00:00Z"]
    .map((timestamp, i) =>
      JSON.stringify({
        type: "assistant",
        timestamp,
        message: { id: String(i), usage: { input_tokens: i + 1 } },
      }),
    )
    .join("\n");
  expect(parseSession("claude", raw)).toMatchObject([
    { at: Date.parse("2026-01-01T00:00:00Z"), input_tokens: 3 },
  ]);
});
test.each(["inválido", { toString: null }])(
  "Claude: timestamp inválido (%j) não consome o ID da mensagem",
  (invalidTimestamp: unknown) => {
    const entry = {
      type: "assistant",
      message: { id: "same-id", usage: { input_tokens: 9 } },
    };
    const timestamp = "2026-01-01T00:00:00Z";
    const raw = [invalidTimestamp, timestamp]
      .map((value) => JSON.stringify({ ...entry, timestamp: value }))
      .join("\n");
    expect(parseSession("claude", raw)).toMatchObject([
      { at: Date.parse(timestamp), input_tokens: 9 },
    ]);
  },
);
import { collect, projectKey } from "../src/session/history.js";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import { tmpdir } from "node:os";
import { DatabaseSync } from "node:sqlite";
test("chave do projeto preserva segmentos e só ignora maiúsculas no Windows", () => {
  const root = resolve("work");
  const dashed = join(root, "a-b");
  expect(projectKey(dashed)).not.toBe(projectKey(join(root, "a", "b")));
  expect(projectKey(`${root}${sep}other${sep}..${sep}a-b${sep}`)).toBe(
    projectKey(dashed),
  );
  const upper = projectKey(join(root, "A-B"));
  if (process.platform === "win32") expect(upper).toBe(projectKey(dashed));
  else expect(upper).not.toBe(projectKey(dashed));
});
test("--project usa session_meta do Codex e cwd de cada uso do Claude", () => {
  const root = mkdtempSync(join(tmpdir(), "pulse-project-"));
  try {
    const dashed = join(root, "a-b");
    const nested = join(root, "a", "b");
    const sessions = join(root, "sessions");
    const projectDir = join(root, "projects", dashed.replace(/[\\/:]/g, "-"));
    for (const dir of [dashed, nested, sessions, projectDir])
      mkdirSync(dir, { recursive: true });
    const cwdVariant = `${dashed}${sep}other${sep}..${sep}`;
    const meta = (cwd: string) =>
      JSON.stringify({ type: "session_meta", payload: { cwd } });
    writeFileSync(
      join(sessions, "known.jsonl"),
      `${meta(cwdVariant)}\n${data}`,
    );
    writeFileSync(join(sessions, "unknown.jsonl"), `${meta("a-b")}\n${data}`);
    writeFileSync(
      join(projectDir, "mixed.jsonl"),
      [cwdVariant, nested, undefined, "a-b"]
        .map((cwd, i) =>
          JSON.stringify({
            type: "assistant",
            cwd,
            timestamp: "2026-01-01",
            message: { id: String(i), usage: { input_tokens: i + 1 } },
          }),
        )
        .join("\n"),
    );
    const run = (cwd: string, ...args: string[]) => {
      const res = spawnSync(
        process.execPath,
        [
          "--import",
          import.meta.resolve("tsx"),
          resolve("src/cli.ts"),
          "all",
          "--json",
          ...args,
        ],
        {
          cwd,
          encoding: "utf8",
          env: {
            ...process.env,
            CODEX_HOME: root,
            CLAUDE_CONFIG_DIR: root,
            ECOPULSE_HOME: root,
          },
        },
      );
      expect(res.status, res.stderr).toBe(0);
      return JSON.parse(res.stdout).tokens;
    };
    expect(run(dashed, "--project")).toBe(456);
    expect(run(nested, "--project")).toBe(2);
    expect(run(dashed)).toBe(920);
    const cache = readFileSync(join(root, "history.sqlite"));
    expect(cache.includes(root)).toBe(false);
    expect(cache.includes(JSON.stringify(root).slice(1, -1))).toBe(false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
test("historico privado e idempotente: restringe arquivo e atualiza cache", () => {
  const root = mkdtempSync(join(tmpdir(), "pulse-"));
  try {
    const dir = join(root, "sessions");
    mkdirSync(dir);
    const file = join(dir, "rollout-demo.jsonl");
    writeFileSync(file, data);
    const config = { codex: dir, claude: join(root, "none"), home: root };
    expect(collect(config)).toHaveLength(2);
    expect(collect(config)).toHaveLength(2);
    const db = new DatabaseSync(join(root, "history.sqlite"));
    try {
      db.exec(
        "UPDATE sessions SET stamp='v1:' || substr(stamp, 4), payload='[]'",
      );
    } finally {
      db.close();
    }
    expect(collect(config)).toHaveLength(2);
    expect(collect(config, join(root, "outside.jsonl"))).toHaveLength(0);
    expect(readFileSync(join(root, "history.sqlite")).includes("SECRET")).toBe(
      false,
    );
    writeFileSync(file, "");
    expect(collect(config)).toHaveLength(0);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
import { select, summary, frame } from "../src/core/pulse.js";
test("ultima sessao e faixa na saida estatica, sem ANSI ou ids", () => {
  const rows = parseSession("codex", data)
    .reverse()
    .map((row, i) => ({
      ...row,
      session: "secret" + i,
      project: "local",
      agent: "codex" as const,
    }));
  const picked = select(rows, "report");
  expect(picked).toHaveLength(1);
  const r = summary(picked, "brazil", "evaporative");
  expect(r.sessions).toBe(1);
  expect(r.tokens).toBe(345);
  expect(frame(r, 1)).toMatch(/mL/);
  expect(frame(r, 1)).not.toContain("secret");
  expect(frame(r, 0.4)).not.toBe(frame(r, 1));
});
import { dashboard } from "../src/dashboard.js";
test("painel offline e cartao nao revelam origem ou caminhos", () => {
  const rows = parseSession("codex", data).map((row) => ({
    ...row,
    session: "secret_path",
    project: "secret_project",
    agent: "codex" as const,
  }));
  const html = dashboard(rows, "brazil", "evaporative", false);
  expect(html).not.toMatch(/secret_|https?:\/\//);
  expect(html).toContain("download");
  expect(html).toContain("EcoPulse");
  expect(dashboard(rows, "brazil", "evaporative", true)).not.toContain(
    "gpt-6.2-sol",
  );
});
import { spawnSync } from "node:child_process";
test("CLI e statusline usam somente a sessao autorizada, sem ANSI em pipes", () => {
  const root = mkdtempSync(join(tmpdir(), "pulse-cli-"));
  try {
    const dir = join(root, "sessions");
    mkdirSync(dir);
    const file = join(dir, "rollout-demo.jsonl");
    writeFileSync(file, data);
    const run = (args: string[], input = "") =>
      spawnSync(process.execPath, ["--import", "tsx", "src/cli.ts", ...args], {
        input,
        encoding: "utf8",
        env: {
          ...process.env,
          CODEX_HOME: root,
          CLAUDE_CONFIG_DIR: root,
          ECOPULSE_HOME: root,
        },
      });
    const res = run(["report", "--json"]);
    expect(res.status, res.stderr).toBe(0);
    expect(JSON.parse(res.stdout).tokens).toBe(455);
    expect(
      run(["status"], JSON.stringify({ transcript_path: file })).stdout,
    ).toContain("EcoPulse");
    expect(run(["status"], "{}").stdout).toBe("");
    const hook = run(["hook"], JSON.stringify({ transcript_path: file }));
    expect(hook.status).toBe(0);
    expect(hook.stdout).toBe("");
    const payload = JSON.stringify({
      hook_event_name: "Stop",
      transcript_path: file,
    });
    const notice = run(["hook"], payload);
    expect(notice.stdout).toContain("systemMessage");
    const msg = JSON.parse(notice.stdout);
    expect(Object.keys(msg)).toEqual(["systemMessage"]);
    expect(msg.systemMessage).toMatch(/EcoPulse.*455 tokens/);
    expect(msg.systemMessage.split("\n")).toHaveLength(5);
    for (const unit of ["💧", "⚡", "🌱", "mL", "Wh", "g CO₂e", "% cache"])
      expect(msg.systemMessage).toContain(unit);
    expect(msg.systemMessage).not.toMatch(/\[|evaporative/);
    expect(msg.systemMessage).not.toMatch(/rollout|jsonl|\x1b/);
    expect(run(["hook"], payload.replace("Stop", "SessionStart")).stdout).toBe(
      "",
    );
    expect(
      JSON.parse(readFileSync(join(root, "codex-last.json"), "utf8")).tokens,
    ).toBe(455);
    expect(run(["watch", "--once"]).stdout).not.toContain("\x1b");
    expect(run(["today", "--region", "invalid"]).status).not.toBe(0);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
test("simulacao sem reutilizar cache move as leituras para entrada, sem alterar tokens", () => {
  const rows = parseSession("codex", data);
  const r = report(rows, "brazil", "evaporative");
  expect(r.withoutCacheWh).toBeGreaterThan(r.energy.central);
  const plain = report(
    rows.map((x) => ({
      ...x,
      input_tokens: x.input_tokens + x.cache_read_tokens,
      cache_read_tokens: 0,
    })),
    "brazil",
    "evaporative",
  );
  expect(r.withoutCacheWh).toBeCloseTo(plain.energy.central, 9);
  expect(r.tokens).toBe(plain.tokens);
});
