const { contextBridge, ipcRenderer } = require("electron");

function subscribe(channel, callback) {
  const listener = (_event, value) => callback(value);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

const compact = process.argv.includes("--commandary-launcher");
contextBridge.exposeInMainWorld("library", {
  initial: () => ipcRenderer.invoke(compact ? "library:current" : "library:initial"),
  search: (query, workspace) => ipcRenderer.invoke("library:search", query, workspace),
  preview: (id) => ipcRenderer.invoke("library:preview", id),
  onDisconnect: (callback) => subscribe("library:disconnected", callback),
  ...(compact ? {
    onSession: (callback) => subscribe("launcher:session", callback),
    dismiss: () => ipcRenderer.invoke("launcher:dismiss"),
  } : {
    choose: () => ipcRenderer.invoke("library:choose"),
    launch: () => ipcRenderer.invoke("launcher:show"),
    shortcut: () => ipcRenderer.invoke("launcher:shortcut"),
  }),
});
