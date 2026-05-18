import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { app, dialog } from "electron";
import {
  finalizeChapterMemory,
  generateArchitecture,
  generateChapterDraft,
  generateDirectory,
  MockLLMClient,
  OpenAICompatibleClient,
  runChapterPipeline
} from "@znovel/core";
import { openZnovelDatabase, ZnovelRepository } from "@znovel/db";
import type {
  ArchitectureGenerationResult,
  ChapterDraftGenerationResult,
  ChapterPipelineResult,
  DirectoryGenerationResult,
  FinalizeChapterResult,
  GenerationStepKind,
  GenerationStepRun,
  OpenAICompatibleConfig
} from "@znovel/shared";
import type { LLMClient } from "@znovel/core";
import { SecureStore } from "./secure-store.js";

export class AppService {
  readonly repo: ZnovelRepository;
  private readonly secureStore: SecureStore;

  constructor() {
    const userData = app.getPath("userData");
    mkdirSync(userData, { recursive: true });
    const dbPath = join(userData, "znovel.sqlite");
    let db;
    try {
      db = openZnovelDatabase(dbPath);
    } catch (error) {
      console.error("[znovel] failed to open SQLite file, falling back to in-memory database", {
        dbPath,
        error: error instanceof Error ? error.message : String(error)
      });
      db = openZnovelDatabase(":memory:");
    }
    this.repo = new ZnovelRepository(db);
    this.secureStore = new SecureStore(join(userData, "secrets.json"));
  }

  getModelConfig(): OpenAICompatibleConfig {
    return {
      baseURL: "https://api.openai.com/v1",
      model: "",
      temperature: 0.7,
      ...this.repo.getSetting<Partial<OpenAICompatibleConfig>>("modelConfig", {}),
      apiKey: this.secureStore.loadApiKey()
    };
  }

  saveModelConfig(config: OpenAICompatibleConfig): OpenAICompatibleConfig {
    if (config.apiKey?.trim()) {
      this.secureStore.saveApiKey(config.apiKey.trim());
    }

    const safeConfig = {
      baseURL: config.baseURL,
      model: config.model,
      temperature: config.temperature ?? 0.7
    };
    this.repo.saveSetting("modelConfig", safeConfig);
    return this.getModelConfig();
  }

  private createClient(useMock: boolean): LLMClient {
    return useMock ? new MockLLMClient() : new OpenAICompatibleClient(this.getModelConfig());
  }

  async listModels(config: OpenAICompatibleConfig): Promise<string[]> {
    const baseURL = config.baseURL.trim().replace(/\/+$/, "");
    const apiKey = config.apiKey?.trim() || this.secureStore.loadApiKey();
    if (!baseURL) {
      throw new Error("Base URL is required.");
    }

    const response = await fetch(`${baseURL}/models`, {
      headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : undefined
    });
    if (!response.ok) {
      throw new Error(`Model query failed: HTTP ${response.status}`);
    }

    const payload = (await response.json()) as { data?: Array<{ id?: string }> };
    return (payload.data ?? []).map((item) => item.id).filter((value): value is string => Boolean(value));
  }

  async runAgentPipeline(input: { projectId: string; chapterId: string; useMock: boolean }): Promise<ChapterPipelineResult> {
    const project = this.repo.getProject(input.projectId);
    const chapter = this.repo.getChapter(input.chapterId);
    if (!project || !chapter) {
      throw new Error("Project or chapter not found.");
    }

    const chapters = this.repo.listChapters(project.id);
    const recentChapters = chapters.filter((item) => item.id !== chapter.id).slice(-5);
    const config = this.getModelConfig();
    const client = input.useMock ? new MockLLMClient() : new OpenAICompatibleClient(config);

    try {
      const result = await runChapterPipeline(
        {
          project,
          chapter,
          recentChapters,
          characters: this.repo.listCharacters(project.id),
          worldItems: this.repo.listWorldItems(project.id),
          outlines: this.repo.listOutlines(project.id),
          foreshadows: this.repo.listForeshadows(project.id).filter((item) => item.status === "open"),
          memories: this.repo.listMemories(project.id)
        },
        client
      );

      this.repo.updateChapter(chapter.id, {
        markdown: result.finalMarkdown,
        draftMarkdown: result.finalMarkdown,
        acceptedMarkdown: result.finalMarkdown,
        reviewNotes: result.review,
        status: "accepted",
        generationStatus: "accepted",
        summary: result.memoriesToCreate.find((memory) => memory.category === "summary")?.content ?? chapter.summary
      });

      for (const memory of result.memoriesToCreate) {
        this.repo.createMemory({ ...memory, projectId: project.id, chapterId: chapter.id });
      }

      this.repo.createAgentRun({
        projectId: project.id,
        chapterId: chapter.id,
        status: "succeeded",
        model: client.model,
        promptSummary: `${project.title} / ${chapter.title}`,
        stepsJson: JSON.stringify(result.steps),
        finalMarkdown: result.finalMarkdown
      });

      return result;
    } catch (error) {
      this.repo.createAgentRun({
        projectId: project.id,
        chapterId: chapter.id,
        status: "failed",
        model: client.model,
        promptSummary: `${project.title} / ${chapter.title}`,
        stepsJson: "[]",
        finalMarkdown: "",
        error: error instanceof Error ? error.message : String(error)
      });
      throw error;
    }
  }

