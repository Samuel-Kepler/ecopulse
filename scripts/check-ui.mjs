import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { join } from "node:path";
import { homedir } from "node:os";
import assert from "node:assert/strict";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const dir = process.env.ECOPULSE_HOME || join(homedir(), ".ecopulse");
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 960 },
  });
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("request", (req) => {
    if (req.url().startsWith("http")) errors.push("network");
  });
  await page.goto(pathToFileURL(join(dir, "dashboard.html")).href);
  const text = (id) => page.locator("#" + id).innerText();
  const before = await text("water");
  assert(before);
  await page.waitForTimeout(1210);
  await page.screenshot({ path: join(dir, "desktop.png"), fullPage: true });
  const download = page.waitForEvent("download", { timeout: 4000 });
  await page.click("#png");
  await (await download).saveAs(join(dir, "EcoPulse.png"));
  await page.selectOption("#cool", "closed_loop");
  assert.notEqual(await text("water"), before);
  await page.selectOption("#period", "all");
  await page.selectOption("#group", "project");
  assert.match(await text("rank"), /Projeto/);
  for (const agent of ["codex", "claude"]) {
    await page.selectOption("#source", agent);
    assert.match(await text("meta"), new RegExp(agent));
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 360, height: 820 });
  await page.selectOption("#period", "report");
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.screenshot({ path: join(dir, "mobile.png"), fullPage: true });
  await page.goto(pathToFileURL(join(dir, "share.html")).href);
  assert(await page.isVisible("#card"));
  const image = () => page.locator("#card").evaluate((c) => c.toDataURL());
  const first = await image();
  for (const title of ["Energia", "Emissões", "Água"]) {
    await page.locator("#next").click({ timeout: 1200 });
    assert.match(await text("slide"), new RegExp(title));
    assert.equal((await image()) === first, title === "Água");
  }
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  assert.deepEqual(errors, []);
  console.info(
    "OK: desktop, mobile, motion, offline, filtros, exportacao e cartao.",
  );
} finally {
  await browser.close();
}
