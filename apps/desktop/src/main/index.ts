import { join } from "node:path";
import { app, BrowserWindow, ipcMain } from "electron";
import { AppService } from "./service.js";

if (process.env.ZNOVEL_USER_DATA_DIR) {
  const userDataPath = process.env.ZNOVEL_USER_DATA_DIR.includes(":")
    ? process.env.ZNOVEL_USER_DATA_DIR
    : join(process.cwd(), process.env.ZNOVEL_USER_DATA_DIR);
  app.setPath("userData", userDataPath);
  app.setPath("cache", join(userDataPath, "cache"));
}

app.disableHardwareAcceleration();
app.commandLine.appendSwitch("no-sandbox");
app.commandLine.appendSwitch("disable-gpu");
app.commandLine.appendSwitch("disable-gpu-compositing");
app.commandLine.appendSwitch("disable-gpu-shader-disk-cache");
app.commandLine.appendSwitch("disable-software-rasterizer");
app.commandLine.appendSwitch("disable-features", "CalculateNativeWinOcclusion");

let service: AppService;

function createWindow(): void {
  const window = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1100,
    minHeight: 720,
    title: "Znovel",
    webPreferences: {
      preload: join(import.meta.dirname, "../../src/preload/index.cjs"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  window.webContents.on("did-finish-load", () => {
    console.log("[znovel] renderer loaded", window.webContents.getURL());
  });

  window.webContents.on("did-fail-load", (_event, errorCode, errorDescription, validatedURL) => {
    console.error("[znovel] renderer failed to load", { errorCode, errorDescription, validatedURL });
  });

  window.webContents.on("render-process-gone", (_event, details) => {
    console.error("[znovel] renderer process gone", details);
  });

  window.webContents.on("console-message", (_event, level, message, line, sourceId) => {
    console.log("[znovel:renderer]", { level, message, line, sourceId });
  });

  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  if (devServerUrl) {
    void window.loadURL(devServerUrl);
  } else {
    void window.loadFile(join(import.meta.dirname, "../renderer/index.html"));
  }

  if (process.env.ZNOVEL_OPEN_DEVTOOLS === "1") {
    window.webContents.openDevTools({ mode: "detach" });
  }
}

app.whenReady().then(() => {
  service = new AppService();

  ipcMain.handle("projects:list", () => service.repo.listProjects());
  ipcMain.handle("projects:create", (_event, input: { title: string; premise?: string }) => service.repo.createProject(input));
  ipcMain.handle("projects:update", (_event, projectId: string, input: { title?: string; premise?: string }) =>
    service.repo.updateProject(projectId, input)
  );

  ipcMain.handle("chapters:list", (_event, projectId: string) => service.repo.listChapters(projectId));
  ipcMain.handle("chapters:create", (_event, input: { projectId: string; title?: string }) => service.repo.createChapter(input));
  ipcMain.handle("chapters:update", (_event, chapterId: string, input: { title?: string; markdown?: string }) =>
    service.repo.updateChapter(chapterId, input)
  );
  ipcMain.handle("chapters:exportMarkdown", (_event, chapterId: string) => service.exportChapterMarkdown(chapterId));

  ipcMain.handle("memories:list", (_event, projectId: string) => service.repo.listMemories(projectId));
  ipcMain.handle("agentRuns:list", (_event, chapterId: string) => service.repo.listAgentRuns(chapterId));
  ipcMain.handle("agent:runChapterPipeline", (_event, input: { projectId: string; chapterId: string; useMock: boolean }) =>
    service.runAgentPipeline(input)
  );

  ipcMain.handle("settings:getModelConfig", () => service.getModelConfig());
  ipcMain.handle("settings:saveModelConfig", (_event, input) => service.saveModelConfig(input));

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
