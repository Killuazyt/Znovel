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
  ipcMain.handle("projects:create", (_event, input: Parameters<typeof service.repo.createProject>[0]) => service.repo.createProject(input));
  ipcMain.handle("projects:update", (_event, projectId: string, input: Parameters<typeof service.repo.updateProject>[1]) =>
    service.repo.updateProject(projectId, input)
  );
  ipcMain.handle("projects:exportBook", (_event, projectId: string, format: "markdown" | "txt") =>
    service.exportProjectBook(projectId, format)
  );
  ipcMain.handle("projects:exportPackage", (_event, projectId: string) => service.exportProjectPackage(projectId));
  ipcMain.handle("projects:importPackage", () => service.importProjectPackage());
  ipcMain.handle("projects:importTextChapters", (_event, projectId: string) => service.importPlainTextChapters(projectId));
  ipcMain.handle("projects:backupToDirectory", (_event, projectId: string) => service.backupProjectToDirectory(projectId));

  ipcMain.handle("chapters:list", (_event, projectId: string) => service.repo.listChapters(projectId));
  ipcMain.handle("chapters:create", (_event, input: { projectId: string; title?: string }) => service.repo.createChapter(input));
  ipcMain.handle("chapters:update", (_event, chapterId: string, input: Parameters<typeof service.repo.updateChapter>[1]) =>
    service.repo.updateChapter(chapterId, input)
  );
  ipcMain.handle("chapters:exportMarkdown", (_event, chapterId: string) => service.exportChapterMarkdown(chapterId));

  ipcMain.handle("storyBible:get", (_event, projectId: string) => service.repo.getStoryBible(projectId));
  ipcMain.handle("storyBible:update", (_event, projectId: string, input: Parameters<typeof service.repo.updateStoryBible>[1]) =>
    service.repo.updateStoryBible(projectId, input)
  );
  ipcMain.handle("generationConfigs:list", (_event, projectId: string) => service.repo.listGenerationConfigs(projectId));
  ipcMain.handle("generationConfigs:create", (_event, input: Parameters<typeof service.repo.createGenerationConfig>[0]) =>
    service.repo.createGenerationConfig(input)
  );
  ipcMain.handle("generationConfigs:update", (_event, configId: string, input: Parameters<typeof service.repo.updateGenerationConfig>[1]) =>
    service.repo.updateGenerationConfig(configId, input)
  );
  ipcMain.handle("knowledgeDocuments:list", (_event, projectId: string) => service.repo.listKnowledgeDocuments(projectId));
  ipcMain.handle("knowledgeDocuments:create", (_event, input: Parameters<typeof service.repo.createKnowledgeDocument>[0]) =>
    service.repo.createKnowledgeDocument(input)
  );
  ipcMain.handle("knowledgeDocuments:update", (_event, documentId: string, input: Parameters<typeof service.repo.updateKnowledgeDocument>[1]) =>
    service.repo.updateKnowledgeDocument(documentId, input)
  );
  ipcMain.handle("knowledge:importFile", (_event, projectId: string) => service.importKnowledgeFile(projectId));
  ipcMain.handle("knowledge:search", (_event, projectId: string, query: string, limit?: number) =>
    service.searchKnowledge(projectId, query, limit)
  );
  ipcMain.handle("knowledge:listChunks", (_event, documentId: string) => service.listKnowledgeChunks(documentId));
  ipcMain.handle("knowledge:delete", (_event, documentId: string) => service.deleteKnowledgeDocument(documentId));
  ipcMain.handle("knowledge:listChapterReferences", (_event, chapterId: string) => service.listChapterKnowledgeReferences(chapterId));
  ipcMain.handle("conversation:list", (_event, projectId: string) => service.repo.listConversationMessages(projectId));
  ipcMain.handle("conversation:create", (_event, input: Parameters<typeof service.repo.createConversationMessage>[0]) =>
    service.repo.createConversationMessage(input)
  );
  ipcMain.handle("conversation:listToolRuns", (_event, projectId: string) => service.listConversationToolRuns(projectId));
  ipcMain.handle("conversation:previewAction", (_event, input: Parameters<typeof service.previewConversationAction>[0]) =>
    service.previewConversationAction(input)
  );
  ipcMain.handle("conversation:confirmAction", (_event, input: Parameters<typeof service.confirmConversationAction>[0]) =>
    service.confirmConversationAction(input)
  );

  ipcMain.handle("memories:list", (_event, projectId: string) => service.repo.listMemories(projectId));
  ipcMain.handle("memorySuggestions:list", (_event, projectId: string) => service.listMemorySuggestions(projectId));
  ipcMain.handle("memorySuggestions:accept", (_event, suggestionId: string) => service.acceptMemorySuggestion(suggestionId));
  ipcMain.handle("memorySuggestions:reject", (_event, suggestionId: string) => service.rejectMemorySuggestion(suggestionId));
  ipcMain.handle("characters:list", (_event, projectId: string) => service.repo.listCharacters(projectId));
  ipcMain.handle("characters:create", (_event, input: { projectId: string; name: string; role?: string; description?: string }) =>
    service.repo.createCharacter(input)
  );
  ipcMain.handle("characters:update", (_event, characterId: string, input: Parameters<typeof service.repo.updateCharacter>[1]) =>
    service.repo.updateCharacter(characterId, input)
  );
  ipcMain.handle("worldItems:list", (_event, projectId: string) => service.repo.listWorldItems(projectId));
  ipcMain.handle("worldItems:create", (_event, input: { projectId: string; name: string; category?: string; content?: string }) =>
    service.repo.createWorldItem(input)
  );
  ipcMain.handle("worldItems:update", (_event, worldItemId: string, input: Parameters<typeof service.repo.updateWorldItem>[1]) =>
    service.repo.updateWorldItem(worldItemId, input)
  );
  ipcMain.handle("outlines:list", (_event, projectId: string) => service.repo.listOutlines(projectId));
  ipcMain.handle("outlines:create", (_event, input: { projectId: string; chapterId?: string | null; title: string; content?: string }) =>
    service.repo.createOutline(input)
  );
  ipcMain.handle("outlines:update", (_event, outlineId: string, input: Parameters<typeof service.repo.updateOutline>[1]) =>
    service.repo.updateOutline(outlineId, input)
  );
  ipcMain.handle("foreshadows:list", (_event, projectId: string) => service.repo.listForeshadows(projectId));
  ipcMain.handle("foreshadows:create", (_event, input: { projectId: string; chapterId?: string | null; title: string; note?: string }) =>
    service.repo.createForeshadow(input)
  );
  ipcMain.handle("foreshadows:update", (_event, foreshadowId: string, input: Parameters<typeof service.repo.updateForeshadow>[1]) =>
    service.repo.updateForeshadow(foreshadowId, input)
  );
  ipcMain.handle("foreshadows:updateStatus", (_event, foreshadowId: string, status: "open" | "resolved") =>
    service.repo.updateForeshadowStatus(foreshadowId, status)
  );
  ipcMain.handle("agentRuns:list", (_event, chapterId: string) => service.repo.listAgentRuns(chapterId));
  ipcMain.handle("agent:runChapterPipeline", (_event, input: { projectId: string; chapterId: string; useMock: boolean }) =>
    service.runAgentPipeline(input)
  );
  ipcMain.handle("generationSteps:listRuns", (_event, projectId: string) => service.listGenerationStepRuns(projectId));
  ipcMain.handle("generationSteps:runArchitecture", (_event, input: { projectId: string; useMock: boolean; userNote?: string }) =>
    service.runArchitectureStep(input)
  );
  ipcMain.handle("generationSteps:runDirectory", (_event, input: { projectId: string; useMock: boolean; userNote?: string }) =>
    service.runDirectoryStep(input)
  );
  ipcMain.handle(
    "generationSteps:runChapterDraft",
    (_event, input: { projectId: string; chapterId: string; useMock: boolean; userNote?: string }) => service.runChapterDraftStep(input)
  );
  ipcMain.handle(
    "generationSteps:finalizeChapter",
    (_event, input: { projectId: string; chapterId: string; useMock: boolean; userNote?: string }) => service.runFinalizeChapterStep(input)
  );

  ipcMain.handle("settings:getModelConfig", () => service.getModelConfig());
  ipcMain.handle("settings:saveModelConfig", (_event, input) => service.saveModelConfig(input));
  ipcMain.handle("settings:listModels", (_event, input) => service.listModels(input));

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
