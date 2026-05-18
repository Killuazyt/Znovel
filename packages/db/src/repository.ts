import { randomUUID } from "node:crypto";
import type {
  AgentRun,
  AgentRunStatus,
  Chapter,
  CharacterProfile,
  ConversationMessage,
  Foreshadow,
  GenerationConfig,
  GenerationStepKind,
  GenerationStepRun,
  GenerationStepStatus,
  KnowledgeDocument,
  MemoryEntry,
  OutlineItem,
  Project,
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

    return document;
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

    return updated;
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
}
