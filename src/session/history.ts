import { DatabaseSync } from "node:sqlite";
import {
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  statSync,
  existsSync,
} from "node:fs";
import { join, resolve, relative, isAbsolute } from "node:path";
import { homedir } from "node:os";
import { createHash } from "node:crypto";
import { parseSession, type Agent, type Row } from "./usage.js";

export type Observation = Row & {
  agent: Agent;
  session: string;
  project: string;
};
const hash = (v: string) =>
  createHash("sha256").update(v).digest("hex").slice(0, 20);
export function locations() {
  return {
    claude: resolve(
      process.env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude"),
      "projects",
    ),
    codex: resolve(
      process.env.CODEX_HOME || join(homedir(), ".codex"),
      "sessions",
    ),
    home: resolve(process.env.ECOPULSE_HOME || join(homedir(), ".ecopulse")),
  };
}
export function projectKey(dir: string) {
  const absolute = resolve(dir);
  return hash(process.platform === "win32" ? absolute.toLowerCase() : absolute);
}
function* logs(dir: string, levels: number): Generator<string> {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const f = join(dir, entry.name);
    if (entry.isDirectory() && levels > 0) yield* logs(f, levels - 1);
    if (entry.isFile() && entry.name.endsWith(".jsonl")) yield f;
  }
}

export function collect(
  paths = locations(),
  only?: string,
  source?: Agent,
): Observation[] {
  mkdirSync(paths.home, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(join(paths.home, "history.sqlite"));
  try {
    db.exec(
      "PRAGMA busy_timeout=2000; CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,stamp TEXT, payload TEXT)",
    );
    const get = db.prepare(
      "SELECT payload FROM sessions WHERE id=? AND stamp=?",
    );
    const save = db.prepare("INSERT OR REPLACE INTO sessions VALUES (?,?,?)");
    const result: Observation[] = [];
    for (const agent of ["claude", "codex"] as const) {
      if (source && source !== agent) continue;
      if (!existsSync(paths[agent])) continue;
      const base = realpathSync(paths[agent]);
      for (const candidate of only
        ? [only]
        : logs(base, agent === "codex" ? 3 : 1)) {
        if (!existsSync(candidate)) continue;
        const file = realpathSync(candidate);
        const rel = relative(base, file);
        if (isAbsolute(rel) || rel.startsWith("..") || !file.endsWith(".jsonl"))
          continue;
        const stat = statSync(file);
        if (!stat.isFile()) continue;
        const session = hash(agent + file);
        const stamp = `v3:${stat.mtimeMs}:${stat.size}`;
        const cached = get.get(session, stamp);
        if (cached) {
          for (const row of JSON.parse(String(cached.payload)))
            result.push(row);
          continue;
        }
        const raw = readFileSync(file, "utf8");
        const rows = parseSession(agent, raw, (row, cwd) => ({
          ...row,
          session,
          agent,
          project:
            typeof cwd === "string" && isAbsolute(cwd)
              ? projectKey(cwd)
              : "unknown",
        }));
        save.run(session, stamp, JSON.stringify(rows));
        for (const row of rows) result.push(row);
      }
    }
    return result.sort((a, b) => b.at - a.at);
  } finally {
    db.close();
  }
}
