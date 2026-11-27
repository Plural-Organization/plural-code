// The Plural desktop app: one window over the sessions this computer hosts. The window layout
// and titlebar follow T3 Code (https://github.com/pingdotgg/t3code, MIT License).
import { app, BrowserWindow, clipboard, dialog, ipcMain, Menu, nativeTheme, shell } from "electron";
import { writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join } from "node:path";
import { Hosts } from "./hosts";

const DEV_URL = process.env["PLURAL_GUI_DEV_URL"];

// Opened from the Dock, the app gets launchd's short PATH; the installer puts plural-host here.
const extra = [join(homedir(), ".local", "bin"), "/opt/homebrew/bin", "/usr/local/bin"];
process.env["PATH"] = [...(process.env["PATH"] ?? "").split(":").filter(Boolean), ...extra.filter((dir) => !(process.env["PATH"] ?? "").includes(dir))].join(":");
const hosts = new Hosts();
let main: BrowserWindow | null = null;

app.setName("Plural");

function backgroundColor(): string {
  return nativeTheme.shouldUseDarkColors ? "#000000" : "#fcfcfc";
}

function createWindow(): BrowserWindow {
  const window = new BrowserWindow({
    title: "Plural",
    width: 1280,
    height: 820,
    minWidth: 760,
    minHeight: 520,
    show: false,
    backgroundColor: backgroundColor(),
    ...(process.platform === "darwin"
      ? { titleBarStyle: "hiddenInset" as const, trafficLightPosition: { x: 16, y: 18 } }
      : { titleBarStyle: "hidden" as const, titleBarOverlay: { height: 52, color: "#00000000", symbolColor: "#888" } }),
    webPreferences: {
      preload: join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  window.once("ready-to-show", () => window.show());
  // Development aid: PLURAL_GUI_CAPTURE=<file.png> saves what the window shows a few seconds in.
  const capture = process.env["PLURAL_GUI_CAPTURE"];
  if (capture) {
    window.webContents.once("did-finish-load", () => {
      setTimeout(() => void window.webContents.capturePage().then((image) => writeFileSync(capture, image.toPNG())), Number(process.env["PLURAL_GUI_CAPTURE_MS"] ?? 4000));
    });
  }
  // Links the agent writes open in the browser, never inside the app.
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) void shell.openExternal(url);
    return { action: "deny" };
  });
  window.webContents.on("will-navigate", (event, url) => {
    if (url !== window.webContents.getURL()) {
      event.preventDefault();
      if (/^https?:/.test(url)) void shell.openExternal(url);
    }
  });
  if (DEV_URL) {
    void window.loadURL(DEV_URL);
  } else {
    void window.loadFile(join(__dirname, "..", "dist", "index.html"));
  }
  return window;
}

function menu(): void {
  const template: Electron.MenuItemConstructorOptions[] = [
    ...(process.platform === "darwin" ? [{ role: "appMenu" as const }] : []),
    {
      label: "File",
      submenu: [
        { label: "New Session…", accelerator: "CmdOrCtrl+N", click: () => main?.webContents.send("plural:menu", "new-session") },
        { type: "separator" },
        process.platform === "darwin" ? { role: "close" } : { role: "quit" },
      ],
    },
    { role: "editMenu" },
    { role: "viewMenu" },
    { role: "windowMenu" },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

ipcMain.handle("plural:whoami", () => ({ name: hosts.name, platform: process.platform }));
ipcMain.handle("plural:pick-folder", async () => {
  const options: Electron.OpenDialogOptions = { title: "Open a project folder", properties: ["openDirectory", "createDirectory"] };
  const picked = main ? await dialog.showOpenDialog(main, options) : await dialog.showOpenDialog(options);
  const folder = picked.canceled ? undefined : picked.filePaths[0];
  return folder === undefined ? null : { folder, name: basename(folder) };
});
ipcMain.handle("plural:sessions", () => hosts.sessions());
ipcMain.handle("plural:hosted", () => hosts.list());
ipcMain.handle("plural:start", (_event, folder: string, resume: string | null) => hosts.start(folder, resume));
ipcMain.handle("plural:stop", (_event, room: string) => hosts.stop(room));
ipcMain.handle("plural:copy", (_event, text: string) => clipboard.writeText(text));
ipcMain.handle("plural:reveal", (_event, folder: string) => shell.openPath(folder));

nativeTheme.on("updated", () => main?.setBackgroundColor(backgroundColor()));

app.whenReady().then(() => {
  menu();
  main = createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) main = createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

let quitting = false;
app.on("before-quit", (event) => {
  if (quitting) return;
  event.preventDefault();
  quitting = true;
  void hosts.stopAll().finally(() => app.quit());
});
