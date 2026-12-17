// Run after extracting Commandary-Setup-x64.exe into a clean directory.
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { closeSync, mkdtempSync, openSync, readFileSync, readdirSync, readSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join, resolve } = require("node:path");

const root = resolve(process.argv[2]);
const app = join(root, "resources", "app");
const executable = join(root, "Commandary.exe");
const binary = Buffer.alloc(4096);
const fd = openSync(executable, "r");
try {
  readSync(fd, binary);
} finally {
  closeSync(fd);
}
const pe = binary.readUInt32LE(0x3c);
assert.equal(binary.readUInt32LE(pe), 0x4550);
assert.equal(binary.readUInt16LE(pe + 4), 0x8664);
assert.equal(JSON.parse(readFileSync(join(app, "package.json"))).main, "native/start.cjs");
const files = readdirSync(app, { recursive: true });
for (const path of files) {
  assert.doesNotMatch(path, /node_modules|\.tsx?$|\.map$|\.env/);
}
for (const name of ["native/start.cjs", "native/preload.cjs", "dist/index.html", "reader.mjs", "cli.mjs"]) {
  assert.ok(files.includes(join(...name.split("/"))), name);
}
for (const alias of ["commandary", "cmdry"]) {
  assert.match(readFileSync(join(root, "bin", alias + ".cmd"), "utf8"), /ELECTRON_RUN_AS_NODE=1/);
}

const dir = mkdtempSync(join(tmpdir(), "commandary package "));
try {
  const runtime = process.platform === "win32" ? executable : require("electron");
  function run(entry, args, input) {
    return execFileSync(runtime, [join(app, entry), ...args], {
      cwd: dir, encoding: "utf8", input, timeout: 15000,
      env: { ELECTRON_RUN_AS_NODE: "1", PATH: "", LD_LIBRARY_PATH: process.env.LD_LIBRARY_PATH,
        SystemRoot: process.env.SystemRoot, TEMP: dir, TMP: dir, HOME: dir, USERPROFILE: dir },
    });
  }

  const file = join(dir, "Equipo local.json");
  run("cli.mjs", ["init", file]);
  assert.deepEqual(JSON.parse(readFileSync(join(app, "dist/empty-library.json"), "utf8")),
    JSON.parse(readFileSync(file, "utf8")));
  run("cli.mjs", ["add", file, "command:logs", "View API logs", "docker compose logs api"]);
  const before = readFileSync(file);
  const replies = run("reader.mjs", [file], [
    '{"op":"search","query":"logs api"}',
    '{"op":"preview","commandId":"command:logs"}',
    '{"op":"run","commandId":"command:logs"}',
  ].join("\n")).trim().split("\n").map(line => JSON.parse(line));
  assert.deepEqual(replies, [
    { commands: [{ id: "command:logs", title: "View API logs", workspaceId: null }] },
    { status: "preview-available", text: "docker compose logs api" },
    { error: "invalid-request" },
  ]);
  assert.deepEqual(readFileSync(file), before);
  console.log("PASS: x64 payload, bundled CLI and reader with empty PATH on", process.platform);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
