// Run with Electron in an isolated graphical session, never on a personal library.
const { app, BrowserWindow } = require("electron");
const { execFileSync } = require("node:child_process");
const { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const assert = require("node:assert/strict");
const { setTimeout: sleep } = require("node:timers/promises");
const { openWindow } = require("../native/main.cjs");

const dir = mkdtempSync(join(tmpdir(), "commandary-pilot-"));
const file = join(dir, "pilot.json");
const count = 1000;
const rounds = 30;

function seed() {
  const cli = (...args) => execFileSync(process.execPath, [
    join(__dirname, "../../cli/src/main.ts"), ...args,
  ], { env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" }, stdio: "ignore", timeout: 15000 });
  cli("init", file);
  cli("add", file, "command:logs", "View logs", "git log --oneline");
  const snapshot = JSON.parse(readFileSync(file, "utf8"));
  const template = snapshot.library.commands[0];
  snapshot.library.commands = Array.from({ length: count }, (_, i) => ({
    ...template, id: "command:logs-" + String(i).padStart(4, "0"), title: "View logs " + i,
  }));
  writeFileSync(file, JSON.stringify(snapshot));
}

function summary(values) {
  const sorted = values.toSorted((a, b) => a - b);
  const ms = (p) => Number(sorted[Math.ceil(p * sorted.length) - 1].toFixed(1));
  return { p50: ms(0.5), p95: ms(0.95), max: ms(1) };
}

async function waitFor(view, predicate) {
  const end = performance.now() + 8000;
  do {
    if (await view.executeJavaScript("Boolean(" + predicate + ")")) return;
    await sleep(4);
  } while (performance.now() < end);
  throw new Error("Timed out waiting for " + predicate);
}

async function measure() {
  process.env.COMMANDARY_LAUNCHER_SHORTCUT = "off";
  seed();
  const original = readFileSync(file);
  const before = statSync(file).mtimeMs;
  const start = performance.now();
  const main = await openWindow(file, { show: false });
  const primary = main.webContents;
  await waitFor(primary, "document.querySelector('.results button')");
  const startupMs = Math.round(performance.now() - start);
  const quick = BrowserWindow.getAllWindows().find(w => w !== main);
  const view = quick.webContents;
  const focus = [];
  const search = [];
  let focused = 0;
  for (let i = 0; i < rounds; i++) {
    const opened = performance.now();
    await primary.executeJavaScript("window.library.launch()");
    await waitFor(view, "document.activeElement.tagName === 'INPUT' && document.querySelector('.results button')");
    focus.push(performance.now() - opened);
    if (quick.isFocused()) focused++;
    const term = String(count - 1 - i).padStart(4, "0");
    const typed = performance.now();
    await view.executeJavaScript(`{
      const input = document.querySelector("input");
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, "logs-${term}");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }`);
    await waitFor(view, `document.querySelector(".results small")?.textContent.includes("command:logs-${term}")`);
    search.push(performance.now() - typed);
    await view.executeJavaScript("window.library.dismiss()");
    assert.equal(quick.isVisible(), false);
  }
  const memory = app.getAppMetrics().map(({ memory }) => memory.workingSetSize);
  const electronKiB = memory.every(n => n > 0) ? memory.reduce((a, b) => a + b, 0) : null;
  // Outside the timed loop, exercise both ways of crossing the first page.
  await primary.executeJavaScript("window.library.launch()");
  await waitFor(view, "document.querySelector('.results .more')");
  assert.equal(await view.executeJavaScript("document.querySelector('input').value"), "");
  assert.equal(await view.executeJavaScript("document.querySelector('.count').textContent"), count + " results");
  const next = await view.executeJavaScript(`{
    const rows = document.querySelectorAll(".results button[aria-pressed]");
    const last = rows[rows.length - 1];
    last.focus();
    last.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    rows.length;
  }`);
  assert.ok(next > 0 && next < count);
  const index = "Array.from(document.querySelectorAll('.results button[aria-pressed]')).indexOf(document.activeElement)";
  assert.equal(await view.executeJavaScript(index), next);
  await view.executeJavaScript("document.querySelector('.more').click()");
  assert.equal(await view.executeJavaScript(index), 2 * next);
  await view.executeJavaScript("document.activeElement.click()");
  await waitFor(view, "document.querySelector('pre')?.textContent === 'git log --oneline'");
  await view.executeJavaScript("window.library.dismiss()");
  assert.deepEqual(readFileSync(file), original);
  assert.equal(statSync(file).mtimeMs, before);
  console.log(JSON.stringify({ platform: process.platform, count, rounds, startupMs, focused,
    focusAndListMs: summary(focus), searchMs: summary(search), electronKiB, unchanged: true }));
  main.close();
}

measure().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
}).finally(() => {
  rmSync(dir, { recursive: true, force: true });
  if (process.exitCode) app.exit(1);
});
