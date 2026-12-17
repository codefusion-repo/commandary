const { BrowserWindow } = require("electron");
const { join } = require("node:path");

function createWindow(options, compact = false) {
  const win = new BrowserWindow({
    ...options,
    backgroundColor: "#f6f7f4",
    autoHideMenuBar: true,
    webPreferences: {
      partition: "commandary",
      additionalArguments: compact ? ["--commandary-launcher"] : [],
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

  return win;
}

module.exports = { createWindow };
