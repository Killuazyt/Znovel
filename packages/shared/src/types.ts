export type EntityId = string;

export interface Project {
  id: EntityId;
  title: string;
  premise: string;
  language: "zh" | "en";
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
  summary: string;
  createdAt: string;
  updatedAt: string;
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

