import { contextBridge, ipcRenderer } from "electron";

// The only doors from the page to this computer: pick a folder, start or stop a hosted session,
// list the saved ones, and the clipboard.
contextBridge.exposeInMainWorld("plural", {
  whoami: () => ipcRenderer.invoke("plural:whoami"),
  pickFolder: () => ipcRenderer.invoke("plural:pick-folder"),
  sessions: () => ipcRenderer.invoke("plural:sessions"),
  hosted: () => ipcRenderer.invoke("plural:hosted"),
  start: (folder: string, resume: string | null) => ipcRenderer.invoke("plural:start", folder, resume),
  stop: (room: string) => ipcRenderer.invoke("plural:stop", room),
  copy: (text: string) => ipcRenderer.invoke("plural:copy", text),
  reveal: (folder: string) => ipcRenderer.invoke("plural:reveal", folder),
  onMenu: (listener: (action: string) => void) => {
    const handler = (_event: unknown, action: string) => listener(action);
    ipcRenderer.on("plural:menu", handler);
    return () => ipcRenderer.removeListener("plural:menu", handler);
  },
});