  listGenerationStepRuns(projectId: string): GenerationStepRun[] {
    return this.repo.listGenerationStepRuns(projectId);
  }

  private createRunningStep(input: {
    projectId: string;
    chapterId?: string | null;
    step: GenerationStepKind;
    model: string;
    inputSummary: string;
  }): GenerationStepRun {
    return this.repo.createGenerationStepRun({
      ...input,
      status: "running"
    });
  }

  async runArchitectureStep(input: { projectId: string; useMock: boolean; userNote?: string }): Promise<ArchitectureGenerationResult> {
    const project = this.repo.getProject(input.projectId);
    if (!project) {
      throw new Error("Project not found.");
    }

    const client = this.createClient(input.useMock);
    const run = this.createRunningStep({
      projectId: project.id,
      step: "architecture",
      model: client.model,
      inputSummary: `${project.title} / ${project.genre || "genre not set"}`
    });

    try {
      const result = await generateArchitecture({ project, userNote: input.userNote }, client);
      this.repo.updateStoryBible(project.id, result.storyBible);
      for (const character of result.characters) {
        this.repo.createCharacter({ projectId: project.id, ...character });
      }
      for (const item of result.worldItems) {
        this.repo.createWorldItem({ projectId: project.id, ...item });
      }
      this.repo.updateProject(project.id, { status: "planning" });
      this.repo.updateGenerationStepRun(run.id, {
        status: "succeeded",
        outputSummary: `${result.summary} ${result.characters.length} characters, ${result.worldItems.length} world items.`,
        error: null
      });
      return result;
    } catch (error) {
      this.repo.updateGenerationStepRun(run.id, {
        status: "failed",
        error: error instanceof Error ? error.message : String(error)
      });
      throw error;
    }
  }

  async runDirectoryStep(input: { projectId: string; useMock: boolean; userNote?: string }): Promise<DirectoryGenerationResult> {
    const project = this.repo.getProject(input.projectId);
    if (!project) {
      throw new Error("Project not found.");
    }

    const storyBible = this.repo.getStoryBible(project.id);
    const client = this.createClient(input.useMock);
    const run = this.createRunningStep({
      projectId: project.id,
      step: "directory",
      model: client.model,
      inputSummary: `${project.title} / ${project.targetChapters} chapters`
    });

    try {
      const result = await generateDirectory({ project, storyBible, userNote: input.userNote }, client);
      const existingChapters = this.repo.listChapters(project.id);
      const chaptersByTitle = new Map(existingChapters.map((chapter) => [chapter.title, chapter]));
      const createdOrExisting = new Map<string, string>();

      for (const item of result.chapters) {
        const chapter = chaptersByTitle.get(item.title) ?? this.repo.createChapter({ projectId: project.id, title: item.title });
        createdOrExisting.set(item.title, chapter.id);
        this.repo.createOutline({
          projectId: project.id,
          chapterId: chapter.id,
          title: item.title,
          content: [item.outline, item.hook ? `Hook: ${item.hook}` : ""].filter(Boolean).join("\n")
        });
      }

      for (const item of result.foreshadows) {
        this.repo.createForeshadow({
          projectId: project.id,
          chapterId: item.chapterTitle ? createdOrExisting.get(item.chapterTitle) ?? null : null,
          title: item.title,
          note: item.note
        });
      }

      this.repo.updateProject(project.id, { status: "drafting" });
      this.repo.updateGenerationStepRun(run.id, {
        status: "succeeded",
        outputSummary: `${result.summary} ${result.chapters.length} chapters, ${result.foreshadows.length} foreshadows.`,
        error: null
      });
      return result;
    } catch (error) {
      this.repo.updateGenerationStepRun(run.id, {
        status: "failed",
        error: error instanceof Error ? error.message : String(error)
      });
      throw error;
    }
  }

