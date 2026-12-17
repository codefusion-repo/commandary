// Run with Node after building Desktop. Use a separate Electron process per launch.
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { setTimeout: sleep } = require("node:timers/promises");

function checkStartup() {
  const dir = mkdtempSync(join(tmpdir(), "commandary-startup-"));
  const file = join(dir, "library.json");
  const missing = join(dir, "missing.json");
  const flags = process.argv.slice(2);
  function launch(expected, ...args) {
    execFileSync(require("electron"), [...flags, __filename, dir, String(Date.now()), expected, ...args], {
      stdio: "inherit", timeout: 20000,
    });
  }
  try {
    launch("Library unavailable", missing);
    assert.ok(!existsSync(missing) && !existsSync(file));
    launch("0 results");
    assert.deepEqual(readFileSync(file), readFileSync(join(__dirname, "../dist/empty-library.json")));
    execFileSync(process.execPath, [join(__dirname, "../../cli/src/main.ts"),
      "add", file, "command:status", "Working tree status", "git status --short"], { timeout: 10000 });
    const original = readFileSync(file);
    const before = statSync(file).mtimeMs;
    launch("1 result");
    assert.deepEqual(readFileSync(file), original);
    assert.equal(statSync(file).mtimeMs, before);
    writeFileSync(file, "{invalid");
    launch("Library unavailable");
    assert.equal(readFileSync(file, "utf8"), "{invalid");
    console.log("PASS: explicit missing path, first run, CLI edit, reopen, invalid default preserved");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

async function probe() {
  const { app } = require("electron");
  const { openWindow } = require("../native/main.cjs");
  const [dir, start, expected, file] = process.argv.slice(process.argv.indexOf(__filename) + 1);
  assert.ok(dir && Number(start) && expected);
  app.setPath("userData", dir);
  process.env.COMMANDARY_LAUNCHER_SHORTCUT = "off";
  let createdMs;
  app.once("browser-window-created", () => { createdMs = Date.now() - Number(start); });
  const main = await openWindow(file);
  const view = main.webContents;
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) {
    const ready = await view.executeJavaScript(`document.querySelector(".count")?.textContent ||
      document.querySelector("h1")?.textContent`);
    if (ready === expected) {
      console.log(JSON.stringify({ createdMs, readyMs: Date.now() - Number(start), ready }));
      main.close();
      return;
    }
    await sleep(5);
  }
  throw new Error("Unexpected startup screen");
}

if (process.versions.electron) {
  probe().catch(error => {
    console.error(error.message);
    require("electron").app.exit(1);
  });
} else {
  checkStartup();
}
