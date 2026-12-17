const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("library", {
  initial: () => ipcRenderer.invoke("library:initial"),
  choose: () => ipcRenderer.invoke("library:choose"),
  search: (query, workspace) => ipcRenderer.invoke("library:search", query, workspace),
  preview: (id) => ipcRenderer.invoke("library:preview", id),
  onDisconnect(callback) {
    const listener = () => callback();
    ipcRenderer.on("library:disconnected", listener);
    return () => ipcRenderer.removeListener("library:disconnected", listener);
  },
});
