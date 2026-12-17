import { expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { parseSession } from "../src/session/usage.js";
import { summary, frame, animated } from "../src/core/pulse.js";

const data = readFileSync("tests/fixtures/codex.jsonl", "utf8");
const rows = parseSession("codex", data).map((row) => ({
  ...row,
  session: "s",
  project: "p",
  agent: "codex" as const,
}));
const r = summary(rows, "brazil", "evaporative");
// eslint-disable-next-line no-control-regex
const strip = (s: string) => s.replace(/\x1b\[[0-9;]*m/g, "");

test("animated: marca EcoPulse e tres cores distintas para agua, energia e carbono", () => {
  const out = animated(r, 1);
  expect(strip(out)).toContain("ECOPULSE");
  const colorOf = (label: string) =>
    out
      .split("\n")
      .find((l) => strip(l).includes(label))!
      .match(/\x1b\[[0-9;]*m/g)!
      .filter((c) => c !== "\x1b[0m")
      .pop()!;
  const colors = new Set([
    colorOf("mL"),
    colorOf("Wh  ["),
    colorOf("g CO2e  ["),
  ]);
  expect(colors.size).toBe(3);
});

test("animated: faixas e avisos preservados, nunca exato", () => {
  const text = strip(animated(r, 1));
  for (const line of frame(r, 1).split("\n").slice(3, 6))
    expect(text).toContain(line.slice(15).trim());
  expect(text).toContain("Estimativa, nao medicao");
  expect(text).toMatch(/\[[^\]]+ - [^\]]+\]/);
});

test("animated: energia e carbono animam com o progresso, mantendo o numero de linhas", () => {
  const a = animated(r, 0.3);
  const b = animated(r, 1);
  expect(a).not.toBe(b);
  expect(a.split("\n")).toHaveLength(b.split("\n").length);
  expect(strip(a).split("\n").length).toBe(frame(r, 1).split("\n").length);
});

test("frame estatico segue sem ANSI", () => {
  expect(frame(r, 1)).not.toContain("\x1b");
});
