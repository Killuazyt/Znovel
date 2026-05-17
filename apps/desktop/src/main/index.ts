import { join } from "node:path";
import { app, BrowserWindow, ipcMain } from "electron";
import { AppService } from "./service.js";

let service: AppService;

function createWindow(): void {
  const window = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1100,
    minHeight: 720,
    title: "Znovel",
    webPreferences: {
      preload: join(import.meta.dirname, "../preload/index.js"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  if (devServerUrl) {
    void window.loadURL(devServerUrl);
  } else {
    void window.loadFile(join(import.meta.dirname, "../renderer/index.html"));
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

