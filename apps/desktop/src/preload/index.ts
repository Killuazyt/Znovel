import { contextBridge, ipcRenderer } from "electron";
import type {
  Chapter,
  ChapterPipelineResult,
  CharacterProfile,
  ConversationDraftAction,
  ConversationMessage,
  ConversationSendResult,
  ConversationToolRun,
  Foreshadow,
  GenerationConfig,
  ArchitectureGenerationResult,
  ChapterDraftGenerationResult,
  DirectoryGenerationResult,
  FinalizeChapterResult,
  GenerationStepRun,
  ChapterKnowledgeReference,
  KnowledgeChunk,
  KnowledgeDocument,
  KnowledgeSearchResult,
  MemoryEntry,
  MemorySuggestion,
  OpenAICompatibleConfig,
  OutlineItem,
  PlainTextChapterImportResult,
  Project,
  ProjectImportResult,
  StoryBible,
  WorldItem
} from "@znovel/shared";

const api = {
  projects: {
    list: (): Promise<Project[]> => ipcRenderer.invoke("projects:list"),
    create: (input: {
      title: string;
      premise?: string;
      genre?: string;
      targetChapters?: number;
      targetWordsPerChapter?: number;
      status?: Project["status"];
    }): Promise<Project> => ipcRenderer.invoke("projects:create", input),
    update: (
      projectId: string,
      input: Partial<Pick<Project, "title" | "premise" | "genre" | "targetChapters" | "targetWordsPerChapter" | "status">>
    ): Promise<Project> =>
      ipcRenderer.invoke("projects:update", projectId, input),
    exportBook: (projectId: string, format: "markdown" | "txt"): Promise<string | null> =>
      ipcRenderer.invoke("projects:exportBook", projectId, format),
    exportPackage: (projectId: string): Promise<string | null> => ipcRenderer.invoke("projects:exportPackage", projectId),
    importPackage: (): Promise<ProjectImportResult | null> => ipcRenderer.invoke("projects:importPackage"),
    importTextChapters: (projectId: string): Promise<PlainTextChapterImportResult | null> =>
      ipcRenderer.invoke("projects:importTextChapters", projectId),
    backupToDirectory: (projectId: string): Promise<string | null> => ipcRenderer.invoke("projects:backupToDirectory", projectId)
  },
  chapters: {
    list: (projectId: string): Promise<Chapter[]> => ipcRenderer.invoke("chapters:list", projectId),
    create: (input: { projectId: string; title?: string }): Promise<Chapter> => ipcRenderer.invoke("chapters:create", input),
    update: (
      chapterId: string,
      input: Partial<
        Pick<Chapter, "title" | "markdown" | "draftMarkdown" | "acceptedMarkdown" | "reviewNotes" | "summary" | "status" | "generationStatus">
      >
    ): Promise<Chapter> =>
      ipcRenderer.invoke("chapters:update", chapterId, input),
    exportMarkdown: (chapterId: string): Promise<string | null> => ipcRenderer.invoke("chapters:exportMarkdown", chapterId)
  },
  storyBible: {
    get: (projectId: string): Promise<StoryBible> => ipcRenderer.invoke("storyBible:get", projectId),
    update: (
      projectId: string,
      input: Partial<Pick<StoryBible, "coreSeed" | "worldview" | "characterMotivations" | "trilogyStructure">>
    ): Promise<StoryBible> => ipcRenderer.invoke("storyBible:update", projectId, input)
  },
  generationConfigs: {
    list: (projectId: string): Promise<GenerationConfig[]> => ipcRenderer.invoke("generationConfigs:list", projectId),
    create: (input: {
      projectId: string;
      name: string;
      baseURL: string;
      model: string;
      role?: GenerationConfig["role"];
      temperature?: number;
      maxTokens?: number;
    }): Promise<GenerationConfig> => ipcRenderer.invoke("generationConfigs:create", input),
    update: (
      configId: string,
      input: Partial<Pick<GenerationConfig, "name" | "baseURL" | "model" | "role" | "temperature" | "maxTokens">>
    ): Promise<GenerationConfig> => ipcRenderer.invoke("generationConfigs:update", configId, input)
  },
  knowledgeDocuments: {
    list: (projectId: string): Promise<KnowledgeDocument[]> => ipcRenderer.invoke("knowledgeDocuments:list", projectId),
    create: (input: {
      projectId: string;
      title: string;
      source?: string;
      content?: string;
      segmentStatus?: KnowledgeDocument["segmentStatus"];
    }): Promise<KnowledgeDocument> => ipcRenderer.invoke("knowledgeDocuments:create", input),
    update: (
      documentId: string,
      input: Partial<Pick<KnowledgeDocument, "title" | "source" | "content" | "segmentStatus">>
    ): Promise<KnowledgeDocument> => ipcRenderer.invoke("knowledgeDocuments:update", documentId, input)
  },
  knowledge: {
    importFile: (projectId: string): Promise<KnowledgeDocument | null> => ipcRenderer.invoke("knowledge:importFile", projectId),
    search: (projectId: string, query: string, limit?: number): Promise<KnowledgeSearchResult[]> =>
      ipcRenderer.invoke("knowledge:search", projectId, query, limit),
    listChunks: (documentId: string): Promise<KnowledgeChunk[]> => ipcRenderer.invoke("knowledge:listChunks", documentId),
    delete: (documentId: string): Promise<void> => ipcRenderer.invoke("knowledge:delete", documentId),
    listChapterReferences: (chapterId: string): Promise<ChapterKnowledgeReference[]> =>
      ipcRenderer.invoke("knowledge:listChapterReferences", chapterId)
  },
  conversation: {
    list: (projectId: string): Promise<ConversationMessage[]> => ipcRenderer.invoke("conversation:list", projectId),
    create: (input: {
      projectId: string;
      role: ConversationMessage["role"];
      content: string;
      toolName?: string | null;
    }): Promise<ConversationMessage> => ipcRenderer.invoke("conversation:create", input)
    ,
    listToolRuns: (projectId: string): Promise<ConversationToolRun[]> => ipcRenderer.invoke("conversation:listToolRuns", projectId),
    previewAction: (input: {
      projectId: string;
      message: string;
      useMock: boolean;
      chapterId?: string | null;
    }): Promise<ConversationSendResult> => ipcRenderer.invoke("conversation:previewAction", input),
    confirmAction: (input: {
      projectId: string;
      action: ConversationDraftAction;
      useMock: boolean;
    }): Promise<{ run: ConversationToolRun; outputSummary: string }> => ipcRenderer.invoke("conversation:confirmAction", input)
  },
  characters: {
    list: (projectId: string): Promise<CharacterProfile[]> => ipcRenderer.invoke("characters:list", projectId),
    create: (input: { projectId: string; name: string; role?: string; description?: string }): Promise<CharacterProfile> =>
      ipcRenderer.invoke("characters:create", input),
    update: (characterId: string, input: Partial<Pick<CharacterProfile, "name" | "role" | "description">>): Promise<CharacterProfile> =>
      ipcRenderer.invoke("characters:update", characterId, input)
  },
  worldItems: {
    list: (projectId: string): Promise<WorldItem[]> => ipcRenderer.invoke("worldItems:list", projectId),
    create: (input: { projectId: string; name: string; category?: string; content?: string }): Promise<WorldItem> =>
      ipcRenderer.invoke("worldItems:create", input),
    update: (worldItemId: string, input: Partial<Pick<WorldItem, "name" | "category" | "content">>): Promise<WorldItem> =>
      ipcRenderer.invoke("worldItems:update", worldItemId, input)
  },
  outlines: {
    list: (projectId: string): Promise<OutlineItem[]> => ipcRenderer.invoke("outlines:list", projectId),
    create: (input: { projectId: string; chapterId?: string | null; title: string; content?: string }): Promise<OutlineItem> =>
      ipcRenderer.invoke("outlines:create", input),
    update: (outlineId: string, input: Partial<Pick<OutlineItem, "chapterId" | "title" | "content">>): Promise<OutlineItem> =>
      ipcRenderer.invoke("outlines:update", outlineId, input)
  },
  foreshadows: {
    list: (projectId: string): Promise<Foreshadow[]> => ipcRenderer.invoke("foreshadows:list", projectId),
    create: (input: { projectId: string; chapterId?: string | null; title: string; note?: string }): Promise<Foreshadow> =>
      ipcRenderer.invoke("foreshadows:create", input),
    update: (foreshadowId: string, input: Partial<Pick<Foreshadow, "chapterId" | "title" | "status" | "note">>): Promise<Foreshadow> =>
      ipcRenderer.invoke("foreshadows:update", foreshadowId, input),
    updateStatus: (foreshadowId: string, status: Foreshadow["status"]): Promise<Foreshadow> =>
      ipcRenderer.invoke("foreshadows:updateStatus", foreshadowId, status)
  },
  memories: {
    list: (projectId: string): Promise<MemoryEntry[]> => ipcRenderer.invoke("memories:list", projectId)
  },
  memorySuggestions: {
    list: (projectId: string): Promise<MemorySuggestion[]> => ipcRenderer.invoke("memorySuggestions:list", projectId),
    accept: (suggestionId: string): Promise<{ suggestion: MemorySuggestion; memory: MemoryEntry }> =>
      ipcRenderer.invoke("memorySuggestions:accept", suggestionId),
    reject: (suggestionId: string): Promise<MemorySuggestion> => ipcRenderer.invoke("memorySuggestions:reject", suggestionId)
  },
  agent: {
    runChapterPipeline: (input: { projectId: string; chapterId: string; useMock: boolean }): Promise<ChapterPipelineResult> =>
      ipcRenderer.invoke("agent:runChapterPipeline", input)
  },
  generationSteps: {
    listRuns: (projectId: string): Promise<GenerationStepRun[]> => ipcRenderer.invoke("generationSteps:listRuns", projectId),
    runArchitecture: (input: { projectId: string; useMock: boolean; userNote?: string }): Promise<ArchitectureGenerationResult> =>
      ipcRenderer.invoke("generationSteps:runArchitecture", input),
    runDirectory: (input: { projectId: string; useMock: boolean; userNote?: string }): Promise<DirectoryGenerationResult> =>
      ipcRenderer.invoke("generationSteps:runDirectory", input),
    runChapterDraft: (input: {
      projectId: string;
      chapterId: string;
      useMock: boolean;
      userNote?: string;
    }): Promise<ChapterDraftGenerationResult> => ipcRenderer.invoke("generationSteps:runChapterDraft", input),
    finalizeChapter: (input: {
      projectId: string;
      chapterId: string;
      useMock: boolean;
      userNote?: string;
    }): Promise<FinalizeChapterResult> => ipcRenderer.invoke("generationSteps:finalizeChapter", input)
  },
  settings: {
    getModelConfig: (): Promise<OpenAICompatibleConfig> => ipcRenderer.invoke("settings:getModelConfig"),
    saveModelConfig: (input: OpenAICompatibleConfig): Promise<OpenAICompatibleConfig> =>
      ipcRenderer.invoke("settings:saveModelConfig", input),
    listModels: (input: OpenAICompatibleConfig): Promise<string[]> => ipcRenderer.invoke("settings:listModels", input)
  }
};

contextBridge.exposeInMainWorld("znovel", api);

export type ZnovelApi = typeof api;
