export type EntityId = string;

export interface Project {
  id: EntityId;
  title: string;
  premise: string;
  language: "zh" | "en";
  genre: string;
  targetChapters: number;
  targetWordsPerChapter: number;
  status: "planning" | "drafting" | "reviewing" | "completed" | "archived";
  createdAt: string;
  updatedAt: string;
}

export interface Volume {
  id: EntityId;
  projectId: EntityId;
  title: string;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface Chapter {
  id: EntityId;
  projectId: EntityId;
  volumeId: EntityId | null;
  title: string;
  position: number;
  status: "draft" | "reviewed" | "accepted";
  markdown: string;
  draftMarkdown: string;
  acceptedMarkdown: string;
  reviewNotes: string;
  generationStatus: "idle" | "generating" | "draft_ready" | "accepted" | "failed";
  summary: string;
  createdAt: string;
  updatedAt: string;
}

export interface GenerationConfig {
  id: EntityId;
  projectId: EntityId;
  name: string;
  baseURL: string;
  model: string;
  role: "default" | "architecture" | "directory" | "draft" | "review" | "summary";
  temperature: number;
  maxTokens: number;
  createdAt: string;
  updatedAt: string;
}

export interface StoryBible {
  id: EntityId;
  projectId: EntityId;
  coreSeed: string;
  worldview: string;
  characterMotivations: string;
  trilogyStructure: string;
  createdAt: string;
  updatedAt: string;
}

export interface KnowledgeDocument {
  id: EntityId;
  projectId: EntityId;
  title: string;
  source: string;
  content: string;
  segmentStatus: "pending" | "segmented" | "failed";
  createdAt: string;
  updatedAt: string;
}

export interface ConversationMessage {
  id: EntityId;
  projectId: EntityId;
  role: "user" | "assistant" | "system" | "tool";
  content: string;
  toolName: string | null;
  createdAt: string;
}

export type GenerationStepKind = "architecture" | "directory" | "chapterDraft" | "finalizeMemory";
export type GenerationStepStatus = "running" | "succeeded" | "failed";

export interface GenerationStepRun {
  id: EntityId;
  projectId: EntityId;
  chapterId: EntityId | null;
  step: GenerationStepKind;
  status: GenerationStepStatus;
  model: string;
  inputSummary: string;
  outputSummary: string;
  error: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ArchitectureGenerationResult {
  storyBible: Pick<StoryBible, "coreSeed" | "worldview" | "characterMotivations" | "trilogyStructure">;
  characters: Array<Pick<CharacterProfile, "name" | "role" | "description">>;
  worldItems: Array<Pick<WorldItem, "name" | "category" | "content">>;
  summary: string;
}

export interface DirectoryGenerationResult {
  chapters: Array<{ title: string; outline: string; hook: string }>;
  foreshadows: Array<{ title: string; note: string; chapterTitle?: string }>;
  summary: string;
}

export interface ChapterDraftGenerationResult {
  chapterId: EntityId;
  draftMarkdown: string;
  reviewNotes: string;
  summary: string;
}

export interface FinalizeChapterResult {
  chapterId: EntityId;
  acceptedMarkdown: string;
  summary: string;
  reviewNotes: string;
  memoriesToCreate: Array<Pick<MemoryEntry, "category" | "subject" | "content">>;
  foreshadowsToResolve: string[];
}

export interface CharacterProfile {
  id: EntityId;
  projectId: EntityId;
  name: string;
  role: string;
  description: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorldItem {
  id: EntityId;
  projectId: EntityId;
  name: string;
  category: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface OutlineItem {
  id: EntityId;
  projectId: EntityId;
  chapterId: EntityId | null;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface Foreshadow {
  id: EntityId;
  projectId: EntityId;
  chapterId: EntityId | null;
  title: string;
  status: "open" | "resolved";
  note: string;
  createdAt: string;
  updatedAt: string;
}

export interface MemoryEntry {
  id: EntityId;
  projectId: EntityId;
  chapterId: EntityId | null;
  category: "summary" | "character_state" | "world_rule" | "foreshadow" | "style" | "note";
  subject: string;
  content: string;
  createdAt: string;
}

export type AgentStepName = "planner" | "writer" | "reviewer" | "archivist";
export type AgentRunStatus = "running" | "succeeded" | "failed";

export interface AgentStepResult {
  step: AgentStepName;
  title: string;
  output: string;
  startedAt: string;
  finishedAt: string;
}

export interface AgentRun {
  id: EntityId;
  projectId: EntityId;
  chapterId: EntityId;
  status: AgentRunStatus;
  model: string;
  promptSummary: string;
  stepsJson: string;
  finalMarkdown: string;
  error: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OpenAICompatibleConfig {
  baseURL: string;
  model: string;
  apiKey?: string;
  temperature?: number;
}

export interface ChapterPipelineInput {
  project: Project;
  chapter: Chapter;
  recentChapters: Chapter[];
  characters: CharacterProfile[];
  worldItems: WorldItem[];
  outlines: OutlineItem[];
  foreshadows: Foreshadow[];
  memories: MemoryEntry[];
}

export interface ChapterPipelineResult {
  steps: AgentStepResult[];
  finalMarkdown: string;
  review: string;
  memoriesToCreate: Array<Pick<MemoryEntry, "category" | "subject" | "content">>;
}
