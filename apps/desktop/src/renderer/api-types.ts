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

export interface ZnovelApi {
  projects: {
    list: () => Promise<Project[]>;
    create: (input: {
      title: string;
      premise?: string;
      genre?: string;
      targetChapters?: number;
      targetWordsPerChapter?: number;
      status?: Project["status"];
    }) => Promise<Project>;
    update: (
      projectId: string,
      input: Partial<Pick<Project, "title" | "premise" | "genre" | "targetChapters" | "targetWordsPerChapter" | "status">>
    ) => Promise<Project>;
    exportBook: (projectId: string, format: "markdown" | "txt") => Promise<string | null>;
    exportPackage: (projectId: string) => Promise<string | null>;
    importPackage: () => Promise<ProjectImportResult | null>;
    importTextChapters: (projectId: string) => Promise<PlainTextChapterImportResult | null>;
    backupToDirectory: (projectId: string) => Promise<string | null>;
  };
  chapters: {
    list: (projectId: string) => Promise<Chapter[]>;
    create: (input: { projectId: string; title?: string }) => Promise<Chapter>;
    update: (
      chapterId: string,
      input: Partial<
        Pick<Chapter, "title" | "markdown" | "draftMarkdown" | "acceptedMarkdown" | "reviewNotes" | "summary" | "status" | "generationStatus">
      >
    ) => Promise<Chapter>;
    exportMarkdown: (chapterId: string) => Promise<string | null>;
  };
  storyBible: {
    get: (projectId: string) => Promise<StoryBible>;
    update: (
      projectId: string,
      input: Partial<Pick<StoryBible, "coreSeed" | "worldview" | "characterMotivations" | "trilogyStructure">>
    ) => Promise<StoryBible>;
  };
  generationConfigs: {
    list: (projectId: string) => Promise<GenerationConfig[]>;
    create: (input: {
      projectId: string;
      name: string;
      baseURL: string;
      model: string;
      role?: GenerationConfig["role"];
      temperature?: number;
      maxTokens?: number;
    }) => Promise<GenerationConfig>;
    update: (
      configId: string,
      input: Partial<Pick<GenerationConfig, "name" | "baseURL" | "model" | "role" | "temperature" | "maxTokens">>
    ) => Promise<GenerationConfig>;
  };
  knowledgeDocuments: {
    list: (projectId: string) => Promise<KnowledgeDocument[]>;
    create: (input: {
      projectId: string;
      title: string;
      source?: string;
      content?: string;
      segmentStatus?: KnowledgeDocument["segmentStatus"];
    }) => Promise<KnowledgeDocument>;
    update: (
      documentId: string,
      input: Partial<Pick<KnowledgeDocument, "title" | "source" | "content" | "segmentStatus">>
    ) => Promise<KnowledgeDocument>;
  };
  knowledge: {
    importFile: (projectId: string) => Promise<KnowledgeDocument | null>;
    search: (projectId: string, query: string, limit?: number) => Promise<KnowledgeSearchResult[]>;
    listChunks: (documentId: string) => Promise<KnowledgeChunk[]>;
    delete: (documentId: string) => Promise<void>;
    listChapterReferences: (chapterId: string) => Promise<ChapterKnowledgeReference[]>;
  };
  conversation: {
    list: (projectId: string) => Promise<ConversationMessage[]>;
    create: (input: {
      projectId: string;
      role: ConversationMessage["role"];
      content: string;
      toolName?: string | null;
    }) => Promise<ConversationMessage>;
    listToolRuns: (projectId: string) => Promise<ConversationToolRun[]>;
    previewAction: (input: {
      projectId: string;
      message: string;
      useMock: boolean;
      chapterId?: string | null;
    }) => Promise<ConversationSendResult>;
    confirmAction: (input: {
      projectId: string;
      action: ConversationDraftAction;
      useMock: boolean;
    }) => Promise<{ run: ConversationToolRun; outputSummary: string }>;
  };
  characters: {
    list: (projectId: string) => Promise<CharacterProfile[]>;
    create: (input: { projectId: string; name: string; role?: string; description?: string }) => Promise<CharacterProfile>;
    update: (characterId: string, input: Partial<Pick<CharacterProfile, "name" | "role" | "description">>) => Promise<CharacterProfile>;
  };
  worldItems: {
    list: (projectId: string) => Promise<WorldItem[]>;
    create: (input: { projectId: string; name: string; category?: string; content?: string }) => Promise<WorldItem>;
    update: (worldItemId: string, input: Partial<Pick<WorldItem, "name" | "category" | "content">>) => Promise<WorldItem>;
  };
  outlines: {
    list: (projectId: string) => Promise<OutlineItem[]>;
    create: (input: { projectId: string; chapterId?: string | null; title: string; content?: string }) => Promise<OutlineItem>;
    update: (outlineId: string, input: Partial<Pick<OutlineItem, "chapterId" | "title" | "content">>) => Promise<OutlineItem>;
  };
  foreshadows: {
    list: (projectId: string) => Promise<Foreshadow[]>;
    create: (input: { projectId: string; chapterId?: string | null; title: string; note?: string }) => Promise<Foreshadow>;
    update: (foreshadowId: string, input: Partial<Pick<Foreshadow, "chapterId" | "title" | "status" | "note">>) => Promise<Foreshadow>;
    updateStatus: (foreshadowId: string, status: Foreshadow["status"]) => Promise<Foreshadow>;
  };
  memories: {
    list: (projectId: string) => Promise<MemoryEntry[]>;
  };
  memorySuggestions: {
    list: (projectId: string) => Promise<MemorySuggestion[]>;
    accept: (suggestionId: string) => Promise<{ suggestion: MemorySuggestion; memory: MemoryEntry }>;
    reject: (suggestionId: string) => Promise<MemorySuggestion>;
  };
  agent: {
    runChapterPipeline: (input: { projectId: string; chapterId: string; useMock: boolean }) => Promise<ChapterPipelineResult>;
  };
  generationSteps: {
    listRuns: (projectId: string) => Promise<GenerationStepRun[]>;
    runArchitecture: (input: { projectId: string; useMock: boolean; userNote?: string }) => Promise<ArchitectureGenerationResult>;
    runDirectory: (input: { projectId: string; useMock: boolean; userNote?: string }) => Promise<DirectoryGenerationResult>;
    runChapterDraft: (input: {
      projectId: string;
      chapterId: string;
      useMock: boolean;
      userNote?: string;
    }) => Promise<ChapterDraftGenerationResult>;
    finalizeChapter: (input: {
      projectId: string;
      chapterId: string;
      useMock: boolean;
      userNote?: string;
    }) => Promise<FinalizeChapterResult>;
  };
  settings: {
    getModelConfig: () => Promise<OpenAICompatibleConfig>;
    saveModelConfig: (input: OpenAICompatibleConfig) => Promise<OpenAICompatibleConfig>;
    listModels: (input: OpenAICompatibleConfig) => Promise<string[]>;
  };
}
