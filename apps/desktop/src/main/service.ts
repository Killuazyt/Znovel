import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { app, dialog } from "electron";
import { MockLLMClient, OpenAICompatibleClient, runChapterPipeline } from "@znovel/core";
import { openZnovelDatabase, ZnovelRepository } from "@znovel/db";
import type { ChapterPipelineResult, OpenAICompatibleConfig } from "@znovel/shared";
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
        status: "accepted",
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
