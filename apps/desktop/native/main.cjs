const { app, BrowserWindow, dialog, ipcMain } = require("electron");
const { basename, join, resolve } = require("node:path");
const { pathToFileURL } = require("node:url");
const { startReader } = require("./reader.cjs");

const page = join(__dirname, "../dist/index.html");

async function openWindow(initialPath, { show = true } = {}) {
  await app.whenReady();
  const win = new BrowserWindow({
    title: "Commandary", show,
    width: 1190, height: 774, minWidth: 880, minHeight: 580,
    backgroundColor: "#f6f7f4",
    autoHideMenuBar: true,
    webPreferences: {
      partition: "commandary",
      preload: join(__dirname, "preload.cjs"),
      nodeIntegration: false, contextIsolation: true, sandbox: true,
      devTools: false, webviewTag: false,
    },
  });
  const view = win.webContents;
  view.setWindowOpenHandler(() => ({ action: "deny" }));
  view.on("will-navigate", (event) => event.preventDefault());
  view.session.setPermissionRequestHandler((_contents, _permission, respond) => respond(false));
  view.session.setPermissionCheckHandler(() => false);
  win.removeMenu();

  let reader;
  let choosing = false;
  const handle = (channel, action) => {
    ipcMain.handle("library:" + channel, async (event, ...args) => {
      if (win.isDestroyed() || event.sender !== view || event.senderFrame !== view.mainFrame ||
          event.senderFrame.url !== pathToFileURL(page).href) return null;
      try {
        return await action(...args);
      } catch {
        return null;
      }
    });
  };

  async function load(file) {
    reader?.close();
    const current = startReader(file, () => {
      if (reader === current && !view.isDestroyed()) view.send("library:disconnected");
    });
    reader = current;
    const result = await current.request({ op: "search" });
    if (reader !== current || !result?.commands) {
      current.close();
      return null;
    }
    return { name: basename(file), commands: result.commands };
  }

  handle("initial", () => {
    const file = initialPath;
    initialPath = undefined;
    return file ? load(resolve(file)) : { empty: true };
  });
  handle("choose", async () => {
    if (choosing) return { cancelled: true };
    choosing = true;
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
  handle("search", (query, workspaceId) => {
    if (typeof query !== "string" ||
        (workspaceId !== undefined && typeof workspaceId !== "string")) return null;
    return reader?.request({ op: "search", query, workspaceId }) ?? null;
  });
  handle("preview", (commandId) => typeof commandId === "string"
    ? reader?.request({ op: "preview", commandId }) ?? null : null);

  win.once("closed", () => reader?.close());
  view.on("render-process-gone", () => win.destroy());
  await win.loadFile(page);
  return win;
}

app.on("window-all-closed", () => app.quit());
module.exports = { openWindow };
