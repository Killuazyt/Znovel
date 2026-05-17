import { contextBridge, ipcRenderer } from "electron";
import type { Chapter, ChapterPipelineResult, MemoryEntry, OpenAICompatibleConfig, Project } from "@znovel/shared";

const api = {
  projects: {
    list: (): Promise<Project[]> => ipcRenderer.invoke("projects:list"),
    create: (input: { title: string; premise?: string }): Promise<Project> => ipcRenderer.invoke("projects:create", input),
    update: (projectId: string, input: { title?: string; premise?: string }): Promise<Project> =>
      ipcRenderer.invoke("projects:update", projectId, input)
  },
  chapters: {
    list: (projectId: string): Promise<Chapter[]> => ipcRenderer.invoke("chapters:list", projectId),
    create: (input: { projectId: string; title?: string }): Promise<Chapter> => ipcRenderer.invoke("chapters:create", input),
    update: (chapterId: string, input: { title?: string; markdown?: string }): Promise<Chapter> =>
      ipcRenderer.invoke("chapters:update", chapterId, input),
    exportMarkdown: (chapterId: string): Promise<string | null> => ipcRenderer.invoke("chapters:exportMarkdown", chapterId)
  },
  memories: {
    list: (projectId: string): Promise<MemoryEntry[]> => ipcRenderer.invoke("memories:list", projectId)
  },
  agent: {
    runChapterPipeline: (input: { projectId: string; chapterId: string; useMock: boolean }): Promise<ChapterPipelineResult> =>
      ipcRenderer.invoke("agent:runChapterPipeline", input)
  },
  settings: {
    getModelConfig: (): Promise<OpenAICompatibleConfig> => ipcRenderer.invoke("settings:getModelConfig"),
    saveModelConfig: (input: OpenAICompatibleConfig): Promise<OpenAICompatibleConfig> =>
      ipcRenderer.invoke("settings:saveModelConfig", input)
  }
};

contextBridge.exposeInMainWorld("znovel", api);

export type ZnovelApi = typeof api;

