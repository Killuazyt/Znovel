import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, extname, join } from "node:path";
import { app, dialog } from "electron";
import {
  executeConversationTool,
  finalizeChapterMemory,
  generateArchitecture,
  generateChapterDraft,
  generateDirectory,
  MockLLMClient,
  OpenAICompatibleClient,
  parseConversationIntent,
  runChapterPipeline
} from "@znovel/core";
import { openZnovelDatabase, ZnovelRepository } from "@znovel/db";
import type {
  ArchitectureGenerationResult,
  ChapterDraftGenerationResult,
  ChapterKnowledgeReference,
  ChapterPipelineResult,
  ConversationDraftAction,
  ConversationSendResult,
  ConversationToolRun,
  DirectoryGenerationResult,
  FinalizeChapterResult,
  GenerationStepKind,
  GenerationStepRun,
  KnowledgeChunk,
  KnowledgeDocument,
  KnowledgeSearchResult,
  MemorySuggestion,
  OpenAICompatibleConfig,
  PlainTextChapterImportResult,
  ProjectImportResult
} from "@znovel/shared";
import type { LLMClient } from "@znovel/core";
import { SecureStore } from "./secure-store.js";

function safeFileStem(value: string): string {
  return (value || "znovel")
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80) || "znovel";
}

function compactTimestamp(): string {
  return new Date().toISOString().replace(/[-:]/g, "").replace(/\..+$/, "").replace("T", "-");
}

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
    const knowledgeReferences = this.searchKnowledgeForChapter(project.id, chapter.id);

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
          memories: this.repo.listMemories(project.id),
          knowledgeChunks: knowledgeReferences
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
      this.repo.replaceChapterKnowledgeReferences({ projectId: project.id, chapterId: chapter.id, references: knowledgeReferences });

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

  private conversationContext(projectId: string, chapterId?: string | null) {
    const project = this.repo.getProject(projectId);
    if (!project) {
      throw new Error("Project not found.");
    }
    const chapters = this.repo.listChapters(projectId);
    return {
      project,
      selectedChapter: chapterId ? this.repo.getChapter(chapterId) : chapters[0] ?? null,
      chapters,
      storyBible: this.repo.getStoryBible(projectId),
      characters: this.repo.listCharacters(projectId),
      worldItems: this.repo.listWorldItems(projectId),
      outlines: this.repo.listOutlines(projectId),
      foreshadows: this.repo.listForeshadows(projectId),
      memories: this.repo.listMemories(projectId),
      knowledgeDocuments: this.repo.listKnowledgeDocuments(projectId),
      recentMessages: this.repo.listConversationMessages(projectId, 20)
    };
  }

  listConversationToolRuns(projectId: string): ConversationToolRun[] {
    return this.repo.listConversationToolRuns(projectId);
  }

  async previewConversationAction(input: {
    projectId: string;
    message: string;
    useMock: boolean;
    chapterId?: string | null;
  }): Promise<ConversationSendResult> {
    const content = input.message.trim();
    if (!content) {
      throw new Error("Message is required.");
    }
    const userMessage = this.repo.createConversationMessage({ projectId: input.projectId, role: "user", content });
    const action = await parseConversationIntent({
      projectId: input.projectId,
      userMessageId: userMessage.id,
      message: content,
      context: this.conversationContext(input.projectId, input.chapterId),
      client: this.createClient(input.useMock)
    });
    return { userMessage, action };
  }

  async confirmConversationAction(input: {
    projectId: string;
    action: ConversationDraftAction;
    useMock: boolean;
  }): Promise<{ run: ConversationToolRun; outputSummary: string }> {
    if (input.action.projectId !== input.projectId) {
      throw new Error("Conversation action project mismatch.");
    }

    const run = this.repo.createConversationToolRun({
      projectId: input.projectId,
      userMessageId: input.action.userMessageId,
      toolName: input.action.toolName,
      status: "running",
      riskLevel: input.action.riskLevel,
      inputSummary: input.action.summary
    });

    try {
      const outputSummary = await executeConversationTool(input.action, {
        createCharacter: async (toolInput) => this.toolCreateCharacter(input.projectId, toolInput),
        updateWorldItem: async (toolInput) => this.toolUpdateWorldItem(input.projectId, toolInput),
        createOutline: async (toolInput) => this.toolCreateOutline(input.projectId, toolInput),
        runArchitectureGeneration: async (toolInput) => {
          const result = await this.runArchitectureStep({
            projectId: input.projectId,
            useMock: input.useMock,
            userNote: String(toolInput.instruction ?? "")
          });
          return result.summary || "故事设定生成已完成。";
        },
        runChapterGeneration: async (toolInput) => {
          const chapterId = typeof toolInput.chapterId === "string" ? toolInput.chapterId : this.repo.listChapters(input.projectId)[0]?.id;
          if (!chapterId) throw new Error("No chapter is available for draft generation.");
          const result = await this.runChapterDraftStep({
            projectId: input.projectId,
            chapterId,
            useMock: input.useMock,
            userNote: String(toolInput.instruction ?? "")
          });
          return result.summary || "章节草稿已生成。";
        },
        reviewChapter: async (toolInput) => this.toolReviewChapter(input.projectId, toolInput),
        queryKnowledge: async (toolInput) => this.toolQueryKnowledge(input.projectId, toolInput),
        summarizeProjectState: async () => this.toolSummarizeProjectState(input.projectId)
      });

      const updated = this.repo.updateConversationToolRun(run.id, { status: "succeeded", outputSummary, error: null });
      this.repo.createConversationMessage({ projectId: input.projectId, role: "assistant", content: outputSummary, toolName: input.action.toolName });
      this.repo.createConversationMessage({ projectId: input.projectId, role: "tool", content: outputSummary, toolName: input.action.toolName });
      return { run: updated, outputSummary };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const failed = this.repo.updateConversationToolRun(run.id, { status: "failed", error: message });
      this.repo.createConversationMessage({ projectId: input.projectId, role: "assistant", content: `执行失败：${message}`, toolName: input.action.toolName });
      return { run: failed, outputSummary: message };
    }
  }

  private toolCreateCharacter(projectId: string, input: Record<string, unknown>): string {
    const instruction = String(input.instruction ?? "");
    const count = /三|3/.test(instruction) ? 3 : 1;
    const created = Array.from({ length: count }, (_item, index) =>
      this.repo.createCharacter({
        projectId,
        name: count > 1 ? `待完善角色 ${index + 1}` : "待完善角色",
        role: instruction.includes("反派") ? "反派" : "角色",
        description: instruction || "由对话管理器创建，等待补充。"
      })
    );
    return `已创建 ${created.length} 个角色：${created.map((item) => item.name).join("、")}。`;
  }

  private toolUpdateWorldItem(projectId: string, input: Record<string, unknown>): string {
    const instruction = String(input.instruction ?? "");
    const worldItemId = typeof input.worldItemId === "string" ? input.worldItemId : null;
    const existing = worldItemId ? this.repo.listWorldItems(projectId).find((item) => item.id === worldItemId) : null;
    if (!existing) {
      throw new Error("没有匹配到要更新的世界设定，请在指令中写出设定名称。");
    }
    const updated = this.repo.updateWorldItem(existing.id, {
      content: [existing.content, `对话补充：${instruction}`].filter(Boolean).join("\n")
    });
    return `已更新世界设定：${updated.name}。`;
  }

  private toolCreateOutline(projectId: string, input: Record<string, unknown>): string {
    const instruction = String(input.instruction ?? "");
    const chapterId = typeof input.chapterId === "string" ? input.chapterId : null;
    const outline = this.repo.createOutline({
      projectId,
      chapterId,
      title: chapterId ? "对话补充章节大纲" : "对话补充全局大纲",
      content: instruction
    });
    return `已创建大纲：${outline.title}。`;
  }

  private toolReviewChapter(projectId: string, input: Record<string, unknown>): string {
    const chapterId = typeof input.chapterId === "string" ? input.chapterId : this.repo.listChapters(projectId)[0]?.id;
    if (!chapterId) throw new Error("No chapter is available for review.");
    const chapter = this.repo.getChapter(chapterId);
    if (!chapter) throw new Error("Chapter not found.");
    const notes = [
      `对话审阅：${String(input.instruction ?? "检查章节一致性")}`,
      `章节：${chapter.title}`,
      "建议检查：设定一致性、人物动机、伏笔回收、节奏推进。"
    ].join("\n");
    this.repo.updateChapter(chapter.id, { reviewNotes: notes, status: "reviewed" });
    return `已写入《${chapter.title}》的审阅意见。`;
  }

  private toolQueryKnowledge(projectId: string, input: Record<string, unknown>): string {
    const query = String(input.query ?? input.instruction ?? "");
    const matches = this.repo.searchKnowledge(projectId, query, 5);
    if (matches.length === 0) {
      return "没有找到匹配的知识片段。";
    }
    return `找到 ${matches.length} 条知识片段：${matches.map((item) => item.documentTitle).join("、")}。`;
  }

  private toolSummarizeProjectState(projectId: string): string {
    const project = this.repo.getProject(projectId);
    if (!project) throw new Error("Project not found.");
    const chapters = this.repo.listChapters(projectId);
    const accepted = chapters.filter((chapter) => chapter.status === "accepted").length;
    const openForeshadows = this.repo.listForeshadows(projectId).filter((item) => item.status === "open").length;
    return [
      `${project.title}：${project.status}`,
      `章节 ${accepted}/${chapters.length} 已定稿。`,
      `角色 ${this.repo.listCharacters(projectId).length} 个，世界设定 ${this.repo.listWorldItems(projectId).length} 条。`,
      `待回收伏笔 ${openForeshadows} 条，记忆 ${this.repo.listMemories(projectId).length} 条。`
    ].join(" ");
  }

  listGenerationStepRuns(projectId: string): GenerationStepRun[] {
    return this.repo.listGenerationStepRuns(projectId);
  }

  listMemorySuggestions(projectId: string): MemorySuggestion[] {
    return this.repo.listMemorySuggestions(projectId);
  }

  acceptMemorySuggestion(suggestionId: string): ReturnType<ZnovelRepository["acceptMemorySuggestion"]> {
    return this.repo.acceptMemorySuggestion(suggestionId);
  }

  rejectMemorySuggestion(suggestionId: string): MemorySuggestion {
    return this.repo.rejectMemorySuggestion(suggestionId);
  }

  async importKnowledgeFile(projectId: string): Promise<KnowledgeDocument | null> {
    const result = await dialog.showOpenDialog({
      title: "导入知识文件",
      properties: ["openFile"],
      filters: [{ name: "Text or Markdown", extensions: ["txt", "md"] }]
    });

    if (result.canceled || !result.filePaths[0]) {
      return null;
    }

    const filePath = result.filePaths[0];
    const extension = extname(filePath).toLowerCase();
    if (extension !== ".txt" && extension !== ".md") {
      throw new Error("Only .txt and .md files can be imported.");
    }

    return this.repo.createKnowledgeDocument({
      projectId,
      title: basename(filePath, extension),
      source: filePath,
      content: readFileSync(filePath, "utf8")
    });
  }

  searchKnowledge(projectId: string, query: string, limit = 5): KnowledgeSearchResult[] {
    return this.repo.searchKnowledge(projectId, query, limit);
  }

  listKnowledgeChunks(documentId: string): KnowledgeChunk[] {
    return this.repo.listKnowledgeChunks(documentId);
  }

  deleteKnowledgeDocument(documentId: string): void {
    this.repo.deleteKnowledgeDocument(documentId);
  }

  listChapterKnowledgeReferences(chapterId: string): ChapterKnowledgeReference[] {
    return this.repo.listChapterKnowledgeReferences(chapterId);
  }

  private searchKnowledgeForChapter(projectId: string, chapterId: string, userNote?: string): KnowledgeSearchResult[] {
    const chapter = this.repo.getChapter(chapterId);
    if (!chapter) {
      return [];
    }
    const outlines = this.repo.listOutlines(projectId).filter((item) => !item.chapterId || item.chapterId === chapterId);
    const query = [
      chapter.title,
      chapter.summary,
      outlines.map((item) => `${item.title} ${item.content}`).join(" "),
      this.repo.listCharacters(projectId).map((item) => item.name).join(" "),
      this.repo.listWorldItems(projectId).map((item) => `${item.name} ${item.category}`).join(" "),
      userNote ?? ""
    ]
      .join(" ")
      .trim();
    return this.repo.searchKnowledge(projectId, query, 5);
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
      const knowledgeReferences = this.searchKnowledgeForChapter(project.id, chapter.id, input.userNote);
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
          knowledgeChunks: knowledgeReferences,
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
      this.repo.replaceChapterKnowledgeReferences({ projectId: project.id, chapterId: chapter.id, references: knowledgeReferences });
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
        reviewNotes: JSON.stringify({ ...result.reviewReport, foreshadowSuggestions: result.foreshadowSuggestions }),
        summary: result.summary,
        status: "accepted",
        generationStatus: "accepted"
      });

      for (const suggestion of result.memorySuggestions) {
        this.repo.createMemorySuggestion({ ...suggestion, projectId: project.id, chapterId: chapter.id, source: "finalize" });
      }

      this.repo.updateGenerationStepRun(run.id, {
        status: "succeeded",
        outputSummary: `${result.summary || `Finalized ${chapter.title}.`} ${result.memorySuggestions.length} memory suggestions.`,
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
      defaultPath: `${safeFileStem(chapter.title)}.md`,
      filters: [
        { name: "Markdown", extensions: ["md"] },
        { name: "Text", extensions: ["txt"] }
      ]
    });

    if (result.canceled || !result.filePath) {
      return null;
    }

    writeFileSync(result.filePath, this.repo.renderChapterMarkdown(chapterId), "utf8");
    return result.filePath;
  }

  async exportProjectBook(projectId: string, format: "markdown" | "txt"): Promise<string | null> {
    const project = this.repo.getProject(projectId);
    if (!project) {
      throw new Error("Project not found.");
    }
    const extension = format === "txt" ? "txt" : "md";
    const result = await dialog.showSaveDialog({
      title: format === "txt" ? "Export full book TXT" : "Export full book Markdown",
      defaultPath: `${safeFileStem(project.title)}.${extension}`,
      filters: [{ name: format === "txt" ? "Text" : "Markdown", extensions: [extension] }]
    });
    if (result.canceled || !result.filePath) {
      return null;
    }
    writeFileSync(result.filePath, this.repo.renderProjectBook(projectId, format), "utf8");
    return result.filePath;
  }

  async exportProjectPackage(projectId: string): Promise<string | null> {
    const project = this.repo.getProject(projectId);
    if (!project) {
      throw new Error("Project not found.");
    }
    const result = await dialog.showSaveDialog({
      title: "Export Znovel project package",
      defaultPath: `${safeFileStem(project.title)}.znovel`,
      filters: [{ name: "Znovel Project", extensions: ["znovel"] }]
    });
    if (result.canceled || !result.filePath) {
      return null;
    }
    writeFileSync(result.filePath, JSON.stringify(this.repo.exportProjectPackage(projectId), null, 2), "utf8");
    return result.filePath;
  }

  async importProjectPackage(): Promise<ProjectImportResult | null> {
    const result = await dialog.showOpenDialog({
      title: "Import Znovel project package",
      properties: ["openFile"],
      filters: [{ name: "Znovel Project", extensions: ["znovel", "json"] }]
    });
    if (result.canceled || !result.filePaths[0]) {
      return null;
    }
    const payload = JSON.parse(readFileSync(result.filePaths[0], "utf8")) as unknown;
    return this.repo.importProjectPackage(payload);
  }

  async importPlainTextChapters(projectId: string): Promise<PlainTextChapterImportResult | null> {
    const result = await dialog.showOpenDialog({
      title: "Import plain text chapters",
      properties: ["openFile"],
      filters: [{ name: "Text or Markdown", extensions: ["txt", "md"] }]
    });
    if (result.canceled || !result.filePaths[0]) {
      return null;
    }
    const filePath = result.filePaths[0];
    const extension = extname(filePath).toLowerCase();
    if (extension !== ".txt" && extension !== ".md") {
      throw new Error("Only .txt and .md files can be imported.");
    }
    return this.repo.importPlainTextChapters({
      projectId,
      sourceTitle: basename(filePath, extension),
      content: readFileSync(filePath, "utf8")
    });
  }

  async backupProjectToDirectory(projectId: string): Promise<string | null> {
    const project = this.repo.getProject(projectId);
    if (!project) {
      throw new Error("Project not found.");
    }
    const result = await dialog.showOpenDialog({
      title: "Choose backup directory",
      properties: ["openDirectory", "createDirectory"]
    });
    if (result.canceled || !result.filePaths[0]) {
      return null;
    }
    const directory = result.filePaths[0];
    const stem = `${safeFileStem(project.title)}-${compactTimestamp()}`;
    const packagePath = join(directory, `${stem}.znovel`);
    writeFileSync(packagePath, JSON.stringify(this.repo.exportProjectPackage(projectId), null, 2), "utf8");
    writeFileSync(join(directory, `${stem}.md`), this.repo.renderProjectBook(projectId, "markdown"), "utf8");
    writeFileSync(join(directory, `${stem}.txt`), this.repo.renderProjectBook(projectId, "txt"), "utf8");
    return packagePath;
  }
}
