import { randomUUID } from "node:crypto";
import type {
  AgentRun,
  AgentRunStatus,
  Chapter,
  CharacterProfile,
  ConversationMessage,
  ConversationRiskLevel,
  ConversationToolName,
  ConversationToolRun,
  ConversationToolRunStatus,
  Foreshadow,
  GenerationConfig,
  GenerationStepKind,
  GenerationStepRun,
  GenerationStepStatus,
  ChapterKnowledgeReference,
  KnowledgeChunk,
  KnowledgeDocument,
  KnowledgeSearchResult,
  MemoryEntry,
  MemorySuggestion,
  OutlineItem,
  PlainTextChapterImportResult,
  Project,
  ProjectImportResult,
  ProjectPackage,
  StoryBible,
  Volume,
  WorldItem
} from "@znovel/shared";
import type { ZnovelDatabase } from "./database.js";

function now(): string {
  return new Date().toISOString();
}

function id(): string {
  return randomUUID();
}

function rowToProject(row: any): Project {
  return {
    id: row.id,
    title: row.title,
    premise: row.premise,
    language: row.language,
    genre: row.genre,
    targetChapters: row.target_chapters,
    targetWordsPerChapter: row.target_words_per_chapter,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function rowToChapter(row: any): Chapter {
  return {
    id: row.id,
    projectId: row.project_id,
    volumeId: row.volume_id,
    title: row.title,
    position: row.position,
    status: row.status,
    markdown: row.markdown,
    draftMarkdown: row.draft_markdown,
    acceptedMarkdown: row.accepted_markdown,
    reviewNotes: row.review_notes,
    generationStatus: row.generation_status,
    summary: row.summary,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function rowToGenerationConfig(row: any): GenerationConfig {
  return {
    id: row.id,
    projectId: row.project_id,
    name: row.name,
    baseURL: row.base_url,
    model: row.model,
    role: row.role,
    temperature: row.temperature,
    maxTokens: row.max_tokens,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function rowToStoryBible(row: any): StoryBible {
  return {
    id: row.id,
    projectId: row.project_id,
    coreSeed: row.core_seed,
    worldview: row.worldview,
    characterMotivations: row.character_motivations,
    trilogyStructure: row.trilogy_structure,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function rowToKnowledgeDocument(row: any): KnowledgeDocument {
  return {
    id: row.id,
    projectId: row.project_id,
    title: row.title,
    source: row.source,
    content: row.content,
    segmentStatus: row.segment_status,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function rowToKnowledgeChunk(row: any): KnowledgeChunk {
  return {
    id: row.id,
    projectId: row.project_id,
    documentId: row.document_id,
    position: row.position,
    content: row.content,
    tokenEstimate: row.token_estimate,
    createdAt: row.created_at
  };
}

function rowToKnowledgeSearchResult(row: any): KnowledgeSearchResult {
  return {
    chunk: rowToKnowledgeChunk(row),
    documentTitle: row.document_title,
    documentSource: row.document_source,
    rank: Number(row.rank ?? 0),
    snippet: row.snippet || row.content.slice(0, 180)
  };
}

function rowToChapterKnowledgeReference(row: any): ChapterKnowledgeReference {
  return {
    id: row.id,
    projectId: row.project_id,
    chapterId: row.chapter_id,
    chunkId: row.chunk_id,
    documentTitle: row.document_title,
    documentSource: row.document_source,
    snippet: row.snippet,
    createdAt: row.created_at
  };
}

function rowToConversationMessage(row: any): ConversationMessage {
  return {
    id: row.id,
    projectId: row.project_id,
    role: row.role,
    content: row.content,
    toolName: row.tool_name,
    createdAt: row.created_at
  };
}

function rowToConversationToolRun(row: any): ConversationToolRun {
  return {
    id: row.id,
    projectId: row.project_id,
    userMessageId: row.user_message_id,
    toolName: row.tool_name,
    status: row.status,
    riskLevel: row.risk_level,
    inputSummary: row.input_summary,
    outputSummary: row.output_summary,
    error: row.error,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function rowToCharacter(row: any): CharacterProfile {
  return {
    id: row.id,
    projectId: row.project_id,
    name: row.name,
    role: row.role,
    description: row.description,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function rowToWorldItem(row: any): WorldItem {
  return {
    id: row.id,
    projectId: row.project_id,
    name: row.name,
    category: row.category,
    content: row.content,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function rowToOutline(row: any): OutlineItem {
  return {
    id: row.id,
    projectId: row.project_id,
    chapterId: row.chapter_id,
    title: row.title,
    content: row.content,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function rowToForeshadow(row: any): Foreshadow {
  return {
    id: row.id,
    projectId: row.project_id,
    chapterId: row.chapter_id,
    title: row.title,
    status: row.status,
    note: row.note,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function rowToMemory(row: any): MemoryEntry {
  return {
    id: row.id,
    projectId: row.project_id,
    chapterId: row.chapter_id,
    category: row.category,
    subject: row.subject,
    content: row.content,
    createdAt: row.created_at
  };
}

function rowToMemorySuggestion(row: any): MemorySuggestion {
  return {
    id: row.id,
    projectId: row.project_id,
    chapterId: row.chapter_id,
    category: row.category,
    subject: row.subject,
    content: row.content,
    status: row.status,
    source: row.source,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function rowToAgentRun(row: any): AgentRun {
  return {
    id: row.id,
    projectId: row.project_id,
    chapterId: row.chapter_id,
    status: row.status,
    model: row.model,
    promptSummary: row.prompt_summary,
    stepsJson: row.steps_json,
    finalMarkdown: row.final_markdown,
    error: row.error,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function rowToGenerationStepRun(row: any): GenerationStepRun {
  return {
    id: row.id,
    projectId: row.project_id,
    chapterId: row.chapter_id,
    step: row.step,
    status: row.status,
    model: row.model,
    inputSummary: row.input_summary,
    outputSummary: row.output_summary,
    error: row.error,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function estimateTokens(text: string): number {
  const chinese = text.match(/[\u4e00-\u9fff]/g)?.length ?? 0;
  const latin = text.replace(/[\u4e00-\u9fff]/g, " ").trim().split(/\s+/).filter(Boolean).length;
  return Math.ceil(chinese / 1.6 + latin * 1.3);
}

function splitLongParagraph(paragraph: string, maxLength = 1200): string[] {
  const result: string[] = [];
  for (let index = 0; index < paragraph.length; index += maxLength) {
    const chunk = paragraph.slice(index, index + maxLength).trim();
    if (chunk) result.push(chunk);
  }
  return result;
}

function segmentKnowledgeContent(content: string): string[] {
  const normalized = content.replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
  if (!normalized) return [];

  const blocks = normalized
    .split(/(?=^#{1,6}\s+.+$)|\n{2,}/m)
    .map((block) => block.trim())
    .filter(Boolean)
    .flatMap((block) => (block.length > 1400 ? splitLongParagraph(block) : [block]));

  const chunks: string[] = [];
  let current = "";
  for (const block of blocks) {
    if (!current) {
      current = block;
      continue;
    }
    if (current.length + block.length + 2 <= 1200) {
      current = `${current}\n\n${block}`;
    } else {
      chunks.push(current);
      current = block;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

function chapterContent(chapter: Chapter): string {
  return chapter.acceptedMarkdown || chapter.draftMarkdown || chapter.markdown;
}

function buildChapterMarkdown(chapter: Chapter, headingLevel = 2): string {
  const prefix = "#".repeat(headingLevel);
  const content = chapterContent(chapter).trim();
  if (!content) {
    return `${prefix} ${chapter.title}`.trim();
  }
  if (content.startsWith("#")) {
    return content;
  }
  return `${prefix} ${chapter.title}\n\n${content}`;
}

function remapNullable(value: string | null, idMap: Map<string, string>): string | null {
  return value ? idMap.get(value) ?? null : null;
}

function normalizeFtsQuery(query: string): string {
  return query
    .replace(/["']/g, " ")
    .split(/\s+/)
    .map((term) => term.trim())
    .filter((term) => term.length > 0)
    .map((term) => `"${term.replace(/"/g, '""')}"`)
    .join(" OR ");
}

function likePattern(query: string): string {
  return `%${query.trim().slice(0, 80).replace(/[%_]/g, "\\$&")}%`;
}

export class ZnovelRepository {
  constructor(private readonly db: ZnovelDatabase) {}

  listProjects(): Project[] {
    return this.db.prepare("SELECT * FROM projects ORDER BY updated_at DESC").all().map(rowToProject);
  }

  getProject(projectId: string): Project | null {
    const row = this.db.prepare("SELECT * FROM projects WHERE id = ?").get(projectId);
    return row ? rowToProject(row) : null;
  }

  createProject(input: {
    title: string;
    premise?: string;
    language?: Project["language"];
    genre?: string;
    targetChapters?: number;
    targetWordsPerChapter?: number;
    status?: Project["status"];
  }): Project {
    const timestamp = now();
    const project: Project = {
      id: id(),
      title: input.title.trim() || "未命名作品",
      premise: input.premise?.trim() ?? "",
      language: input.language ?? "zh",
      genre: input.genre?.trim() ?? "",
      targetChapters: input.targetChapters ?? 20,
      targetWordsPerChapter: input.targetWordsPerChapter ?? 3000,
      status: input.status ?? "planning",
      createdAt: timestamp,
      updatedAt: timestamp
    };

    this.db
      .prepare(
        "INSERT INTO projects (id, title, premise, language, genre, target_chapters, target_words_per_chapter, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .run(
        project.id,
        project.title,
        project.premise,
        project.language,
        project.genre,
        project.targetChapters,
        project.targetWordsPerChapter,
        project.status,
        project.createdAt,
        project.updatedAt
      );

    return project;
  }

  updateProject(
    projectId: string,
    input: Partial<Pick<Project, "title" | "premise" | "genre" | "targetChapters" | "targetWordsPerChapter" | "status">>
  ): Project {
    const existing = this.getProject(projectId);
    if (!existing) {
      throw new Error("Project not found.");
    }

    const updated: Project = {
      ...existing,
      title: input.title?.trim() || existing.title,
      premise: input.premise ?? existing.premise,
      genre: input.genre ?? existing.genre,
      targetChapters: input.targetChapters ?? existing.targetChapters,
      targetWordsPerChapter: input.targetWordsPerChapter ?? existing.targetWordsPerChapter,
      status: input.status ?? existing.status,
      updatedAt: now()
    };

    this.db
      .prepare(
        "UPDATE projects SET title = ?, premise = ?, genre = ?, target_chapters = ?, target_words_per_chapter = ?, status = ?, updated_at = ? WHERE id = ?"
      )
      .run(
        updated.title,
        updated.premise,
        updated.genre,
        updated.targetChapters,
        updated.targetWordsPerChapter,
        updated.status,
        updated.updatedAt,
        projectId
      );

    return updated;
  }

  listVolumes(projectId: string): Volume[] {
    return this.db
      .prepare("SELECT * FROM volumes WHERE project_id = ? ORDER BY position ASC")
      .all(projectId)
      .map((row: any) => ({
        id: row.id,
        projectId: row.project_id,
        title: row.title,
        position: row.position,
        createdAt: row.created_at,
        updatedAt: row.updated_at
      }));
  }

  listChapters(projectId: string): Chapter[] {
    return this.db
      .prepare("SELECT * FROM chapters WHERE project_id = ? ORDER BY position ASC, created_at ASC")
      .all(projectId)
      .map(rowToChapter);
  }

  getChapter(chapterId: string): Chapter | null {
    const row = this.db.prepare("SELECT * FROM chapters WHERE id = ?").get(chapterId);
    return row ? rowToChapter(row) : null;
  }

  createChapter(input: { projectId: string; volumeId?: string | null; title?: string }): Chapter {
    const timestamp = now();
    const maxPosition = this.db
      .prepare("SELECT COALESCE(MAX(position), 0) AS max_position FROM chapters WHERE project_id = ?")
      .get(input.projectId) as { max_position: number };
    const chapter: Chapter = {
      id: id(),
      projectId: input.projectId,
      volumeId: input.volumeId ?? null,
      title: input.title?.trim() || `第 ${maxPosition.max_position + 1} 章`,
      position: maxPosition.max_position + 1,
      status: "draft",
      markdown: "",
      draftMarkdown: "",
      acceptedMarkdown: "",
      reviewNotes: "",
      generationStatus: "idle",
      summary: "",
      createdAt: timestamp,
      updatedAt: timestamp
    };

    this.db
      .prepare(
        "INSERT INTO chapters (id, project_id, volume_id, title, position, status, markdown, draft_markdown, accepted_markdown, review_notes, generation_status, summary, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .run(
        chapter.id,
        chapter.projectId,
        chapter.volumeId,
        chapter.title,
        chapter.position,
        chapter.status,
        chapter.markdown,
        chapter.draftMarkdown,
        chapter.acceptedMarkdown,
        chapter.reviewNotes,
        chapter.generationStatus,
        chapter.summary,
        chapter.createdAt,
        chapter.updatedAt
      );

    return chapter;
  }

  updateChapter(
    chapterId: string,
    input: Partial<
      Pick<Chapter, "title" | "markdown" | "draftMarkdown" | "acceptedMarkdown" | "reviewNotes" | "summary" | "status" | "generationStatus">
    >
  ): Chapter {
    const existing = this.getChapter(chapterId);
    if (!existing) {
      throw new Error("Chapter not found.");
    }

    const updated: Chapter = {
      ...existing,
      title: input.title?.trim() || existing.title,
      markdown: input.markdown ?? existing.markdown,
      draftMarkdown: input.draftMarkdown ?? input.markdown ?? existing.draftMarkdown,
      acceptedMarkdown: input.acceptedMarkdown ?? existing.acceptedMarkdown,
      reviewNotes: input.reviewNotes ?? existing.reviewNotes,
      summary: input.summary ?? existing.summary,
      status: input.status ?? existing.status,
      generationStatus: input.generationStatus ?? existing.generationStatus,
      updatedAt: now()
    };

    this.db
      .prepare(
        "UPDATE chapters SET title = ?, markdown = ?, draft_markdown = ?, accepted_markdown = ?, review_notes = ?, summary = ?, status = ?, generation_status = ?, updated_at = ? WHERE id = ?"
      )
      .run(
        updated.title,
        updated.markdown,
        updated.draftMarkdown,
        updated.acceptedMarkdown,
        updated.reviewNotes,
        updated.summary,
        updated.status,
        updated.generationStatus,
        updated.updatedAt,
        chapterId
      );

    return updated;
  }

  listCharacters(projectId: string): CharacterProfile[] {
    return this.db
      .prepare("SELECT * FROM characters WHERE project_id = ? ORDER BY updated_at DESC")
      .all(projectId)
      .map(rowToCharacter);
  }

  createCharacter(input: { projectId: string; name: string; role?: string; description?: string }): CharacterProfile {
    const timestamp = now();
    const character: CharacterProfile = {
      id: id(),
      projectId: input.projectId,
      name: input.name.trim() || "未命名角色",
      role: input.role?.trim() ?? "",
      description: input.description?.trim() ?? "",
      createdAt: timestamp,
      updatedAt: timestamp
    };

    this.db
      .prepare("INSERT INTO characters (id, project_id, name, role, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .run(character.id, character.projectId, character.name, character.role, character.description, character.createdAt, character.updatedAt);

    return character;
  }

  updateCharacter(
    characterId: string,
    input: Partial<Pick<CharacterProfile, "name" | "role" | "description">>
  ): CharacterProfile {
    const existing = this.db.prepare("SELECT * FROM characters WHERE id = ?").get(characterId);
    if (!existing) {
      throw new Error("Character not found.");
    }

    const character = rowToCharacter(existing);
    const updated: CharacterProfile = {
      ...character,
      name: input.name?.trim() || character.name,
      role: input.role ?? character.role,
      description: input.description ?? character.description,
      updatedAt: now()
    };

    this.db
      .prepare("UPDATE characters SET name = ?, role = ?, description = ?, updated_at = ? WHERE id = ?")
      .run(updated.name, updated.role, updated.description, updated.updatedAt, characterId);

    return updated;
  }

  listWorldItems(projectId: string): WorldItem[] {
    return this.db
      .prepare("SELECT * FROM world_items WHERE project_id = ? ORDER BY category ASC, updated_at DESC")
      .all(projectId)
      .map(rowToWorldItem);
  }

  createWorldItem(input: { projectId: string; name: string; category?: string; content?: string }): WorldItem {
    const timestamp = now();
    const item: WorldItem = {
      id: id(),
      projectId: input.projectId,
      name: input.name.trim() || "未命名设定",
      category: input.category?.trim() || "setting",
      content: input.content?.trim() ?? "",
      createdAt: timestamp,
      updatedAt: timestamp
    };

    this.db
      .prepare("INSERT INTO world_items (id, project_id, name, category, content, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .run(item.id, item.projectId, item.name, item.category, item.content, item.createdAt, item.updatedAt);

    return item;
  }

  updateWorldItem(worldItemId: string, input: Partial<Pick<WorldItem, "name" | "category" | "content">>): WorldItem {
    const existing = this.db.prepare("SELECT * FROM world_items WHERE id = ?").get(worldItemId);
    if (!existing) {
      throw new Error("World item not found.");
    }

    const item = rowToWorldItem(existing);
    const updated: WorldItem = {
      ...item,
      name: input.name?.trim() || item.name,
      category: input.category?.trim() || item.category,
      content: input.content ?? item.content,
      updatedAt: now()
    };

    this.db
      .prepare("UPDATE world_items SET name = ?, category = ?, content = ?, updated_at = ? WHERE id = ?")
      .run(updated.name, updated.category, updated.content, updated.updatedAt, worldItemId);

    return updated;
  }

  listOutlines(projectId: string): OutlineItem[] {
    return this.db
      .prepare("SELECT * FROM outlines WHERE project_id = ? ORDER BY updated_at DESC")
      .all(projectId)
      .map(rowToOutline);
  }

  createOutline(input: { projectId: string; chapterId?: string | null; title: string; content?: string }): OutlineItem {
    const timestamp = now();
    const outline: OutlineItem = {
      id: id(),
      projectId: input.projectId,
      chapterId: input.chapterId ?? null,
      title: input.title.trim() || "未命名大纲",
      content: input.content?.trim() ?? "",
      createdAt: timestamp,
      updatedAt: timestamp
    };

    this.db
      .prepare("INSERT INTO outlines (id, project_id, chapter_id, title, content, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .run(outline.id, outline.projectId, outline.chapterId, outline.title, outline.content, outline.createdAt, outline.updatedAt);

    return outline;
  }

  updateOutline(outlineId: string, input: Partial<Pick<OutlineItem, "chapterId" | "title" | "content">>): OutlineItem {
    const existing = this.db.prepare("SELECT * FROM outlines WHERE id = ?").get(outlineId);
    if (!existing) {
      throw new Error("Outline not found.");
    }

    const outline = rowToOutline(existing);
    const updated: OutlineItem = {
      ...outline,
      chapterId: input.chapterId !== undefined ? input.chapterId : outline.chapterId,
      title: input.title?.trim() || outline.title,
      content: input.content ?? outline.content,
      updatedAt: now()
    };

    this.db
      .prepare("UPDATE outlines SET chapter_id = ?, title = ?, content = ?, updated_at = ? WHERE id = ?")
      .run(updated.chapterId, updated.title, updated.content, updated.updatedAt, outlineId);

    return updated;
  }

  listForeshadows(projectId: string): Foreshadow[] {
    return this.db
      .prepare("SELECT * FROM foreshadows WHERE project_id = ? ORDER BY status ASC, updated_at DESC")
      .all(projectId)
      .map(rowToForeshadow);
  }

  createForeshadow(input: { projectId: string; chapterId?: string | null; title: string; note?: string }): Foreshadow {
    const timestamp = now();
    const foreshadow: Foreshadow = {
      id: id(),
      projectId: input.projectId,
      chapterId: input.chapterId ?? null,
      title: input.title.trim() || "未命名伏笔",
      status: "open",
      note: input.note?.trim() ?? "",
      createdAt: timestamp,
      updatedAt: timestamp
    };

    this.db
      .prepare("INSERT INTO foreshadows (id, project_id, chapter_id, title, status, note, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      .run(
        foreshadow.id,
        foreshadow.projectId,
        foreshadow.chapterId,
        foreshadow.title,
        foreshadow.status,
        foreshadow.note,
        foreshadow.createdAt,
        foreshadow.updatedAt
      );

    return foreshadow;
  }

  updateForeshadowStatus(foreshadowId: string, status: Foreshadow["status"]): Foreshadow {
    const row = this.db.prepare("SELECT * FROM foreshadows WHERE id = ?").get(foreshadowId);
    if (!row) {
      throw new Error("Foreshadow not found.");
    }

    const updatedAt = now();
    this.db.prepare("UPDATE foreshadows SET status = ?, updated_at = ? WHERE id = ?").run(status, updatedAt, foreshadowId);
    return rowToForeshadow({ ...(row as any), status, updated_at: updatedAt });
  }

  updateForeshadow(
    foreshadowId: string,
    input: Partial<Pick<Foreshadow, "chapterId" | "title" | "status" | "note">>
  ): Foreshadow {
    const existing = this.db.prepare("SELECT * FROM foreshadows WHERE id = ?").get(foreshadowId);
    if (!existing) {
      throw new Error("Foreshadow not found.");
    }

    const foreshadow = rowToForeshadow(existing);
    const updated: Foreshadow = {
      ...foreshadow,
      chapterId: input.chapterId !== undefined ? input.chapterId : foreshadow.chapterId,
      title: input.title?.trim() || foreshadow.title,
      status: input.status ?? foreshadow.status,
      note: input.note ?? foreshadow.note,
      updatedAt: now()
    };

    this.db
      .prepare("UPDATE foreshadows SET chapter_id = ?, title = ?, status = ?, note = ?, updated_at = ? WHERE id = ?")
      .run(updated.chapterId, updated.title, updated.status, updated.note, updated.updatedAt, foreshadowId);

    return updated;
  }

  listMemories(projectId: string, limit = 50): MemoryEntry[] {
    return this.db
      .prepare("SELECT * FROM memories WHERE project_id = ? ORDER BY created_at DESC LIMIT ?")
      .all(projectId, limit)
      .map(rowToMemory);
  }

  createMemory(input: {
    projectId: string;
    chapterId?: string | null;
    category: MemoryEntry["category"];
    subject: string;
    content: string;
  }): MemoryEntry {
    const memory: MemoryEntry = {
      id: id(),
      projectId: input.projectId,
      chapterId: input.chapterId ?? null,
      category: input.category,
      subject: input.subject,
      content: input.content,
      createdAt: now()
    };

    this.db
      .prepare("INSERT INTO memories (id, project_id, chapter_id, category, subject, content, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .run(memory.id, memory.projectId, memory.chapterId, memory.category, memory.subject, memory.content, memory.createdAt);

    return memory;
  }

  listMemorySuggestions(projectId: string, status?: MemorySuggestion["status"], limit = 100): MemorySuggestion[] {
    if (status) {
      return this.db
        .prepare("SELECT * FROM memory_suggestions WHERE project_id = ? AND status = ? ORDER BY created_at DESC LIMIT ?")
        .all(projectId, status, limit)
        .map(rowToMemorySuggestion);
    }
    return this.db
      .prepare("SELECT * FROM memory_suggestions WHERE project_id = ? ORDER BY created_at DESC LIMIT ?")
      .all(projectId, limit)
      .map(rowToMemorySuggestion);
  }

  createMemorySuggestion(input: {
    projectId: string;
    chapterId?: string | null;
    category: MemoryEntry["category"];
    subject: string;
    content: string;
    source?: MemorySuggestion["source"];
  }): MemorySuggestion {
    const timestamp = now();
    const suggestion: MemorySuggestion = {
      id: id(),
      projectId: input.projectId,
      chapterId: input.chapterId ?? null,
      category: input.category,
      subject: input.subject.trim() || "Untitled memory",
      content: input.content.trim(),
      status: "pending",
      source: input.source ?? "finalize",
      createdAt: timestamp,
      updatedAt: timestamp
    };

    this.db
      .prepare(
        "INSERT INTO memory_suggestions (id, project_id, chapter_id, category, subject, content, status, source, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .run(
        suggestion.id,
        suggestion.projectId,
        suggestion.chapterId,
        suggestion.category,
        suggestion.subject,
        suggestion.content,
        suggestion.status,
        suggestion.source,
        suggestion.createdAt,
        suggestion.updatedAt
      );

    return suggestion;
  }

  acceptMemorySuggestion(suggestionId: string): { suggestion: MemorySuggestion; memory: MemoryEntry } {
    const row = this.db.prepare("SELECT * FROM memory_suggestions WHERE id = ?").get(suggestionId);
    if (!row) {
      throw new Error("Memory suggestion not found.");
    }
    const current = rowToMemorySuggestion(row);
    if (current.status !== "pending") {
      throw new Error("Only pending memory suggestions can be accepted.");
    }
    const memory = this.createMemory({
      projectId: current.projectId,
      chapterId: current.chapterId,
      category: current.category,
      subject: current.subject,
      content: current.content
    });
    const timestamp = now();
    this.db
      .prepare("UPDATE memory_suggestions SET status = 'accepted', updated_at = ? WHERE id = ?")
      .run(timestamp, suggestionId);
    return {
      suggestion: { ...current, status: "accepted", updatedAt: timestamp },
      memory
    };
  }

  rejectMemorySuggestion(suggestionId: string): MemorySuggestion {
    const row = this.db.prepare("SELECT * FROM memory_suggestions WHERE id = ?").get(suggestionId);
    if (!row) {
      throw new Error("Memory suggestion not found.");
    }
    const current = rowToMemorySuggestion(row);
    if (current.status !== "pending") {
      throw new Error("Only pending memory suggestions can be rejected.");
    }
    const timestamp = now();
    this.db
      .prepare("UPDATE memory_suggestions SET status = 'rejected', updated_at = ? WHERE id = ?")
      .run(timestamp, suggestionId);
    return { ...current, status: "rejected", updatedAt: timestamp };
  }

  listGenerationConfigs(projectId: string): GenerationConfig[] {
    return this.db
      .prepare("SELECT * FROM generation_configs WHERE project_id = ? ORDER BY role ASC, updated_at DESC")
      .all(projectId)
      .map(rowToGenerationConfig);
  }

  createGenerationConfig(input: {
    projectId: string;
    name: string;
    baseURL: string;
    model: string;
    role?: GenerationConfig["role"];
    temperature?: number;
    maxTokens?: number;
  }): GenerationConfig {
    const timestamp = now();
    const config: GenerationConfig = {
      id: id(),
      projectId: input.projectId,
      name: input.name.trim() || "Default model",
      baseURL: input.baseURL.trim(),
      model: input.model.trim(),
      role: input.role ?? "default",
      temperature: input.temperature ?? 0.7,
      maxTokens: input.maxTokens ?? 4000,
      createdAt: timestamp,
      updatedAt: timestamp
    };

    this.db
      .prepare(
        "INSERT INTO generation_configs (id, project_id, name, base_url, model, role, temperature, max_tokens, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .run(
        config.id,
        config.projectId,
        config.name,
        config.baseURL,
        config.model,
        config.role,
        config.temperature,
        config.maxTokens,
        config.createdAt,
        config.updatedAt
      );

    return config;
  }

  updateGenerationConfig(
    configId: string,
    input: Partial<Pick<GenerationConfig, "name" | "baseURL" | "model" | "role" | "temperature" | "maxTokens">>
  ): GenerationConfig {
    const existing = this.db.prepare("SELECT * FROM generation_configs WHERE id = ?").get(configId);
    if (!existing) {
      throw new Error("Generation config not found.");
    }

    const updated: GenerationConfig = {
      ...rowToGenerationConfig(existing),
      name: input.name?.trim() || rowToGenerationConfig(existing).name,
      baseURL: input.baseURL?.trim() ?? rowToGenerationConfig(existing).baseURL,
      model: input.model?.trim() ?? rowToGenerationConfig(existing).model,
      role: input.role ?? rowToGenerationConfig(existing).role,
      temperature: input.temperature ?? rowToGenerationConfig(existing).temperature,
      maxTokens: input.maxTokens ?? rowToGenerationConfig(existing).maxTokens,
      updatedAt: now()
    };

    this.db
      .prepare("UPDATE generation_configs SET name = ?, base_url = ?, model = ?, role = ?, temperature = ?, max_tokens = ?, updated_at = ? WHERE id = ?")
      .run(updated.name, updated.baseURL, updated.model, updated.role, updated.temperature, updated.maxTokens, updated.updatedAt, configId);

    return updated;
  }

  getStoryBible(projectId: string): StoryBible {
    const existing = this.db.prepare("SELECT * FROM story_bibles WHERE project_id = ?").get(projectId);
    if (existing) {
      return rowToStoryBible(existing);
    }

    const timestamp = now();
    const bible: StoryBible = {
      id: id(),
      projectId,
      coreSeed: "",
      worldview: "",
      characterMotivations: "",
      trilogyStructure: "",
      createdAt: timestamp,
      updatedAt: timestamp
    };
    this.db
      .prepare(
        "INSERT INTO story_bibles (id, project_id, core_seed, worldview, character_motivations, trilogy_structure, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .run(
        bible.id,
        bible.projectId,
        bible.coreSeed,
        bible.worldview,
        bible.characterMotivations,
        bible.trilogyStructure,
        bible.createdAt,
        bible.updatedAt
      );
    return bible;
  }

  updateStoryBible(
    projectId: string,
    input: Partial<Pick<StoryBible, "coreSeed" | "worldview" | "characterMotivations" | "trilogyStructure">>
  ): StoryBible {
    const existing = this.getStoryBible(projectId);
    const updated: StoryBible = {
      ...existing,
      coreSeed: input.coreSeed ?? existing.coreSeed,
      worldview: input.worldview ?? existing.worldview,
      characterMotivations: input.characterMotivations ?? existing.characterMotivations,
      trilogyStructure: input.trilogyStructure ?? existing.trilogyStructure,
      updatedAt: now()
    };

    this.db
      .prepare(
        "UPDATE story_bibles SET core_seed = ?, worldview = ?, character_motivations = ?, trilogy_structure = ?, updated_at = ? WHERE project_id = ?"
      )
      .run(updated.coreSeed, updated.worldview, updated.characterMotivations, updated.trilogyStructure, updated.updatedAt, projectId);

    return updated;
  }

  listKnowledgeDocuments(projectId: string): KnowledgeDocument[] {
    return this.db
      .prepare("SELECT * FROM knowledge_documents WHERE project_id = ? ORDER BY created_at DESC")
      .all(projectId)
      .map(rowToKnowledgeDocument);
  }

  createKnowledgeDocument(input: {
    projectId: string;
    title: string;
    source?: string;
    content?: string;
    segmentStatus?: KnowledgeDocument["segmentStatus"];
  }): KnowledgeDocument {
    const timestamp = now();
    const document: KnowledgeDocument = {
      id: id(),
      projectId: input.projectId,
      title: input.title.trim() || "Untitled knowledge document",
      source: input.source?.trim() ?? "",
      content: input.content ?? "",
      segmentStatus: input.segmentStatus ?? "pending",
      createdAt: timestamp,
      updatedAt: timestamp
    };

    this.db
      .prepare(
        "INSERT INTO knowledge_documents (id, project_id, title, source, content, segment_status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .run(
        document.id,
        document.projectId,
        document.title,
        document.source,
        document.content,
        document.segmentStatus,
        document.createdAt,
        document.updatedAt
      );

    return this.resegmentKnowledgeDocument(document.id);
  }

  updateKnowledgeDocument(
    documentId: string,
    input: Partial<Pick<KnowledgeDocument, "title" | "source" | "content" | "segmentStatus">>
  ): KnowledgeDocument {
    const existing = this.db.prepare("SELECT * FROM knowledge_documents WHERE id = ?").get(documentId);
    if (!existing) {
      throw new Error("Knowledge document not found.");
    }
    const document = rowToKnowledgeDocument(existing);
    const updated: KnowledgeDocument = {
      ...document,
      title: input.title?.trim() || document.title,
      source: input.source ?? document.source,
      content: input.content ?? document.content,
      segmentStatus: input.segmentStatus ?? document.segmentStatus,
      updatedAt: now()
    };

    this.db
      .prepare("UPDATE knowledge_documents SET title = ?, source = ?, content = ?, segment_status = ?, updated_at = ? WHERE id = ?")
      .run(updated.title, updated.source, updated.content, updated.segmentStatus, updated.updatedAt, documentId);

    if (input.content !== undefined) {
      return this.resegmentKnowledgeDocument(documentId);
    }
    return this.getKnowledgeDocument(documentId) ?? updated;
  }

  getKnowledgeDocument(documentId: string): KnowledgeDocument | null {
    const row = this.db.prepare("SELECT * FROM knowledge_documents WHERE id = ?").get(documentId);
    return row ? rowToKnowledgeDocument(row) : null;
  }

  deleteKnowledgeDocument(documentId: string): void {
    this.deleteKnowledgeFtsRows(documentId);
    this.db.prepare("DELETE FROM knowledge_documents WHERE id = ?").run(documentId);
  }

  private deleteKnowledgeFtsRows(documentId: string): void {
    const rows = this.db.prepare("SELECT rowid FROM knowledge_chunks_fts WHERE document_id = ?").all(documentId) as Array<{ rowid: number }>;
    for (const row of rows) {
      this.db.prepare("DELETE FROM knowledge_chunks_fts WHERE rowid = ?").run(row.rowid);
    }
  }

  private resegmentKnowledgeDocument(documentId: string): KnowledgeDocument {
    const document = this.getKnowledgeDocument(documentId);
    if (!document) {
      throw new Error("Knowledge document not found.");
    }

    this.deleteKnowledgeFtsRows(documentId);
    this.db.prepare("DELETE FROM knowledge_chunks WHERE document_id = ?").run(documentId);

    const chunks = segmentKnowledgeContent(document.content);
    const timestamp = now();
    for (const [position, content] of chunks.entries()) {
      const chunk: KnowledgeChunk = {
        id: id(),
        projectId: document.projectId,
        documentId: document.id,
        position: position + 1,
        content,
        tokenEstimate: estimateTokens(content),
        createdAt: timestamp
      };
      this.db
        .prepare(
          "INSERT INTO knowledge_chunks (id, project_id, document_id, position, content, token_estimate, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
        )
        .run(chunk.id, chunk.projectId, chunk.documentId, chunk.position, chunk.content, chunk.tokenEstimate, chunk.createdAt);
      this.db
        .prepare("INSERT INTO knowledge_chunks_fts (content, chunk_id, project_id, document_id) VALUES (?, ?, ?, ?)")
        .run(chunk.content, chunk.id, chunk.projectId, chunk.documentId);
    }

    return this.updateKnowledgeDocumentStatus(document.id, chunks.length > 0 ? "segmented" : "failed");
  }

  private updateKnowledgeDocumentStatus(documentId: string, segmentStatus: KnowledgeDocument["segmentStatus"]): KnowledgeDocument {
    const updatedAt = now();
    this.db
      .prepare("UPDATE knowledge_documents SET segment_status = ?, updated_at = ? WHERE id = ?")
      .run(segmentStatus, updatedAt, documentId);
    const updated = this.getKnowledgeDocument(documentId);
    if (!updated) {
      throw new Error("Knowledge document not found.");
    }
    return updated;
  }

  listKnowledgeChunks(documentId: string): KnowledgeChunk[] {
    return this.db
      .prepare("SELECT * FROM knowledge_chunks WHERE document_id = ? ORDER BY position ASC")
      .all(documentId)
      .map(rowToKnowledgeChunk);
  }

  searchKnowledge(projectId: string, query: string, limit = 5): KnowledgeSearchResult[] {
    const trimmed = query.trim();
    if (!trimmed) return [];

    const ftsQuery = normalizeFtsQuery(trimmed);
    if (ftsQuery) {
      try {
        const rows = this.db
          .prepare(
            `SELECT c.*, d.title AS document_title, d.source AS document_source,
              bm25(knowledge_chunks_fts) AS rank,
              snippet(knowledge_chunks_fts, 0, '', '', '...', 18) AS snippet
             FROM knowledge_chunks_fts
             JOIN knowledge_chunks c ON c.id = knowledge_chunks_fts.chunk_id
             JOIN knowledge_documents d ON d.id = c.document_id
             WHERE knowledge_chunks_fts MATCH ? AND knowledge_chunks_fts.project_id = ?
             ORDER BY rank ASC
             LIMIT ?`
          )
          .all(ftsQuery, projectId, limit)
          .map(rowToKnowledgeSearchResult);
        if (rows.length > 0) return rows;
      } catch {
        // Some SQLite tokenizers handle CJK queries differently; use LIKE fallback below.
      }
    }

    return this.db
      .prepare(
        `SELECT c.*, d.title AS document_title, d.source AS document_source, 0 AS rank,
          substr(c.content, 1, 180) AS snippet
         FROM knowledge_chunks c
         JOIN knowledge_documents d ON d.id = c.document_id
         WHERE c.project_id = ? AND (c.content LIKE ? ESCAPE '\\' OR d.title LIKE ? ESCAPE '\\' OR d.source LIKE ? ESCAPE '\\')
         ORDER BY d.updated_at DESC, c.position ASC
         LIMIT ?`
      )
      .all(projectId, likePattern(trimmed), likePattern(trimmed), likePattern(trimmed), limit)
      .map(rowToKnowledgeSearchResult);
  }

  replaceChapterKnowledgeReferences(input: {
    projectId: string;
    chapterId: string;
    references: KnowledgeSearchResult[];
  }): ChapterKnowledgeReference[] {
    this.db.prepare("DELETE FROM chapter_knowledge_references WHERE chapter_id = ?").run(input.chapterId);
    const timestamp = now();
    for (const reference of input.references) {
      this.db
        .prepare(
          "INSERT INTO chapter_knowledge_references (id, project_id, chapter_id, chunk_id, document_title, document_source, snippet, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
        )
        .run(
          id(),
          input.projectId,
          input.chapterId,
          reference.chunk.id,
          reference.documentTitle,
          reference.documentSource,
          reference.snippet || reference.chunk.content.slice(0, 180),
          timestamp
        );
    }
    return this.listChapterKnowledgeReferences(input.chapterId);
  }

  listChapterKnowledgeReferences(chapterId: string): ChapterKnowledgeReference[] {
    return this.db
      .prepare("SELECT * FROM chapter_knowledge_references WHERE chapter_id = ? ORDER BY created_at DESC")
      .all(chapterId)
      .map(rowToChapterKnowledgeReference);
  }

  listConversationMessages(projectId: string, limit = 100): ConversationMessage[] {
    return this.db
      .prepare("SELECT * FROM conversation_messages WHERE project_id = ? ORDER BY created_at DESC LIMIT ?")
      .all(projectId, limit)
      .map(rowToConversationMessage)
      .reverse();
  }

  createConversationMessage(input: {
    projectId: string;
    role: ConversationMessage["role"];
    content: string;
    toolName?: string | null;
  }): ConversationMessage {
    const message: ConversationMessage = {
      id: id(),
      projectId: input.projectId,
      role: input.role,
      content: input.content,
      toolName: input.toolName ?? null,
      createdAt: now()
    };

    this.db
      .prepare("INSERT INTO conversation_messages (id, project_id, role, content, tool_name, created_at) VALUES (?, ?, ?, ?, ?, ?)")
      .run(message.id, message.projectId, message.role, message.content, message.toolName, message.createdAt);

    return message;
  }

  listConversationToolRuns(projectId: string, limit = 100): ConversationToolRun[] {
    return this.db
      .prepare("SELECT * FROM conversation_tool_runs WHERE project_id = ? ORDER BY created_at DESC LIMIT ?")
      .all(projectId, limit)
      .map(rowToConversationToolRun);
  }

  createConversationToolRun(input: {
    projectId: string;
    userMessageId?: string | null;
    toolName: ConversationToolName;
    status: ConversationToolRunStatus;
    riskLevel: ConversationRiskLevel;
    inputSummary: string;
    outputSummary?: string;
    error?: string | null;
  }): ConversationToolRun {
    const timestamp = now();
    const run: ConversationToolRun = {
      id: id(),
      projectId: input.projectId,
      userMessageId: input.userMessageId ?? null,
      toolName: input.toolName,
      status: input.status,
      riskLevel: input.riskLevel,
      inputSummary: input.inputSummary,
      outputSummary: input.outputSummary ?? "",
      error: input.error ?? null,
      createdAt: timestamp,
      updatedAt: timestamp
    };

    this.db
      .prepare(
        "INSERT INTO conversation_tool_runs (id, project_id, user_message_id, tool_name, status, risk_level, input_summary, output_summary, error, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .run(
        run.id,
        run.projectId,
        run.userMessageId,
        run.toolName,
        run.status,
        run.riskLevel,
        run.inputSummary,
        run.outputSummary,
        run.error,
        run.createdAt,
        run.updatedAt
      );

    return run;
  }

  updateConversationToolRun(
    runId: string,
    input: Partial<Pick<ConversationToolRun, "status" | "outputSummary" | "error">>
  ): ConversationToolRun {
    const row = this.db.prepare("SELECT * FROM conversation_tool_runs WHERE id = ?").get(runId);
    if (!row) {
      throw new Error("Conversation tool run not found.");
    }
    const current = rowToConversationToolRun(row);
    const updated: ConversationToolRun = {
      ...current,
      status: input.status ?? current.status,
      outputSummary: input.outputSummary ?? current.outputSummary,
      error: input.error === undefined ? current.error : input.error,
      updatedAt: now()
    };
    this.db
      .prepare("UPDATE conversation_tool_runs SET status = ?, output_summary = ?, error = ?, updated_at = ? WHERE id = ?")
      .run(updated.status, updated.outputSummary, updated.error, updated.updatedAt, runId);
    return updated;
  }

  saveSetting(key: string, value: unknown): void {
    this.db
      .prepare(
        "INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at"
      )
      .run(key, JSON.stringify(value), now());
  }

  getSetting<T>(key: string, fallback: T): T {
    const row = this.db.prepare("SELECT value FROM settings WHERE key = ?").get(key) as { value: string } | undefined;
    if (!row) {
      return fallback;
    }
    return JSON.parse(row.value) as T;
  }

  createAgentRun(input: {
    projectId: string;
    chapterId: string;
    status: AgentRunStatus;
    model: string;
    promptSummary: string;
    stepsJson: string;
    finalMarkdown: string;
    error?: string | null;
  }): AgentRun {
    const timestamp = now();
    const run: AgentRun = {
      id: id(),
      projectId: input.projectId,
      chapterId: input.chapterId,
      status: input.status,
      model: input.model,
      promptSummary: input.promptSummary,
      stepsJson: input.stepsJson,
      finalMarkdown: input.finalMarkdown,
      error: input.error ?? null,
      createdAt: timestamp,
      updatedAt: timestamp
    };

    this.db
      .prepare(
        "INSERT INTO agent_runs (id, project_id, chapter_id, status, model, prompt_summary, steps_json, final_markdown, error, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .run(
        run.id,
        run.projectId,
        run.chapterId,
        run.status,
        run.model,
        run.promptSummary,
        run.stepsJson,
        run.finalMarkdown,
        run.error,
        run.createdAt,
        run.updatedAt
      );

    return run;
  }

  listAgentRuns(chapterId: string): AgentRun[] {
    return this.db
      .prepare("SELECT * FROM agent_runs WHERE chapter_id = ? ORDER BY created_at DESC")
      .all(chapterId)
      .map(rowToAgentRun);
  }

  createGenerationStepRun(input: {
    projectId: string;
    chapterId?: string | null;
    step: GenerationStepKind;
    status: GenerationStepStatus;
    model: string;
    inputSummary: string;
    outputSummary?: string;
    error?: string | null;
  }): GenerationStepRun {
    const timestamp = now();
    const run: GenerationStepRun = {
      id: id(),
      projectId: input.projectId,
      chapterId: input.chapterId ?? null,
      step: input.step,
      status: input.status,
      model: input.model,
      inputSummary: input.inputSummary,
      outputSummary: input.outputSummary ?? "",
      error: input.error ?? null,
      createdAt: timestamp,
      updatedAt: timestamp
    };

    this.db
      .prepare(
        "INSERT INTO generation_step_runs (id, project_id, chapter_id, step, status, model, input_summary, output_summary, error, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .run(
        run.id,
        run.projectId,
        run.chapterId,
        run.step,
        run.status,
        run.model,
        run.inputSummary,
        run.outputSummary,
        run.error,
        run.createdAt,
        run.updatedAt
      );

    return run;
  }

  updateGenerationStepRun(
    runId: string,
    input: Partial<Pick<GenerationStepRun, "status" | "outputSummary" | "error">>
  ): GenerationStepRun {
    const existing = this.db.prepare("SELECT * FROM generation_step_runs WHERE id = ?").get(runId);
    if (!existing) {
      throw new Error("Generation step run not found.");
    }

    const current = rowToGenerationStepRun(existing);
    const updated: GenerationStepRun = {
      ...current,
      status: input.status ?? current.status,
      outputSummary: input.outputSummary ?? current.outputSummary,
      error: input.error ?? current.error,
      updatedAt: now()
    };

    this.db
      .prepare("UPDATE generation_step_runs SET status = ?, output_summary = ?, error = ?, updated_at = ? WHERE id = ?")
      .run(updated.status, updated.outputSummary, updated.error, updated.updatedAt, runId);

    return updated;
  }

  listGenerationStepRuns(projectId: string, limit = 50): GenerationStepRun[] {
    return this.db
      .prepare("SELECT * FROM generation_step_runs WHERE project_id = ? ORDER BY created_at DESC, updated_at DESC, rowid DESC LIMIT ?")
      .all(projectId, limit)
      .map(rowToGenerationStepRun);
  }

  renderChapterMarkdown(chapterId: string): string {
    const chapter = this.getChapter(chapterId);
    if (!chapter) {
      throw new Error("Chapter not found.");
    }
    return buildChapterMarkdown(chapter, 1);
  }

  renderProjectBook(projectId: string, format: "markdown" | "txt" = "markdown"): string {
    const project = this.getProject(projectId);
    if (!project) {
      throw new Error("Project not found.");
    }
    const chapters = this.listChapters(projectId);
    if (format === "txt") {
      return [
        project.title,
        project.premise ? `\n${project.premise}` : "",
        ...chapters.map((chapter) => {
          const content = chapterContent(chapter).trim();
          return [`\n\n${chapter.position}. ${chapter.title}`, content].filter(Boolean).join("\n\n");
        })
      ].join("").trimEnd();
    }

    return [
      `# ${project.title}`,
      project.premise ? `\n${project.premise}` : "",
      ...chapters.map((chapter) => `\n\n${buildChapterMarkdown(chapter, 2)}`)
    ].join("").trimEnd();
  }

  exportProjectPackage(projectId: string): ProjectPackage {
    const project = this.getProject(projectId);
    if (!project) {
      throw new Error("Project not found.");
    }
    const chapters = this.listChapters(projectId);
    const chapterIds = new Set(chapters.map((chapter) => chapter.id));
    const storyBibleRow = this.db.prepare("SELECT * FROM story_bibles WHERE project_id = ?").get(projectId);
    const knowledgeDocuments = this.listKnowledgeDocuments(projectId);

    return {
      format: "znovel.project-package",
      version: 1,
      exportedAt: now(),
      project,
      volumes: this.listVolumes(projectId),
      chapters,
      storyBible: storyBibleRow ? rowToStoryBible(storyBibleRow) : null,
      generationConfigs: this.listGenerationConfigs(projectId),
      knowledgeDocuments,
      knowledgeChunks: knowledgeDocuments.flatMap((document) => this.listKnowledgeChunks(document.id)),
      chapterKnowledgeReferences: chapters.flatMap((chapter) => this.listChapterKnowledgeReferences(chapter.id)),
      conversationMessages: this.listConversationMessages(projectId, 100000),
      conversationToolRuns: this.listConversationToolRuns(projectId, 100000),
      characters: this.listCharacters(projectId),
      worldItems: this.listWorldItems(projectId),
      outlines: this.listOutlines(projectId),
      foreshadows: this.listForeshadows(projectId),
      memories: this.listMemories(projectId, 100000),
      memorySuggestions: this.listMemorySuggestions(projectId, undefined, 100000),
      agentRuns: chapters.flatMap((chapter) => this.listAgentRuns(chapter.id)),
      generationStepRuns: this.listGenerationStepRuns(projectId, 100000).filter((run) => !run.chapterId || chapterIds.has(run.chapterId))
    };
  }

  importProjectPackage(input: unknown): ProjectImportResult {
    const projectPackage = this.assertProjectPackage(input);
    const timestamp = now();
    const idMap = new Map<string, string>();
    const nextProjectId = id();
    idMap.set(projectPackage.project.id, nextProjectId);

    this.db.exec("BEGIN");
    try {
      const project: Project = {
        ...projectPackage.project,
        id: nextProjectId,
        createdAt: timestamp,
        updatedAt: timestamp
      };
      this.db
        .prepare(
          "INSERT INTO projects (id, title, premise, language, genre, target_chapters, target_words_per_chapter, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
        )
        .run(
          project.id,
          project.title,
          project.premise,
          project.language,
          project.genre,
          project.targetChapters,
          project.targetWordsPerChapter,
          project.status,
          project.createdAt,
          project.updatedAt
        );

      for (const volume of projectPackage.volumes) {
        const nextId = id();
        idMap.set(volume.id, nextId);
        this.db
          .prepare("INSERT INTO volumes (id, project_id, title, position, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)")
          .run(nextId, project.id, volume.title, volume.position, volume.createdAt, volume.updatedAt);
      }

      for (const chapter of projectPackage.chapters) {
        const nextId = id();
        idMap.set(chapter.id, nextId);
        this.db
          .prepare(
            "INSERT INTO chapters (id, project_id, volume_id, title, position, status, markdown, draft_markdown, accepted_markdown, review_notes, generation_status, summary, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
          )
          .run(
            nextId,
            project.id,
            remapNullable(chapter.volumeId, idMap),
            chapter.title,
            chapter.position,
            chapter.status,
            chapter.markdown,
            chapter.draftMarkdown,
            chapter.acceptedMarkdown,
            chapter.reviewNotes,
            chapter.generationStatus,
            chapter.summary,
            chapter.createdAt,
            chapter.updatedAt
          );
      }

      if (projectPackage.storyBible) {
        const bible = projectPackage.storyBible;
        const nextBibleId = id();
        idMap.set(bible.id, nextBibleId);
        this.db
          .prepare(
            "INSERT INTO story_bibles (id, project_id, core_seed, worldview, character_motivations, trilogy_structure, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
          )
          .run(nextBibleId, project.id, bible.coreSeed, bible.worldview, bible.characterMotivations, bible.trilogyStructure, bible.createdAt, bible.updatedAt);
      }

      for (const config of projectPackage.generationConfigs) {
        const nextId = id();
        idMap.set(config.id, nextId);
        this.db
          .prepare(
            "INSERT INTO generation_configs (id, project_id, name, base_url, model, role, temperature, max_tokens, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
          )
          .run(nextId, project.id, config.name, config.baseURL, config.model, config.role, config.temperature, config.maxTokens, config.createdAt, config.updatedAt);
      }

      for (const document of projectPackage.knowledgeDocuments) {
        const nextId = id();
        idMap.set(document.id, nextId);
        this.db
          .prepare(
            "INSERT INTO knowledge_documents (id, project_id, title, source, content, segment_status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
          )
          .run(nextId, project.id, document.title, document.source, document.content, document.segmentStatus, document.createdAt, document.updatedAt);
      }

      for (const chunk of projectPackage.knowledgeChunks) {
        const nextId = id();
        idMap.set(chunk.id, nextId);
        const documentId = idMap.get(chunk.documentId);
        if (!documentId) continue;
        this.db
          .prepare(
            "INSERT INTO knowledge_chunks (id, project_id, document_id, position, content, token_estimate, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
          )
          .run(nextId, project.id, documentId, chunk.position, chunk.content, chunk.tokenEstimate, chunk.createdAt);
        this.db
          .prepare("INSERT INTO knowledge_chunks_fts (content, chunk_id, project_id, document_id) VALUES (?, ?, ?, ?)")
          .run(chunk.content, nextId, project.id, documentId);
      }

      for (const reference of projectPackage.chapterKnowledgeReferences) {
        const chapterId = idMap.get(reference.chapterId);
        const chunkId = idMap.get(reference.chunkId);
        if (!chapterId || !chunkId) continue;
        this.db
          .prepare(
            "INSERT INTO chapter_knowledge_references (id, project_id, chapter_id, chunk_id, document_title, document_source, snippet, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
          )
          .run(id(), project.id, chapterId, chunkId, reference.documentTitle, reference.documentSource, reference.snippet, reference.createdAt);
      }

      for (const message of projectPackage.conversationMessages) {
        const nextId = id();
        idMap.set(message.id, nextId);
        this.db
          .prepare("INSERT INTO conversation_messages (id, project_id, role, content, tool_name, created_at) VALUES (?, ?, ?, ?, ?, ?)")
          .run(nextId, project.id, message.role, message.content, message.toolName, message.createdAt);
      }

      for (const run of projectPackage.conversationToolRuns) {
        const nextId = id();
        idMap.set(run.id, nextId);
        this.db
          .prepare(
            "INSERT INTO conversation_tool_runs (id, project_id, user_message_id, tool_name, status, risk_level, input_summary, output_summary, error, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
          )
          .run(
            nextId,
            project.id,
            remapNullable(run.userMessageId, idMap),
            run.toolName,
            run.status,
            run.riskLevel,
            run.inputSummary,
            run.outputSummary,
            run.error,
            run.createdAt,
            run.updatedAt
          );
      }

      for (const character of projectPackage.characters) {
        const nextId = id();
        idMap.set(character.id, nextId);
        this.db
          .prepare("INSERT INTO characters (id, project_id, name, role, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
          .run(nextId, project.id, character.name, character.role, character.description, character.createdAt, character.updatedAt);
      }

      for (const item of projectPackage.worldItems) {
        const nextId = id();
        idMap.set(item.id, nextId);
        this.db
          .prepare("INSERT INTO world_items (id, project_id, name, category, content, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
          .run(nextId, project.id, item.name, item.category, item.content, item.createdAt, item.updatedAt);
      }

      for (const outline of projectPackage.outlines) {
        const nextId = id();
        idMap.set(outline.id, nextId);
        this.db
          .prepare("INSERT INTO outlines (id, project_id, chapter_id, title, content, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
          .run(nextId, project.id, remapNullable(outline.chapterId, idMap), outline.title, outline.content, outline.createdAt, outline.updatedAt);
      }

      for (const foreshadow of projectPackage.foreshadows) {
        const nextId = id();
        idMap.set(foreshadow.id, nextId);
        this.db
          .prepare("INSERT INTO foreshadows (id, project_id, chapter_id, title, status, note, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
          .run(nextId, project.id, remapNullable(foreshadow.chapterId, idMap), foreshadow.title, foreshadow.status, foreshadow.note, foreshadow.createdAt, foreshadow.updatedAt);
      }

      for (const memory of projectPackage.memories) {
        const nextId = id();
        idMap.set(memory.id, nextId);
        this.db
          .prepare("INSERT INTO memories (id, project_id, chapter_id, category, subject, content, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
          .run(nextId, project.id, remapNullable(memory.chapterId, idMap), memory.category, memory.subject, memory.content, memory.createdAt);
      }

      for (const suggestion of projectPackage.memorySuggestions) {
        const nextId = id();
        idMap.set(suggestion.id, nextId);
        this.db
          .prepare(
            "INSERT INTO memory_suggestions (id, project_id, chapter_id, category, subject, content, status, source, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
          )
          .run(
            nextId,
            project.id,
            remapNullable(suggestion.chapterId, idMap),
            suggestion.category,
            suggestion.subject,
            suggestion.content,
            suggestion.status,
            suggestion.source,
            suggestion.createdAt,
            suggestion.updatedAt
          );
      }

      for (const run of projectPackage.agentRuns) {
        const chapterId = idMap.get(run.chapterId);
        if (!chapterId) continue;
        this.db
          .prepare(
            "INSERT INTO agent_runs (id, project_id, chapter_id, status, model, prompt_summary, steps_json, final_markdown, error, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
          )
          .run(id(), project.id, chapterId, run.status, run.model, run.promptSummary, run.stepsJson, run.finalMarkdown, run.error, run.createdAt, run.updatedAt);
      }

      for (const run of projectPackage.generationStepRuns) {
        this.db
          .prepare(
            "INSERT INTO generation_step_runs (id, project_id, chapter_id, step, status, model, input_summary, output_summary, error, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
          )
          .run(
            id(),
            project.id,
            remapNullable(run.chapterId, idMap),
            run.step,
            run.status,
            run.model,
            run.inputSummary,
            run.outputSummary,
            run.error,
            run.createdAt,
            run.updatedAt
          );
      }

      this.db.exec("COMMIT");
      return {
        project,
        chapterCount: projectPackage.chapters.length,
        knowledgeDocumentCount: projectPackage.knowledgeDocuments.length,
        memoryCount: projectPackage.memories.length
      };
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  importPlainTextChapters(input: { projectId: string; content: string; sourceTitle?: string }): PlainTextChapterImportResult {
    if (!this.getProject(input.projectId)) {
      throw new Error("Project not found.");
    }
    const parts = this.splitPlainTextChapters(input.content, input.sourceTitle);
    const chapters: Chapter[] = [];
    this.db.exec("BEGIN");
    try {
      for (const part of parts) {
        const chapter = this.createChapter({ projectId: input.projectId, title: part.title });
        chapters.push(
          this.updateChapter(chapter.id, {
            markdown: part.markdown,
            draftMarkdown: part.markdown,
            generationStatus: "idle",
            status: "draft"
          })
        );
      }
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
    return { projectId: input.projectId, chapters, createdCount: chapters.length };
  }

  private assertProjectPackage(input: unknown): ProjectPackage {
    const candidate = input as Partial<ProjectPackage> | null;
    if (!candidate || candidate.format !== "znovel.project-package" || candidate.version !== 1 || !candidate.project) {
      throw new Error("Invalid .znovel project package.");
    }
    const listKeys: Array<keyof ProjectPackage> = [
      "volumes",
      "chapters",
      "generationConfigs",
      "knowledgeDocuments",
      "knowledgeChunks",
      "chapterKnowledgeReferences",
      "conversationMessages",
      "conversationToolRuns",
      "characters",
      "worldItems",
      "outlines",
      "foreshadows",
      "memories",
      "memorySuggestions",
      "agentRuns",
      "generationStepRuns"
    ];
    for (const key of listKeys) {
      if (!Array.isArray(candidate[key])) {
        throw new Error("Invalid .znovel project package.");
      }
    }
    return candidate as ProjectPackage;
  }

  private splitPlainTextChapters(content: string, sourceTitle?: string): Array<{ title: string; markdown: string }> {
    const normalized = content.replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
    if (!normalized) {
      throw new Error("Text file is empty.");
    }

    const lines = normalized.split("\n");
    const parts: Array<{ title: string; body: string[] }> = [];
    const headingPattern = /^(?:#{1,6}\s*)?(第\s*[0-9一二三四五六七八九十百千万]+\s*[章节回卷部].*|Chapter\s+\d+.*)$/i;

    for (const line of lines) {
      const trimmed = line.trim();
      const match = trimmed.match(headingPattern);
      if (match) {
        parts.push({ title: match[1]!.replace(/^#{1,6}\s*/, "").trim(), body: [] });
        continue;
      }
      if (parts.length === 0) {
        parts.push({ title: sourceTitle?.trim() || "Imported Chapter", body: [] });
      }
      parts[parts.length - 1]!.body.push(line);
    }

    return parts
      .map((part, index) => {
        const title = part.title || `${sourceTitle || "Imported Chapter"} ${index + 1}`;
        const body = part.body.join("\n").trim();
        return {
          title,
          markdown: body ? `# ${title}\n\n${body}` : `# ${title}`
        };
      })
      .filter((part) => part.markdown.trim().length > 0);
  }
}
