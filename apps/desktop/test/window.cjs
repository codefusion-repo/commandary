// Run with Electron after building the UI. All data comes from the real CLI.
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { mkdtempSync, readFileSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { setTimeout: sleep } = require("node:timers/promises");
const { app, dialog } = require("electron");
const { openWindow } = require("../native/main.cjs");

const dir = mkdtempSync(join(tmpdir(), "commandary-window-"));
const file = join(dir, "Team commands.json");

function cli(...args) {
  execFileSync(process.execPath, [join(__dirname, "../../cli/src/main.ts"), ...args], {
    env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" },
    timeout: 10000, stdio: "ignore",
  });
}

async function check() {
  cli("init", file);
  for (const [name, lines] of [["atlas", "80"], ["orbit", "40"]]) {
    cli("workspace", "create", file, "workspace:" + name, name);
    cli("add", file, "command:" + name, "View API logs", "docker compose logs --tail " + lines + " api");
    cli("command", "workspace", "set", file, "command:" + name, "workspace:" + name);
  }
  cli("add", file, "command:status", "Working tree status", "git status --short");
  const before = readFileSync(file);
  const win = await openWindow(file, { show: false });
  const page = (script) => win.webContents.executeJavaScript(script);
  async function until(script) {
    for (let i = 0; i < 120; i++) {
      if (await page(script)) return;
      await sleep(50);
    }
    assert.fail("Timed out waiting for " + script);
  }

  await until("document.querySelectorAll('.results button').length === 3");
  assert.equal(await page("typeof require"), "undefined");
  assert.equal(await page("typeof process"), "undefined");
  await page(`{
    const input = document.querySelector('input');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'LoGs api');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }`);
  await until("document.querySelectorAll('.results button').length === 2");
  await page("document.querySelector('nav button:last-child').click()");
  await until("document.querySelectorAll('.results button').length === 1");
  await page("document.querySelector('.results button').click()");
  await until("document.querySelector('pre')?.textContent === 'docker compose logs --tail 40 api'");
  await page("document.querySelector('nav button:first-of-type').click()");
  await until("!document.querySelector('pre') && document.querySelectorAll('.results button').length === 2");
  await page("document.querySelector('input').focus()");
  await page("document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))");
  await until("document.activeElement === document.querySelector('.results button')");
  await page("document.activeElement.click()");
  await until("document.querySelector('pre')?.textContent === 'docker compose logs --tail 80 api'");
  dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [join(dir, "missing.json")] });
  await page("document.querySelector('.open').click()");
  await until("document.querySelector('h1')?.textContent === 'Library unavailable'");
  assert.equal(await page("document.querySelector('pre') === null"), true);
  assert.deepEqual(readFileSync(file), before);
  console.log("PASS: CLI library, isolated window, search, workspace, keyboard, preview, failed reopen, unchanged bytes");
  win.close();
}

check().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
}).finally(() => {
  rmSync(dir, { recursive: true, force: true });
  if (process.exitCode) app.exit(1);
});
