import type {
  Chapter,
  ChapterPipelineResult,
  CharacterProfile,
  ConversationMessage,
  Foreshadow,
  GenerationConfig,
  ArchitectureGenerationResult,
  ChapterDraftGenerationResult,
  DirectoryGenerationResult,
  FinalizeChapterResult,
  GenerationStepRun,
  KnowledgeDocument,
  MemoryEntry,
  OpenAICompatibleConfig,
  OutlineItem,
  Project,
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
  conversation: {
    list: (projectId: string) => Promise<ConversationMessage[]>;
    create: (input: {
      projectId: string;
      role: ConversationMessage["role"];
      content: string;
      toolName?: string | null;
    }) => Promise<ConversationMessage>;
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
