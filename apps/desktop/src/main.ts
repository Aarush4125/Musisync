import { app, BrowserWindow } from "electron";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { generatedConfig } from "./generatedConfig.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    webPreferences: {
      contextIsolation: true
    }
  });

  if (!app.isPackaged) {
    const devUrl = process.env.MUSISYNC_WEB_URL || "http://localhost:5173";
    void win.loadURL(devUrl);
    return;
  }

  const prodUrl = process.env.MUSISYNC_PROD_URL || generatedConfig.prodUrl;
  const indexPath = path.resolve(__dirname, "../../../web/dist/index.html");
  void win
    .loadURL(prodUrl)
    .catch(() => {
      return win.loadFile(indexPath);
    })
    .catch(() => {
      // Final fallback failed; leave window open for diagnostics.
    });
}

app.whenReady().then(() => {
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
