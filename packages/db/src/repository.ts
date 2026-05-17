import { randomUUID } from "node:crypto";
import type {
  AgentRun,
  AgentRunStatus,
  Chapter,
  CharacterProfile,
  Foreshadow,
  MemoryEntry,
  OutlineItem,
  Project,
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
    summary: row.summary,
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

export class ZnovelRepository {
  constructor(private readonly db: ZnovelDatabase) {}

  listProjects(): Project[] {
    return this.db.prepare("SELECT * FROM projects ORDER BY updated_at DESC").all().map(rowToProject);
  }

  getProject(projectId: string): Project | null {
    const row = this.db.prepare("SELECT * FROM projects WHERE id = ?").get(projectId);
    return row ? rowToProject(row) : null;
  }

  createProject(input: { title: string; premise?: string; language?: Project["language"] }): Project {
    const timestamp = now();
    const project: Project = {
      id: id(),
      title: input.title.trim() || "未命名作品",
      premise: input.premise?.trim() ?? "",
      language: input.language ?? "zh",
      createdAt: timestamp,
      updatedAt: timestamp
    };

    this.db
      .prepare("INSERT INTO projects (id, title, premise, language, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)")
      .run(project.id, project.title, project.premise, project.language, project.createdAt, project.updatedAt);

    return project;
  }

  updateProject(projectId: string, input: Partial<Pick<Project, "title" | "premise">>): Project {
    const existing = this.getProject(projectId);
    if (!existing) {
      throw new Error("Project not found.");
    }

    const updated: Project = {
      ...existing,
      title: input.title?.trim() || existing.title,
      premise: input.premise ?? existing.premise,
      updatedAt: now()
    };

    this.db
      .prepare("UPDATE projects SET title = ?, premise = ?, updated_at = ? WHERE id = ?")
      .run(updated.title, updated.premise, updated.updatedAt, projectId);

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
      summary: "",
      createdAt: timestamp,
      updatedAt: timestamp
    };

    this.db
      .prepare(
        "INSERT INTO chapters (id, project_id, volume_id, title, position, status, markdown, summary, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .run(
        chapter.id,
        chapter.projectId,
        chapter.volumeId,
        chapter.title,
        chapter.position,
        chapter.status,
        chapter.markdown,
        chapter.summary,
        chapter.createdAt,
        chapter.updatedAt
      );

    return chapter;
  }

  updateChapter(chapterId: string, input: Partial<Pick<Chapter, "title" | "markdown" | "summary" | "status">>): Chapter {
    const existing = this.getChapter(chapterId);
    if (!existing) {
      throw new Error("Chapter not found.");
    }

    const updated: Chapter = {
      ...existing,
      title: input.title?.trim() || existing.title,
      markdown: input.markdown ?? existing.markdown,
      summary: input.summary ?? existing.summary,
      status: input.status ?? existing.status,
      updatedAt: now()
    };

    this.db
      .prepare("UPDATE chapters SET title = ?, markdown = ?, summary = ?, status = ?, updated_at = ? WHERE id = ?")
      .run(updated.title, updated.markdown, updated.summary, updated.status, updated.updatedAt, chapterId);

    return updated;
  }

  listCharacters(projectId: string): CharacterProfile[] {
    return this.db
      .prepare("SELECT * FROM characters WHERE project_id = ? ORDER BY updated_at DESC")
      .all(projectId)
      .map((row: any) => ({
        id: row.id,
        projectId: row.project_id,
        name: row.name,
        role: row.role,
        description: row.description,
        createdAt: row.created_at,
        updatedAt: row.updated_at
      }));
  }

  listWorldItems(projectId: string): WorldItem[] {
    return this.db
      .prepare("SELECT * FROM world_items WHERE project_id = ? ORDER BY category ASC, updated_at DESC")
      .all(projectId)
      .map((row: any) => ({
        id: row.id,
        projectId: row.project_id,
        name: row.name,
        category: row.category,
        content: row.content,
        createdAt: row.created_at,
        updatedAt: row.updated_at
      }));
  }

  listOutlines(projectId: string): OutlineItem[] {
    return this.db
      .prepare("SELECT * FROM outlines WHERE project_id = ? ORDER BY updated_at DESC")
      .all(projectId)
      .map((row: any) => ({
        id: row.id,
        projectId: row.project_id,
        chapterId: row.chapter_id,
        title: row.title,
        content: row.content,
        createdAt: row.created_at,
        updatedAt: row.updated_at
      }));
  }

  listForeshadows(projectId: string): Foreshadow[] {
    return this.db
      .prepare("SELECT * FROM foreshadows WHERE project_id = ? ORDER BY status ASC, updated_at DESC")
      .all(projectId)
      .map((row: any) => ({
        id: row.id,
        projectId: row.project_id,
        chapterId: row.chapter_id,
        title: row.title,
        status: row.status,
        note: row.note,
        createdAt: row.created_at,
        updatedAt: row.updated_at
      }));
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
}

