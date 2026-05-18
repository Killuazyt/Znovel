const { contextBridge, ipcRenderer } = require("electron");

const api = {
  projects: {
    list: () => ipcRenderer.invoke("projects:list"),
    create: (input) => ipcRenderer.invoke("projects:create", input),
    update: (projectId, input) => ipcRenderer.invoke("projects:update", projectId, input)
  },
  chapters: {
    list: (projectId) => ipcRenderer.invoke("chapters:list", projectId),
    create: (input) => ipcRenderer.invoke("chapters:create", input),
    update: (chapterId, input) => ipcRenderer.invoke("chapters:update", chapterId, input),
    exportMarkdown: (chapterId) => ipcRenderer.invoke("chapters:exportMarkdown", chapterId)
  },
  memories: {
    list: (projectId) => ipcRenderer.invoke("memories:list", projectId)
  },
  agent: {
    runChapterPipeline: (input) => ipcRenderer.invoke("agent:runChapterPipeline", input)
  },
  settings: {
    getModelConfig: () => ipcRenderer.invoke("settings:getModelConfig"),
    saveModelConfig: (input) => ipcRenderer.invoke("settings:saveModelConfig", input)
  }
};

contextBridge.exposeInMainWorld("znovel", api);

