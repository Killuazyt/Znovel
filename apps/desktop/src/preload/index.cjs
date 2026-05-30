const { contextBridge, ipcRenderer } = require("electron");

const api = {
  projects: {
    list: () => ipcRenderer.invoke("projects:list"),
    create: (input) => ipcRenderer.invoke("projects:create", input),
    update: (projectId, input) => ipcRenderer.invoke("projects:update", projectId, input),
    exportBook: (projectId, format) => ipcRenderer.invoke("projects:exportBook", projectId, format),
    exportPackage: (projectId) => ipcRenderer.invoke("projects:exportPackage", projectId),
    importPackage: () => ipcRenderer.invoke("projects:importPackage"),
    importTextChapters: (projectId) => ipcRenderer.invoke("projects:importTextChapters", projectId),
    backupToDirectory: (projectId) => ipcRenderer.invoke("projects:backupToDirectory", projectId)
  },
  chapters: {
    list: (projectId) => ipcRenderer.invoke("chapters:list", projectId),
    create: (input) => ipcRenderer.invoke("chapters:create", input),
    update: (chapterId, input) => ipcRenderer.invoke("chapters:update", chapterId, input),
    exportMarkdown: (chapterId) => ipcRenderer.invoke("chapters:exportMarkdown", chapterId)
  },
  storyBible: {
    get: (projectId) => ipcRenderer.invoke("storyBible:get", projectId),
    update: (projectId, input) => ipcRenderer.invoke("storyBible:update", projectId, input)
  },
  generationConfigs: {
    list: (projectId) => ipcRenderer.invoke("generationConfigs:list", projectId),
    create: (input) => ipcRenderer.invoke("generationConfigs:create", input),
    update: (configId, input) => ipcRenderer.invoke("generationConfigs:update", configId, input)
  },
  knowledgeDocuments: {
    list: (projectId) => ipcRenderer.invoke("knowledgeDocuments:list", projectId),
    create: (input) => ipcRenderer.invoke("knowledgeDocuments:create", input),
    update: (documentId, input) => ipcRenderer.invoke("knowledgeDocuments:update", documentId, input)
  },
  knowledge: {
    importFile: (projectId) => ipcRenderer.invoke("knowledge:importFile", projectId),
    search: (projectId, query, limit) => ipcRenderer.invoke("knowledge:search", projectId, query, limit),
    listChunks: (documentId) => ipcRenderer.invoke("knowledge:listChunks", documentId),
    delete: (documentId) => ipcRenderer.invoke("knowledge:delete", documentId),
    listChapterReferences: (chapterId) => ipcRenderer.invoke("knowledge:listChapterReferences", chapterId)
  },
  conversation: {
    list: (projectId) => ipcRenderer.invoke("conversation:list", projectId),
    create: (input) => ipcRenderer.invoke("conversation:create", input),
    listToolRuns: (projectId) => ipcRenderer.invoke("conversation:listToolRuns", projectId),
    previewAction: (input) => ipcRenderer.invoke("conversation:previewAction", input),
    confirmAction: (input) => ipcRenderer.invoke("conversation:confirmAction", input)
  },
  characters: {
    list: (projectId) => ipcRenderer.invoke("characters:list", projectId),
    create: (input) => ipcRenderer.invoke("characters:create", input),
    update: (characterId, input) => ipcRenderer.invoke("characters:update", characterId, input)
  },
  worldItems: {
    list: (projectId) => ipcRenderer.invoke("worldItems:list", projectId),
    create: (input) => ipcRenderer.invoke("worldItems:create", input),
    update: (worldItemId, input) => ipcRenderer.invoke("worldItems:update", worldItemId, input)
  },
  outlines: {
    list: (projectId) => ipcRenderer.invoke("outlines:list", projectId),
    create: (input) => ipcRenderer.invoke("outlines:create", input),
    update: (outlineId, input) => ipcRenderer.invoke("outlines:update", outlineId, input)
  },
  foreshadows: {
    list: (projectId) => ipcRenderer.invoke("foreshadows:list", projectId),
    create: (input) => ipcRenderer.invoke("foreshadows:create", input),
    update: (foreshadowId, input) => ipcRenderer.invoke("foreshadows:update", foreshadowId, input),
    updateStatus: (foreshadowId, status) => ipcRenderer.invoke("foreshadows:updateStatus", foreshadowId, status)
  },
  memories: {
    list: (projectId) => ipcRenderer.invoke("memories:list", projectId)
  },
  memorySuggestions: {
    list: (projectId) => ipcRenderer.invoke("memorySuggestions:list", projectId),
    accept: (suggestionId) => ipcRenderer.invoke("memorySuggestions:accept", suggestionId),
    reject: (suggestionId) => ipcRenderer.invoke("memorySuggestions:reject", suggestionId)
  },
  agent: {
    runChapterPipeline: (input) => ipcRenderer.invoke("agent:runChapterPipeline", input)
  },
  generationSteps: {
    listRuns: (projectId) => ipcRenderer.invoke("generationSteps:listRuns", projectId),
    runArchitecture: (input) => ipcRenderer.invoke("generationSteps:runArchitecture", input),
    runDirectory: (input) => ipcRenderer.invoke("generationSteps:runDirectory", input),
    runChapterDraft: (input) => ipcRenderer.invoke("generationSteps:runChapterDraft", input),
    finalizeChapter: (input) => ipcRenderer.invoke("generationSteps:finalizeChapter", input)
  },
  settings: {
    getModelConfig: () => ipcRenderer.invoke("settings:getModelConfig"),
    saveModelConfig: (input) => ipcRenderer.invoke("settings:saveModelConfig", input),
    listModels: (input) => ipcRenderer.invoke("settings:listModels", input)
  }
};

contextBridge.exposeInMainWorld("znovel", api);
