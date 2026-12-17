import { downloadArtifact } from "@electron/get";
import { extract } from "@electron-internal/extract-zip";
import { build } from "rolldown";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { copyFile, cp, mkdir, mkdtemp, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { basename, dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const { version } = require("electron/package.json");
const checksums = require("electron/checksums.json");
const setup = "Commandary-Setup-x64.exe";

async function digest(path) {
  const hash = createHash("sha256");
  for await (const bytes of createReadStream(path)) hash.update(bytes);
  return hash.digest("hex");
}

async function stageApp(app) {
  await mkdir(app, { recursive: true });
  await writeFile(join(app, "package.json"), JSON.stringify({
    name: "commandary", productName: "Commandary", version: require("../package.json").version,
    main: "native/start.cjs",
  }));
  await cp("dist", join(app, "dist"), { recursive: true });
  await mkdir(join(app, "native"), { recursive: true });
  for (const name of ["main", "preload", "reader", "shortcut", "start", "window"]) {
    await copyFile("native/" + name + ".cjs", join(app, "native", name + ".cjs"));
  }

  // Bundle workspace imports and TypeScript at build time. Only Node built-ins
  // may be resolved externally by the embedded runtime.
  const output = await build({
    input: { reader: "src/main.ts", cli: "../cli/src/main.ts" },
    platform: "node",
    output: { dir: app, format: "esm", entryFileNames: "[name].mjs", chunkFileNames: "[name]-[hash].mjs" },
  });
  for (const item of output.output) {
    if (item.type !== "chunk") continue;
    for (const name of [...item.imports, ...item.dynamicImports]) {
      if (!name.startsWith("node:") && !output.output.some((file) => file.fileName === name)) {
        throw new Error("Unexpected external import: " + name);
      }
    }
  }

  await copyFile("../../LICENSE", join(app, "LICENSE"));
  const fromReact = createRequire(require.resolve("react-dom"));
  const notices = [];
  for (const name of ["react", "react-dom", "scheduler"]) {
    const path = dirname(fromReact.resolve(name + "/package.json"));
    notices.push(name + "\n" + await readFile(join(path, "LICENSE"), "utf8"));
  }
  await writeFile(join(app, "THIRD-PARTY.txt"), notices.join("\n"));
}

async function packageWindows(work) {
  const archive = await downloadArtifact({
    artifactName: "electron", version, platform: "win32", arch: "x64", checksums,
  });
  if (await digest(archive) !== checksums[basename(archive)]) throw new Error("Invalid Electron archive");
  const payload = join(work, "payload");
  await extract(archive, { dir: payload });
  await rename(join(payload, "electron.exe"), join(payload, "Commandary.exe"));
  await rm(join(payload, "resources/default_app.asar"));
  await rm(join(payload, "electron.d.ts"), { force: true });
  await stageApp(join(payload, "resources/app"));

  await mkdir(join(payload, "bin"));
  const cli = [
    "@echo off", "setlocal", 'set "ELECTRON_RUN_AS_NODE=1"',
    '"%~dp0..\\Commandary.exe" "%~dp0..\\resources\\app\\cli.mjs" %*', "exit /b %errorlevel%", "",
  ].join("\r\n");
  for (const name of ["commandary", "cmdry"]) await writeFile(join(payload, "bin", name + ".cmd"), cli);

  // Never recursively remove the installation folder. Users may keep data there.
  const paths = await readdir(payload, { recursive: true, withFileTypes: true });
  paths.sort((a, b) => b.parentPath.length - a.parentPath.length);
  const cleanup = paths.map((entry) => {
    const path = join(entry.parentPath, entry.name).slice(payload.length + 1).replaceAll("/", "\\");
    if (/["$\r\n]/.test(path)) throw new Error("Invalid installer path");
    return (entry.isDirectory() ? "RMDir" : "Delete") + ' "$INSTDIR\\' + path + '"';
  });
  await writeFile(join(work, "remove.nsh"), cleanup.join("\n") + "\n");
  await copyFile("scripts/windows.nsi", join(work, "windows.nsi"));
  execFileSync("makensis", ["-V2", "windows.nsi"], { cwd: work, stdio: "inherit" });
  const sha = await digest(join(work, setup));
  await rename(join(work, setup), join("out", setup));
  await writeFile(join("out", setup + ".sha256"), sha + "  " + setup + "\n");
  console.log(sha, "out/" + setup);
}

await mkdir("out", { recursive: true });
const work = await mkdtemp(join(import.meta.dirname, "../out/package-"));
try {
  await packageWindows(work);
} finally {
  await rm(work, { recursive: true, force: true });
}