  async runChapterDraftStep(input: {
    projectId: string;
    chapterId: string;
    useMock: boolean;
    userNote?: string;
  }): Promise<ChapterDraftGenerationResult> {
    const project = this.repo.getProject(input.projectId);
    const chapter = this.repo.getChapter(input.chapterId);
    if (!project || !chapter) {
      throw new Error("Project or chapter not found.");
    }

    const client = this.createClient(input.useMock);
    const run = this.createRunningStep({
      projectId: project.id,
      chapterId: chapter.id,
      step: "chapterDraft",
      model: client.model,
      inputSummary: `${project.title} / ${chapter.title}`
    });

    try {
      this.repo.updateChapter(chapter.id, { generationStatus: "generating" });
      const chapters = this.repo.listChapters(project.id);
      const result = await generateChapterDraft(
        {
          project,
          storyBible: this.repo.getStoryBible(project.id),
          chapter,
          recentChapters: chapters.filter((item) => item.id !== chapter.id && item.status === "accepted").slice(-5),
          characters: this.repo.listCharacters(project.id),
          worldItems: this.repo.listWorldItems(project.id),
          outlines: this.repo.listOutlines(project.id).filter((item) => !item.chapterId || item.chapterId === chapter.id),
          foreshadows: this.repo.listForeshadows(project.id),
          memories: this.repo.listMemories(project.id),
          userNote: input.userNote
        },
        client
      );

      this.repo.updateChapter(chapter.id, {
        draftMarkdown: result.draftMarkdown,
        reviewNotes: result.reviewNotes,
        summary: result.summary || chapter.summary,
        status: "draft",
        generationStatus: "draft_ready"
      });
      this.repo.updateGenerationStepRun(run.id, {
        status: "succeeded",
        outputSummary: result.summary || `Draft generated for ${chapter.title}.`,
        error: null
      });
      return result;
    } catch (error) {
      this.repo.updateChapter(chapter.id, { generationStatus: "failed" });
      this.repo.updateGenerationStepRun(run.id, {
        status: "failed",
        error: error instanceof Error ? error.message : String(error)
      });
      throw error;
    }
  }

  async runFinalizeChapterStep(input: {
    projectId: string;
    chapterId: string;
    useMock: boolean;
    userNote?: string;
  }): Promise<FinalizeChapterResult> {
    const project = this.repo.getProject(input.projectId);
    const chapter = this.repo.getChapter(input.chapterId);
    if (!project || !chapter) {
      throw new Error("Project or chapter not found.");
    }

    const client = this.createClient(input.useMock);
    const run = this.createRunningStep({
      projectId: project.id,
      chapterId: chapter.id,
      step: "finalizeMemory",
      model: client.model,
      inputSummary: `${project.title} / ${chapter.title}`
    });

    try {
      const result = await finalizeChapterMemory(
        {
          project,
          storyBible: this.repo.getStoryBible(project.id),
          chapter,
          recentChapters: this.repo.listChapters(project.id).filter((item) => item.id !== chapter.id && item.status === "accepted").slice(-5),
          characters: this.repo.listCharacters(project.id),
          worldItems: this.repo.listWorldItems(project.id),
          outlines: this.repo.listOutlines(project.id).filter((item) => !item.chapterId || item.chapterId === chapter.id),
          foreshadows: this.repo.listForeshadows(project.id),
          memories: this.repo.listMemories(project.id),
          userNote: input.userNote
        },
        client
      );

      this.repo.updateChapter(chapter.id, {
        markdown: result.acceptedMarkdown,
        acceptedMarkdown: result.acceptedMarkdown,
        reviewNotes: result.reviewNotes,
        summary: result.summary,
        status: "accepted",
        generationStatus: "accepted"
      });

      for (const memory of result.memoriesToCreate) {
        this.repo.createMemory({ ...memory, projectId: project.id, chapterId: chapter.id });
      }

      const foreshadows = this.repo.listForeshadows(project.id);
      for (const value of result.foreshadowsToResolve) {
        const match = foreshadows.find((item) => item.id === value || item.title === value);
        if (match) {
          this.repo.updateForeshadowStatus(match.id, "resolved");
        }
      }

      this.repo.updateGenerationStepRun(run.id, {
        status: "succeeded",
        outputSummary: result.summary || `Finalized ${chapter.title}.`,
        error: null
      });
      return result;
    } catch (error) {
      this.repo.updateGenerationStepRun(run.id, {
        status: "failed",
        error: error instanceof Error ? error.message : String(error)
      });
      throw error;
    }
  }

  async exportChapterMarkdown(chapterId: string): Promise<string | null> {
    const chapter = this.repo.getChapter(chapterId);
    if (!chapter) {
      throw new Error("Chapter not found.");
    }

    const result = await dialog.showSaveDialog({
      title: "导出章节",
      defaultPath: `${chapter.title}.md`,
      filters: [
        { name: "Markdown", extensions: ["md"] },
        { name: "Text", extensions: ["txt"] }
      ]
    });

    if (result.canceled || !result.filePath) {
      return null;
    }

    writeFileSync(result.filePath, chapter.markdown, "utf8");
    return result.filePath;
  }
}
