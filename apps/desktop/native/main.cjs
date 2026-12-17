const { app, dialog, globalShortcut } = require("electron");
const { constants } = require("node:fs");
const { copyFile, mkdir } = require("node:fs/promises");
const { basename, join, resolve } = require("node:path");
const { pathToFileURL } = require("node:url");
const { startReader } = require("./reader.cjs");
const { createWindow } = require("./window.cjs");
const { registerShortcut } = require("./shortcut.cjs");

const page = join(__dirname, "../dist/index.html");

// Only the native host can create this fixed path. The renderer and reader
// cannot request a write. An existing library, even invalid, must survive.
async function startupPath(file) {
  if (file !== undefined) return resolve(file);
  const dir = app.getPath("userData");
  await mkdir(dir, { recursive: true, mode: 0o700 });
  const path = join(dir, "library.json");
  try {
    await copyFile(join(__dirname, "../dist/empty-library.json"), path, constants.COPYFILE_EXCL);
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
  }
  return path;
}

function handle(win, channel, action) {
  const view = win.webContents;
  view.ipc.handle(channel, async (event, ...args) => {
    if (win.isDestroyed() || event.sender !== view || event.senderFrame !== view.mainFrame ||
        event.senderFrame.url !== pathToFileURL(page).href) return null;
    try {
      return await action(...args);
    } catch {
      return null;
    }
  });
}

async function openWindow(initialPath, { show = true } = {}) {
  await app.whenReady();
  const win = createWindow({
    title: "Commandary", show,
    width: 1190, height: 774, minWidth: 880, minHeight: 580,
  });
  let quick;
  let reader;
  let library;
  let choosing = false;
  let shortcut;

  function dismiss() {
    if (!quick || quick.isDestroyed() || !quick.isVisible()) return;
    quick.hide();
    quick.webContents.send("launcher:session", false);
  }

  async function launch() {
    await launcherReady;
    if (win.isDestroyed() || choosing) return;
    if (!library || !quick || quick.isDestroyed()) {
      if (win.isMinimized()) win.restore();
      win.show();
      win.focus();
      return;
    }
    if (!quick.isVisible()) {
      quick.center();
      quick.show();
    }
    quick.focus();
    quick.webContents.send("launcher:session", true);
  }

  async function load(file) {
    dismiss();
    library = undefined;
    reader?.close();
    const current = startReader(file, () => {
      if (reader !== current || win.isDestroyed()) return;
      library = undefined;
      dismiss();
      win.webContents.send("library:disconnected");
    });
    reader = current;
    const result = await current.request({ op: "search" });
    if (reader !== current || !result?.commands) {
      current.close();
      return null;
    }
    library = { name: basename(file), commands: result.commands };
    return library;
  }

  let initial = startupPath(initialPath).then(file => win.isDestroyed() ? null : load(file)).catch(() => null);
  handle(win, "library:initial", async () => {
    await initial;
    initial = undefined;
    return library ?? null;
  });
  handle(win, "library:choose", async () => {
    if (choosing) return { cancelled: true };
    choosing = true;
    dismiss();
    try {
      const { canceled, filePaths } = await dialog.showOpenDialog(win, {
        title: "Open command library", properties: ["openFile"],
        filters: [{ name: "Commandary library", extensions: ["json"] }],
      });
      if (canceled || win.isDestroyed()) return { cancelled: true };
      return load(filePaths[0]);
    } finally {
      choosing = false;
    }
  });
  handle(win, "launcher:show", launch);
  handle(win, "launcher:shortcut", () => shortcut.label);

  function bindReader(target) {
    const available = () => library && (target === win || quick.isVisible());
    handle(target, "library:search", (query, workspaceId) => {
      if (!available() || typeof query !== "string" ||
          (workspaceId !== undefined && typeof workspaceId !== "string")) return null;
      return reader.request({ op: "search", query, workspaceId });
    });
    handle(target, "library:preview", (commandId) => available() && typeof commandId === "string"
      ? reader.request({ op: "preview", commandId }) : null);
  }

  function dispose() {
    shortcut?.release?.();
    shortcut = undefined;
    if (quick && !quick.isDestroyed()) quick.destroy();
    reader?.close();
  }
  app.once("before-quit", dispose);
  win.once("closed", dispose);
  win.webContents.on("render-process-gone", () => win.destroy());

  async function prepareLauncher() {
    if (win.isDestroyed()) return;
    quick = createWindow({
      title: "Quick Launcher", show: false, width: 660, height: 490,
      frame: false, resizable: false, skipTaskbar: true, alwaysOnTop: true,
    }, true);
    quick.on("blur", dismiss);
    quick.on("close", (event) => {
      event.preventDefault();
      dismiss();
    });
    quick.webContents.on("before-input-event", (event, key) => {
      if (key.type === "keyDown" && key.key === "Escape") {
        event.preventDefault();
        dismiss();
      }
    });
    handle(quick, "library:current", () => quick.isVisible() ? library : null);
    handle(quick, "launcher:dismiss", dismiss);
    bindReader(quick);
    quick.webContents.on("render-process-gone", () => {
      dismiss();
      quick.reload();
    });
    await quick.loadFile(page);
  }

  bindReader(win);
  const desktopReady = win.loadFile(page);
  const launcherReady = desktopReady.then(prepareLauncher);
  shortcut = registerShortcut(globalShortcut, launch, process.env.COMMANDARY_LAUNCHER_SHORTCUT);
  await launcherReady;
  return win;
}

app.on("window-all-closed", () => app.quit());
module.exports = { openWindow };
