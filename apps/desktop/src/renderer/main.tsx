import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import type {
  AgentStepResult,
  Chapter,
  ChapterPipelineResult,
  CharacterProfile,
  ConversationDraftAction,
  ConversationMessage,
  ConversationToolRun,
  Foreshadow,
  GenerationConfig,
  GenerationStepKind,
  GenerationStepRun,
  ChapterKnowledgeReference,
  KnowledgeChunk,
  KnowledgeDocument,
  KnowledgeSearchResult,
  MemoryEntry,
  MemorySuggestion,
  OpenAICompatibleConfig,
  OutlineItem,
  Project,
  ReviewDimension,
  ReviewReport,
  StoryBible,
  WorldItem
} from "@znovel/shared";
import type { ZnovelApi } from "./api-types.js";
import { createBrowserPreviewApi } from "./browser-preview-api.js";
import "./styles.css";

type AppView = "home" | "dashboard" | "chapters" | "assets" | "outline" | "foreshadows" | "transfer" | "modelSettings";
type AssetTab = "characters" | "world" | "knowledge";

interface ModelProviderPreset {
  id: string;
  name: string;
  baseURL: string;
  models: string[];
  group: "overseas" | "domestic" | "aggregator" | "local" | "coding";
}

const MODEL_PROVIDERS: ModelProviderPreset[] = [
  { id: "openai", name: "OpenAI", group: "overseas", baseURL: "https://api.openai.com/v1", models: ["gpt-5.1", "gpt-4.1", "gpt-4.1-mini", "gpt-4o"] },
  { id: "anthropic", name: "Anthropic", group: "overseas", baseURL: "https://api.anthropic.com/v1", models: ["claude-sonnet-4.5", "claude-haiku-4.5"] },
  { id: "google", name: "Google Gemini", group: "overseas", baseURL: "https://generativelanguage.googleapis.com/v1beta/openai", models: ["gemini-2.5-pro", "gemini-2.5-flash"] },
  { id: "deepseek", name: "DeepSeek", group: "domestic", baseURL: "https://api.deepseek.com/v1", models: ["deepseek-chat", "deepseek-reasoner"] },
  { id: "moonshot", name: "Moonshot Kimi", group: "domestic", baseURL: "https://api.moonshot.cn/v1", models: ["kimi-k2", "moonshot-v1-128k"] },
  { id: "qwen", name: "通义千问", group: "domestic", baseURL: "https://dashscope.aliyuncs.com/compatible-mode/v1", models: ["qwen-max", "qwen-plus", "qwen-turbo"] },
  { id: "openrouter", name: "OpenRouter", group: "aggregator", baseURL: "https://openrouter.ai/api/v1", models: ["openai/gpt-4.1", "anthropic/claude-sonnet-4.5", "deepseek/deepseek-chat"] },
  { id: "siliconflow", name: "硅基流动", group: "aggregator", baseURL: "https://api.siliconflow.cn/v1", models: ["deepseek-ai/DeepSeek-V3", "Qwen/Qwen3-235B-A22B"] },
  { id: "ollama", name: "Ollama 本地", group: "local", baseURL: "http://127.0.0.1:11434/v1", models: ["llama3.1", "qwen2.5", "mistral"] },
  { id: "lmstudio", name: "LM Studio 本地", group: "local", baseURL: "http://127.0.0.1:1234/v1", models: ["local-model"] },
  { id: "github-copilot", name: "GitHub Copilot", group: "coding", baseURL: "", models: ["gpt-4.1", "claude-sonnet-4.5"] },
  { id: "custom", name: "自定义服务", group: "aggregator", baseURL: "", models: [] }
];

const MODEL_GROUPS: Array<{ id: ModelProviderPreset["group"] | "all"; label: string }> = [
  { id: "all", label: "全部" },
  { id: "overseas", label: "海外" },
  { id: "domestic", label: "国内" },
  { id: "aggregator", label: "聚合" },
  { id: "local", label: "本地" },
  { id: "coding", label: "编程套餐" }
];

function showBootError(error: unknown): void {
  const message = error instanceof Error ? `${error.message}\n${error.stack ?? ""}` : String(error);
  const root = document.getElementById("root");
  if (root) {
    root.innerHTML = `<div style="padding:24px;font-family:system-ui,sans-serif;color:#1d232a;white-space:pre-wrap;"><h1 style="font-size:20px;margin:0 0 12px;">Znovel failed to start</h1><p>${escapeHtml(message)}</p></div>`;
  }
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[char] ?? char);
}

function wordCount(text: string): number {
  const chinese = text.match(/[\u4e00-\u9fff]/g)?.length ?? 0;
  const latin = text.replace(/[\u4e00-\u9fff]/g, " ").trim().split(/\s+/).filter(Boolean).length;
  return chinese + latin;
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
}

function chapterText(chapter: Chapter): string {
  return chapter.acceptedMarkdown || chapter.draftMarkdown || chapter.markdown;
}

const reviewDimensionLabels: Record<ReviewDimension, string> = {
  setting: "设定一致性",
  character: "人物动机",
  timeline: "时间线",
  foreshadow: "伏笔",
  pacing: "节奏",
  repetition: "重复表达",
  hook: "读者钩子"
};

const memoryCategoryLabels: Record<MemoryEntry["category"], string> = {
  summary: "章节摘要",
  character_state: "角色状态",
  world_rule: "世界规则",
  foreshadow: "伏笔",
  style: "风格",
  note: "作者备注"
};

function parseReviewReport(value: string): ReviewReport | null {
  try {
    const parsed = JSON.parse(value) as ReviewReport;
    if (parsed && Array.isArray(parsed.issues)) {
      return { summary: parsed.summary ?? "", issues: parsed.issues, foreshadowSuggestions: parsed.foreshadowSuggestions ?? [] };
    }
  } catch {
    return null;
  }
  return null;
}

window.addEventListener("error", (event) => showBootError(event.error ?? event.message));
window.addEventListener("unhandledrejection", (event) => showBootError(event.reason));

function App(): React.ReactElement {
  const api = window.znovel!;
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [selectedChapterId, setSelectedChapterId] = useState("");
  const [characters, setCharacters] = useState<CharacterProfile[]>([]);
  const [worldItems, setWorldItems] = useState<WorldItem[]>([]);
  const [outlines, setOutlines] = useState<OutlineItem[]>([]);
  const [foreshadows, setForeshadows] = useState<Foreshadow[]>([]);
  const [memories, setMemories] = useState<MemoryEntry[]>([]);
  const [memorySuggestions, setMemorySuggestions] = useState<MemorySuggestion[]>([]);
  const [storyBible, setStoryBible] = useState<StoryBible | null>(null);
  const [generationConfigs, setGenerationConfigs] = useState<GenerationConfig[]>([]);
  const [generationStepRuns, setGenerationStepRuns] = useState<GenerationStepRun[]>([]);
  const [knowledgeDocuments, setKnowledgeDocuments] = useState<KnowledgeDocument[]>([]);
  const [chapterKnowledgeReferences, setChapterKnowledgeReferences] = useState<ChapterKnowledgeReference[]>([]);
  const [conversationMessages, setConversationMessages] = useState<ConversationMessage[]>([]);
  const [conversationToolRuns, setConversationToolRuns] = useState<ConversationToolRun[]>([]);
  const [pendingConversationAction, setPendingConversationAction] = useState<ConversationDraftAction | null>(null);
  const [modelConfig, setModelConfig] = useState<OpenAICompatibleConfig>({ baseURL: "https://api.openai.com/v1", model: "", apiKey: "", temperature: 0.7 });
  const [useMock, setUseMock] = useState(true);
  const [view, setView] = useState<AppView>("home");
  const [status, setStatus] = useState("准备就绪");
  const [running, setRunning] = useState(false);
  const [runningStep, setRunningStep] = useState<GenerationStepKind | null>(null);
  const [agentResult, setAgentResult] = useState<ChapterPipelineResult | null>(null);

  const selectedProject = useMemo(() => projects.find((project) => project.id === selectedProjectId) ?? null, [projects, selectedProjectId]);
  const selectedChapter = useMemo(() => chapters.find((chapter) => chapter.id === selectedChapterId) ?? null, [chapters, selectedChapterId]);
  const projectWordCount = useMemo(() => chapters.reduce((sum, chapter) => sum + wordCount(chapterText(chapter)), 0), [chapters]);
  const latestStepRuns = useMemo(() => {
    const latest = new Map<GenerationStepKind, GenerationStepRun>();
    for (const run of generationStepRuns) {
      if (!latest.has(run.step)) latest.set(run.step, run);
    }
    return latest;
  }, [generationStepRuns]);

  async function refreshProjects(nextSelectedProjectId = selectedProjectId): Promise<void> {
    const nextProjects = await api.projects.list();
    setProjects(nextProjects);
    if (nextProjects.length === 0) {
      setSelectedProjectId("");
      setView("home");
    } else if (!nextSelectedProjectId) {
      setSelectedProjectId(nextProjects[0]!.id);
    }
  }

  async function refreshProjectData(projectId: string): Promise<void> {
    const [
      nextChapters,
      nextCharacters,
      nextWorldItems,
      nextOutlines,
      nextForeshadows,
      nextMemories,
      nextMemorySuggestions,
      nextStoryBible,
      nextGenerationConfigs,
      nextGenerationStepRuns,
      nextKnowledgeDocuments,
      nextConversationMessages,
      nextConversationToolRuns
    ] = await Promise.all([
      api.chapters.list(projectId),
      api.characters.list(projectId),
      api.worldItems.list(projectId),
      api.outlines.list(projectId),
      api.foreshadows.list(projectId),
      api.memories.list(projectId),
      api.memorySuggestions.list(projectId),
      api.storyBible.get(projectId),
      api.generationConfigs.list(projectId),
      api.generationSteps.listRuns(projectId),
      api.knowledgeDocuments.list(projectId),
      api.conversation.list(projectId),
      api.conversation.listToolRuns(projectId)
    ]);

    setChapters(nextChapters);
    setCharacters(nextCharacters);
    setWorldItems(nextWorldItems);
    setOutlines(nextOutlines);
    setForeshadows(nextForeshadows);
    setMemories(nextMemories);
    setMemorySuggestions(nextMemorySuggestions);
    setStoryBible(nextStoryBible);
    setGenerationConfigs(nextGenerationConfigs);
    setGenerationStepRuns(nextGenerationStepRuns);
    setKnowledgeDocuments(nextKnowledgeDocuments);
    setConversationMessages(nextConversationMessages);
    setConversationToolRuns(nextConversationToolRuns);
    const nextSelectedChapterId = !selectedChapterId || !nextChapters.some((chapter) => chapter.id === selectedChapterId)
      ? nextChapters[0]?.id ?? ""
      : selectedChapterId;
    setSelectedChapterId(nextSelectedChapterId);
    setChapterKnowledgeReferences(nextSelectedChapterId ? await api.knowledge.listChapterReferences(nextSelectedChapterId) : []);
  }

  useEffect(() => {
    void refreshProjects("");
    void api.settings.getModelConfig().then((config) => {
      setModelConfig(config);
      setUseMock(!config.apiKey || !config.model);
    });
  }, []);

  useEffect(() => {
    if (selectedProjectId) void refreshProjectData(selectedProjectId);
  }, [selectedProjectId]);

  useEffect(() => {
    if (!selectedChapterId) {
      setChapterKnowledgeReferences([]);
      return;
    }
    void api.knowledge.listChapterReferences(selectedChapterId).then(setChapterKnowledgeReferences);
  }, [selectedChapterId]);

  async function createProject(input: { title: string; premise: string; genre: string; targetChapters: number; targetWordsPerChapter: number }): Promise<void> {
    const project = await api.projects.create(input);
    await refreshProjects(project.id);
    setSelectedProjectId(project.id);
    setSelectedChapterId("");
    setView("dashboard");
    setStatus("作品已创建");
  }

  async function updateProject(input: Partial<Pick<Project, "title" | "premise" | "genre" | "targetChapters" | "targetWordsPerChapter" | "status">>): Promise<void> {
    if (!selectedProject) return;
    const updated = await api.projects.update(selectedProject.id, input);
    setProjects((current) => current.map((project) => (project.id === updated.id ? updated : project)));
    setStatus("作品信息已保存");
  }

  async function createChapter(title: string): Promise<void> {
    if (!selectedProject) return;
    const chapter = await api.chapters.create({ projectId: selectedProject.id, title });
    await refreshProjectData(selectedProject.id);
    setSelectedChapterId(chapter.id);
    setView("chapters");
    setStatus("章节已创建");
  }

  async function saveChapter(input: Partial<Pick<Chapter, "title" | "draftMarkdown" | "reviewNotes" | "summary" | "status" | "generationStatus">>): Promise<void> {
    if (!selectedProject || !selectedChapter) return;
    await api.chapters.update(selectedChapter.id, input);
    await refreshProjectData(selectedProject.id);
    setStatus("章节已保存");
  }

  async function saveStoryBible(input: Partial<Pick<StoryBible, "coreSeed" | "worldview" | "characterMotivations" | "trilogyStructure">>): Promise<void> {
    if (!selectedProject) return;
    const updated = await api.storyBible.update(selectedProject.id, input);
    setStoryBible(updated);
    setStatus("故事设定集已保存");
  }

  async function runGenerationStep(step: GenerationStepKind): Promise<void> {
    if (!selectedProject) return;
    if ((step === "chapterDraft" || step === "finalizeMemory") && !selectedChapter) return;

    setRunningStep(step);
    setStatus("Step 正在运行");
    try {
      if (step === "architecture") await api.generationSteps.runArchitecture({ projectId: selectedProject.id, useMock });
      if (step === "directory") await api.generationSteps.runDirectory({ projectId: selectedProject.id, useMock });
      if (step === "chapterDraft" && selectedChapter) await api.generationSteps.runChapterDraft({ projectId: selectedProject.id, chapterId: selectedChapter.id, useMock });
      if (step === "finalizeMemory" && selectedChapter) await api.generationSteps.finalizeChapter({ projectId: selectedProject.id, chapterId: selectedChapter.id, useMock });
      await refreshProjectData(selectedProject.id);
      setStatus("Step 已完成");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error));
      await refreshProjectData(selectedProject.id);
    } finally {
      setRunningStep(null);
    }
  }

  async function acceptMemorySuggestion(suggestionId: string): Promise<void> {
    if (!selectedProject) return;
    await api.memorySuggestions.accept(suggestionId);
    await refreshProjectData(selectedProject.id);
    setStatus("记忆建议已写入");
  }

  async function rejectMemorySuggestion(suggestionId: string): Promise<void> {
    if (!selectedProject) return;
    await api.memorySuggestions.reject(suggestionId);
    await refreshProjectData(selectedProject.id);
    setStatus("记忆建议已拒绝");
  }

  async function confirmForeshadowSuggestion(suggestion: { foreshadowId: string | null; title: string; action: "resolve" | "reinforce"; reason: string }): Promise<void> {
    if (!selectedProject) return;
    const existing = suggestion.foreshadowId
      ? foreshadows.find((item) => item.id === suggestion.foreshadowId)
      : foreshadows.find((item) => item.title === suggestion.title);
    if (existing) {
      if (suggestion.action === "resolve") {
        await api.foreshadows.updateStatus(existing.id, "resolved");
      } else {
        await api.foreshadows.update(existing.id, {
          note: [existing.note, `强化建议：${suggestion.reason}`].filter(Boolean).join("\n")
        });
      }
    } else {
      await api.foreshadows.create({
        projectId: selectedProject.id,
        chapterId: selectedChapter?.id ?? null,
        title: suggestion.title || "未命名伏笔",
        note: suggestion.reason
      });
    }
    await refreshProjectData(selectedProject.id);
    setStatus(suggestion.action === "resolve" ? "伏笔已标记回收" : "伏笔建议已记录");
  }

  async function runAgent(): Promise<void> {
    if (!selectedProject || !selectedChapter) return;
    setRunning(true);
    setAgentResult(null);
    setStatus("AI Agent 正在运行");
    try {
      const result = await api.agent.runChapterPipeline({ projectId: selectedProject.id, chapterId: selectedChapter.id, useMock });
      setAgentResult(result);
      await refreshProjectData(selectedProject.id);
      setStatus("AI Agent 已完成");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error));
    } finally {
      setRunning(false);
    }
  }

  async function exportMarkdown(): Promise<void> {
    if (!selectedChapter) return;
    const filePath = await api.chapters.exportMarkdown(selectedChapter.id);
    if (filePath) setStatus(`已导出：${filePath}`);
  }

  async function exportProjectBook(format: "markdown" | "txt"): Promise<void> {
    if (!selectedProject) return;
    const filePath = await api.projects.exportBook(selectedProject.id, format);
    if (filePath) setStatus(`Exported: ${filePath}`);
  }

  async function exportProjectPackage(): Promise<void> {
    if (!selectedProject) return;
    const filePath = await api.projects.exportPackage(selectedProject.id);
    if (filePath) setStatus(`Project package exported: ${filePath}`);
  }

  async function importProjectPackage(): Promise<void> {
    try {
      const result = await api.projects.importPackage();
      if (!result) return;
      await refreshProjects(result.project.id);
      setSelectedProjectId(result.project.id);
      setSelectedChapterId("");
      setView("dashboard");
      setStatus(`Imported project: ${result.project.title}`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error));
    }
  }

  async function importTextChapters(): Promise<void> {
    if (!selectedProject) return;
    try {
      const result = await api.projects.importTextChapters(selectedProject.id);
      if (!result) return;
      await refreshProjectData(selectedProject.id);
      setSelectedChapterId(result.chapters[0]?.id ?? selectedChapterId);
      setView("chapters");
      setStatus(`Imported ${result.createdCount} chapters.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error));
    }
  }

  async function backupProject(): Promise<void> {
    if (!selectedProject) return;
    const filePath = await api.projects.backupToDirectory(selectedProject.id);
    if (filePath) setStatus(`Backup complete: ${filePath}`);
  }

  async function previewConversation(message: string): Promise<void> {
    if (!selectedProject) return;
    setStatus("对话管理器正在解析");
    try {
      const result = await api.conversation.previewAction({
        projectId: selectedProject.id,
        message,
        useMock,
        chapterId: selectedChapter?.id ?? null
      });
      setPendingConversationAction(result.action);
      await refreshProjectData(selectedProject.id);
      setStatus("请确认对话动作");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error));
    }
  }

  async function confirmConversation(): Promise<void> {
    if (!selectedProject || !pendingConversationAction) return;
    setStatus("对话动作正在执行");
    try {
      await api.conversation.confirmAction({ projectId: selectedProject.id, action: pendingConversationAction, useMock });
      setPendingConversationAction(null);
      await refreshProjectData(selectedProject.id);
      setStatus("对话动作已完成");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error));
      await refreshProjectData(selectedProject.id);
    }
  }

  if (view === "modelSettings") {
    return (
      <ModelSettingsPage
        api={api}
        config={modelConfig}
        onBack={() => setView(selectedProject ? "dashboard" : "home")}
        onSave={(saved) => {
          setModelConfig(saved);
          setUseMock(!saved.apiKey || !saved.model);
          setStatus("模型配置已保存");
        }}
      />
    );
  }

  if (view === "home" || !selectedProject) {
    return <HomePage projects={projects} onCreateProject={createProject} onImportProjectPackage={importProjectPackage} onOpenProject={(projectId) => { setSelectedProjectId(projectId); setView("dashboard"); }} />;
  }

  return (
    <main className="app-shell">
      <Sidebar
        chapters={chapters}
        project={selectedProject}
        selectedChapterId={selectedChapterId}
        view={view}
        onCreateChapter={createChapter}
        onSelectChapter={(chapterId) => { setSelectedChapterId(chapterId); setView("chapters"); }}
        onSetView={setView}
      />

      <section className="workspace">
        <WorkspaceHeader
          modelConfig={modelConfig}
          project={selectedProject}
          status={status}
          useMock={useMock}
          onBackHome={() => setView("home")}
          onSetUseMock={setUseMock}
          onOpenModels={() => setView("modelSettings")}
        />

        {view === "dashboard" ? (
          <DashboardPage
            chapters={chapters}
            characters={characters}
            foreshadows={foreshadows}
            generationConfigs={generationConfigs}
            knowledgeDocuments={knowledgeDocuments}
            latestStepRuns={latestStepRuns}
            memories={memories}
            outlines={outlines}
            project={selectedProject}
            projectWordCount={projectWordCount}
            storyBible={storyBible}
            worldItems={worldItems}
            onRunStep={runGenerationStep}
            runningStep={runningStep}
          />
        ) : null}

        {view === "chapters" ? (
          <ChapterPage
            agentResult={agentResult}
            chapter={selectedChapter}
            chapters={chapters}
            chapterKnowledgeReferences={chapterKnowledgeReferences}
            characters={characters}
            foreshadows={foreshadows}
            memories={memories}
            memorySuggestions={memorySuggestions}
            outlines={outlines}
            running={running}
            runningStep={runningStep}
            storyBible={storyBible}
            worldItems={worldItems}
            onExport={exportMarkdown}
            onRunAgent={runAgent}
            onRunStep={runGenerationStep}
            onSaveChapter={saveChapter}
            onAcceptMemorySuggestion={acceptMemorySuggestion}
            onRejectMemorySuggestion={rejectMemorySuggestion}
            onConfirmForeshadowSuggestion={confirmForeshadowSuggestion}
          />
        ) : null}

        {view === "assets" ? (
          <AssetsPage
            api={api}
            characters={characters}
            knowledgeDocuments={knowledgeDocuments}
            projectId={selectedProject.id}
            worldItems={worldItems}
            onRefresh={() => refreshProjectData(selectedProject.id)}
            onSetStatus={setStatus}
          />
        ) : null}

        {view === "outline" ? (
          <OutlinePage api={api} chapters={chapters} outlines={outlines} projectId={selectedProject.id} onRefresh={() => refreshProjectData(selectedProject.id)} onSetStatus={setStatus} />
        ) : null}

        {view === "foreshadows" ? (
          <ForeshadowPage api={api} chapters={chapters} foreshadows={foreshadows} projectId={selectedProject.id} onRefresh={() => refreshProjectData(selectedProject.id)} onSetStatus={setStatus} />
        ) : null}

        {view === "transfer" ? (
          <TransferPage
            chapters={chapters}
            knowledgeDocuments={knowledgeDocuments}
            memories={memories}
            project={selectedProject}
            projectWordCount={projectWordCount}
            onBackupProject={backupProject}
            onExportBook={exportProjectBook}
            onExportPackage={exportProjectPackage}
            onImportPackage={importProjectPackage}
            onImportTextChapters={importTextChapters}
          />
        ) : null}
      </section>

      <Inspector
        conversationToolRuns={conversationToolRuns}
        conversationMessages={conversationMessages}
        memories={memories}
        pendingAction={pendingConversationAction}
        project={selectedProject}
        storyBible={storyBible}
        useMock={useMock}
        onCancelConversationAction={() => setPendingConversationAction(null)}
        onConfirmConversationAction={confirmConversation}
        onPreviewConversationAction={previewConversation}
        onSaveProject={updateProject}
        onSaveStoryBible={saveStoryBible}
      />
    </main>
  );
}

function HomePage({
  projects,
  onCreateProject,
  onImportProjectPackage,
  onOpenProject
}: {
  projects: Project[];
  onCreateProject: (input: { title: string; premise: string; genre: string; targetChapters: number; targetWordsPerChapter: number }) => Promise<void>;
  onImportProjectPackage: () => Promise<void>;
  onOpenProject: (projectId: string) => void;
}): React.ReactElement {
  const [draft, setDraft] = useState({ title: "", premise: "", genre: "玄幻", targetChapters: 20, targetWordsPerChapter: 3000 });

  return (
    <main className="home-shell">
      <header className="home-header">
        <div>
          <h1>Znovel</h1>
          <p>本地优先的 AI 长篇小说创作工作台</p>
        </div>
        <button className="ghost-button" onClick={() => void onImportProjectPackage()}>Import .znovel</button>
      </header>
      <section className="home-grid">
        <form
          className="panel form-panel"
          onSubmit={(event) => {
            event.preventDefault();
            if (draft.title.trim()) void onCreateProject(draft);
          }}
        >
          <h2>新建作品</h2>
          <label>作品名<input value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} /></label>
          <label>核心设定<textarea value={draft.premise} onChange={(event) => setDraft({ ...draft, premise: event.target.value })} /></label>
          <div className="field-grid">
            <label>类型<input value={draft.genre} onChange={(event) => setDraft({ ...draft, genre: event.target.value })} /></label>
            <label>目标章节<input min={1} type="number" value={draft.targetChapters} onChange={(event) => setDraft({ ...draft, targetChapters: Number(event.target.value) || 1 })} /></label>
            <label>单章字数<input min={100} type="number" value={draft.targetWordsPerChapter} onChange={(event) => setDraft({ ...draft, targetWordsPerChapter: Number(event.target.value) || 100 })} /></label>
          </div>
          <button disabled={!draft.title.trim()} type="submit">创建作品</button>
        </form>

        <section className="project-list">
          <div className="section-title"><h2>已有作品</h2><span>{projects.length} 个项目</span></div>
          {projects.map((project) => (
            <button className="project-row" key={project.id} onClick={() => onOpenProject(project.id)}>
              <strong>{project.title}</strong>
              <span>{project.genre || "未分类"} · {statusLabel(project.status)}</span>
              <small>最近编辑 {formatDate(project.updatedAt)}</small>
            </button>
          ))}
          {projects.length === 0 ? <p className="empty-copy">还没有作品。先建一个项目，今天的长篇从第一行开始。</p> : null}
        </section>
      </section>
    </main>
  );
}

function Sidebar({
  chapters,
  project,
  selectedChapterId,
  view,
  onCreateChapter,
  onSelectChapter,
  onSetView
}: {
  chapters: Chapter[];
  project: Project;
  selectedChapterId: string;
  view: AppView;
  onCreateChapter: (title: string) => Promise<void>;
  onSelectChapter: (chapterId: string) => void;
  onSetView: (view: AppView) => void;
}): React.ReactElement {
  const [chapterTitle, setChapterTitle] = useState("");
  const navItems: Array<{ view: AppView; label: string }> = [
    { view: "dashboard", label: "仪表盘" },
    { view: "chapters", label: "章节编辑" },
    { view: "assets", label: "创作资料" },
    { view: "outline", label: "大纲" },
    { view: "foreshadows", label: "伏笔" }
    , { view: "transfer", label: "Import/Export" }
  ];

  return (
    <aside className="sidebar">
      <div className="brand"><span>Znovel</span><small>{project.genre || "未分类"}</small></div>
      <nav className="nav-list">
        {navItems.map((item) => <button className={view === item.view ? "nav-item active" : "nav-item"} key={item.view} onClick={() => onSetView(item.view)}>{item.label}</button>)}
      </nav>
      <section>
        <div className="section-title"><h2>章节树</h2><small>{chapters.length}</small></div>
        <form
          className="inline-form"
          onSubmit={(event) => {
            event.preventDefault();
            void onCreateChapter(chapterTitle || `第 ${chapters.length + 1} 章`).then(() => setChapterTitle(""));
          }}
        >
          <input placeholder="新章节标题" value={chapterTitle} onChange={(event) => setChapterTitle(event.target.value)} />
          <button type="submit">添加</button>
        </form>
        <div className="chapter-list">
          {chapters.map((chapter) => (
            <button className={chapter.id === selectedChapterId ? "chapter-row active" : "chapter-row"} key={chapter.id} onClick={() => onSelectChapter(chapter.id)}>
              <span>{chapter.position}. {chapter.title}</span>
              <small>{generationLabel(chapter.generationStatus)}</small>
            </button>
          ))}
        </div>
      </section>
    </aside>
  );
}

function WorkspaceHeader({
  modelConfig,
  project,
  status,
  useMock,
  onBackHome,
  onOpenModels,
  onSetUseMock
}: {
  modelConfig: OpenAICompatibleConfig;
  project: Project;
  status: string;
  useMock: boolean;
  onBackHome: () => void;
  onOpenModels: () => void;
  onSetUseMock: (value: boolean) => void;
}): React.ReactElement {
  return (
    <header className="workspace-header">
      <div>
        <button className="ghost-button" onClick={onBackHome}>项目首页</button>
        <h1>{project.title}</h1>
        <p>{status}</p>
      </div>
      <div className="header-actions">
        <label className="check-row"><input checked={useMock} type="checkbox" onChange={(event) => onSetUseMock(event.target.checked)} />模拟 Agent</label>
        <button className="ghost-button" onClick={onOpenModels}>{modelConfig.model || "配置模型"}</button>
      </div>
    </header>
  );
}

function DashboardPage({
  chapters,
  characters,
  foreshadows,
  generationConfigs,
  knowledgeDocuments,
  latestStepRuns,
  memories,
  outlines,
  project,
  projectWordCount,
  storyBible,
  worldItems,
  runningStep,
  onRunStep
}: {
  chapters: Chapter[];
  characters: CharacterProfile[];
  foreshadows: Foreshadow[];
  generationConfigs: GenerationConfig[];
  knowledgeDocuments: KnowledgeDocument[];
  latestStepRuns: Map<GenerationStepKind, GenerationStepRun>;
  memories: MemoryEntry[];
  outlines: OutlineItem[];
  project: Project;
  projectWordCount: number;
  storyBible: StoryBible | null;
  worldItems: WorldItem[];
  runningStep: GenerationStepKind | null;
  onRunStep: (step: GenerationStepKind) => Promise<void>;
}): React.ReactElement {
  const accepted = chapters.filter((chapter) => chapter.status === "accepted").length;
  const openForeshadows = foreshadows.filter((item) => item.status === "open").length;
  const progress = project.targetChapters > 0 ? Math.round((accepted / project.targetChapters) * 100) : 0;

  return (
    <div className="page-grid">
      <section className="metric-grid">
        <Metric label="章节进度" value={`${accepted}/${project.targetChapters}`} detail={`${progress}% 定稿`} />
        <Metric label="正文估算" value={`${projectWordCount}`} detail={`目标 ${project.targetWordsPerChapter}/章`} />
        <Metric label="待回收伏笔" value={`${openForeshadows}`} detail={`${foreshadows.length} 条伏笔`} />
        <Metric label="资料规模" value={`${characters.length + worldItems.length}`} detail={`${knowledgeDocuments.length} 份知识文档`} />
      </section>

      <section className="panel">
        <div className="section-title"><h2>Step 生成</h2><span>单步可重跑</span></div>
        <div className="step-grid">
          {[
            { step: "architecture" as const, label: "生成设定", disabled: false },
            { step: "directory" as const, label: "生成目录", disabled: !storyBible?.coreSeed.trim() },
            { step: "chapterDraft" as const, label: "生成当前章", disabled: chapters.length === 0 },
            { step: "finalizeMemory" as const, label: "定稿并更新记忆", disabled: chapters.length === 0 }
          ].map((item) => (
            <button className="step-button" disabled={item.disabled || runningStep !== null} key={item.step} onClick={() => void onRunStep(item.step)}>
              <strong>{runningStep === item.step ? "运行中" : item.label}</strong>
              <small>{formatStepRun(latestStepRuns.get(item.step))}</small>
            </button>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="section-title"><h2>项目要素</h2><span>{statusLabel(project.status)}</span></div>
        <div className="overview-list">
          <span>故事设定集：{storyBible?.coreSeed.trim() ? "已填写" : "待补充"}</span>
          <span>角色：{characters.length}</span>
          <span>世界设定：{worldItems.length}</span>
          <span>大纲：{outlines.length}</span>
          <span>记忆：{memories.length}</span>
          <span>模型路由：{generationConfigs.length}</span>
        </div>
      </section>
    </div>
  );
}

function ChapterPage({
  agentResult,
  chapter,
  chapterKnowledgeReferences,
  characters,
  foreshadows,
  memories,
  memorySuggestions,
  outlines,
  running,
  runningStep,
  storyBible,
  worldItems,
  onExport,
  onRunAgent,
  onRunStep,
  onSaveChapter,
  onAcceptMemorySuggestion,
  onRejectMemorySuggestion,
  onConfirmForeshadowSuggestion
}: {
  agentResult: ChapterPipelineResult | null;
  chapter: Chapter | null;
  chapters: Chapter[];
  chapterKnowledgeReferences: ChapterKnowledgeReference[];
  characters: CharacterProfile[];
  foreshadows: Foreshadow[];
  memories: MemoryEntry[];
  memorySuggestions: MemorySuggestion[];
  outlines: OutlineItem[];
  running: boolean;
  runningStep: GenerationStepKind | null;
  storyBible: StoryBible | null;
  worldItems: WorldItem[];
  onExport: () => Promise<void>;
  onRunAgent: () => Promise<void>;
  onRunStep: (step: GenerationStepKind) => Promise<void>;
  onSaveChapter: (input: Partial<Pick<Chapter, "title" | "draftMarkdown" | "reviewNotes" | "summary" | "status" | "generationStatus">>) => Promise<void>;
  onAcceptMemorySuggestion: (suggestionId: string) => Promise<void>;
  onRejectMemorySuggestion: (suggestionId: string) => Promise<void>;
  onConfirmForeshadowSuggestion: (suggestion: { foreshadowId: string | null; title: string; action: "resolve" | "reinforce"; reason: string }) => Promise<void>;
}): React.ReactElement {
  const [draft, setDraft] = useState("");
  const [title, setTitle] = useState("");
  const [reviewNotes, setReviewNotes] = useState("");
  const [summary, setSummary] = useState("");

  useEffect(() => {
    setDraft(chapter?.draftMarkdown || chapter?.markdown || "");
    setTitle(chapter?.title ?? "");
    setReviewNotes(chapter?.reviewNotes ?? "");
    setSummary(chapter?.summary ?? "");
  }, [chapter?.id]);

  const reviewReport = useMemo(() => parseReviewReport(reviewNotes), [reviewNotes]);
  const chapterMemorySuggestions = memorySuggestions.filter((item) => item.chapterId === chapter?.id && item.status === "pending");

  if (!chapter) {
    return <div className="empty-state">先在左侧创建一个章节。</div>;
  }

  return (
    <div className="chapter-workspace">
      <section className="editor-pane">
        <div className="editor-toolbar">
          <input value={title} onChange={(event) => setTitle(event.target.value)} onBlur={() => void onSaveChapter({ title })} />
          <button onClick={() => void onSaveChapter({ draftMarkdown: draft, reviewNotes, summary })}>保存草稿</button>
          <button className="ghost-button" onClick={() => void onExport()}>导出</button>
        </div>
        <div className="draft-tabs">
          <span>草稿：{chapter.draftMarkdown ? "可编辑" : "空"}</span>
          <span>定稿：{chapter.acceptedMarkdown ? "已定稿" : "未定稿"}</span>
          <span>状态：{generationLabel(chapter.generationStatus)}</span>
          <span>字数：{wordCount(draft)}</span>
        </div>
        <textarea className="markdown-editor" spellCheck={false} value={draft} onChange={(event) => setDraft(event.target.value)} />
      </section>

      <aside className="chapter-context">
        <section className="panel">
          <div className="section-title"><h2>生成动作</h2><span>草稿不覆盖定稿</span></div>
          <div className="tool-row">
            <button disabled={runningStep !== null} onClick={() => void onRunStep("chapterDraft")}>生成章节</button>
            <button disabled={runningStep !== null || !draft.trim()} onClick={() => void onRunStep("finalizeMemory")}>定稿记忆</button>
            <button className="ghost-button" disabled={running} onClick={() => void onRunAgent()}>{running ? "运行中" : "旧 Agent"}</button>
          </div>
        </section>

        <section className="panel">
          <h2>审稿与摘要</h2>
          {reviewReport ? (
            <ReviewReportView report={reviewReport} onConfirmForeshadowSuggestion={onConfirmForeshadowSuggestion} />
          ) : (
            <label>审稿意见<textarea value={reviewNotes} onChange={(event) => setReviewNotes(event.target.value)} onBlur={() => void onSaveChapter({ reviewNotes })} /></label>
          )}
          <label>章节摘要<textarea value={summary} onChange={(event) => setSummary(event.target.value)} onBlur={() => void onSaveChapter({ summary })} /></label>
        </section>

        <section className="panel context-list">
          <h2>建议写入记忆</h2>
          {chapterMemorySuggestions.length === 0 ? <small>暂无待确认记忆建议</small> : null}
          {chapterMemorySuggestions.map((suggestion) => (
            <article className="memory-suggestion" key={suggestion.id}>
              <strong>{suggestion.subject}</strong>
              <small>{memoryCategoryLabels[suggestion.category]}</small>
              <p>{suggestion.content}</p>
              <div className="tool-row">
                <button onClick={() => void onAcceptMemorySuggestion(suggestion.id)}>接受</button>
                <button className="ghost-button" onClick={() => void onRejectMemorySuggestion(suggestion.id)}>拒绝</button>
              </div>
            </article>
          ))}
        </section>

        <section className="panel context-list">
          <h2>本章上下文</h2>
          <small>设定集：{storyBible?.coreSeed || "未填写"}</small>
          <small>相关大纲：{outlines.filter((item) => !item.chapterId || item.chapterId === chapter.id).length}</small>
          <small>角色：{characters.length}</small>
          <small>世界设定：{worldItems.length}</small>
          <small>待回收伏笔：{foreshadows.filter((item) => item.status === "open").length}</small>
          <small>记忆：{memories.length}</small>
        </section>

        <section className="panel context-list">
          <h2>本章知识引用</h2>
          {chapterKnowledgeReferences.length === 0 ? <small>暂无引用片段</small> : null}
          {chapterKnowledgeReferences.slice(0, 5).map((reference) => (
            <article className="knowledge-reference" key={reference.id}>
              <strong>{reference.documentTitle}</strong>
              <small>{reference.documentSource || "手动资料"}</small>
              <p>{reference.snippet}</p>
            </article>
          ))}
        </section>

        <AgentSteps steps={agentResult?.steps ?? []} />
      </aside>
    </div>
  );
}

function TransferPage({
  chapters,
  knowledgeDocuments,
  memories,
  project,
  projectWordCount,
  onBackupProject,
  onExportBook,
  onExportPackage,
  onImportPackage,
  onImportTextChapters
}: {
  chapters: Chapter[];
  knowledgeDocuments: KnowledgeDocument[];
  memories: MemoryEntry[];
  project: Project;
  projectWordCount: number;
  onBackupProject: () => Promise<void>;
  onExportBook: (format: "markdown" | "txt") => Promise<void>;
  onExportPackage: () => Promise<void>;
  onImportPackage: () => Promise<void>;
  onImportTextChapters: () => Promise<void>;
}): React.ReactElement {
  return (
    <div className="page-grid transfer-page">
      <section className="metric-grid">
        <Metric label="Chapters" value={`${chapters.length}`} detail={`${projectWordCount} words estimated`} />
        <Metric label="Knowledge" value={`${knowledgeDocuments.length}`} detail="documents included in package" />
        <Metric label="Memory" value={`${memories.length}`} detail="accepted memory records" />
        <Metric label="Package" value=".znovel" detail="portable project backup" />
      </section>

      <section className="panel transfer-actions">
        <div className="section-title"><h2>Export</h2><span>{project.title}</span></div>
        <div className="transfer-grid">
          <button onClick={() => void onExportBook("markdown")}>
            <strong>Full book Markdown</strong>
            <small>Exports chapters in their current order.</small>
          </button>
          <button onClick={() => void onExportBook("txt")}>
            <strong>Full book TXT</strong>
            <small>Plain text handoff for external editors.</small>
          </button>
          <button onClick={() => void onExportPackage()}>
            <strong>Project package</strong>
            <small>Creates a .znovel package with project data and knowledge content.</small>
          </button>
          <button onClick={() => void onBackupProject()}>
            <strong>Local backup folder</strong>
            <small>Writes .znovel, Markdown, and TXT copies to a directory.</small>
          </button>
        </div>
      </section>

      <section className="panel transfer-actions">
        <div className="section-title"><h2>Import</h2><span>Import writes only after validation.</span></div>
        <div className="transfer-grid">
          <button className="ghost-button" onClick={() => void onImportPackage()}>
            <strong>Import .znovel</strong>
            <small>Creates a new project without overwriting the current one.</small>
          </button>
          <button className="ghost-button" onClick={() => void onImportTextChapters()}>
            <strong>Import text chapters</strong>
            <small>Splits .txt or .md by chapter headings and appends chapters here.</small>
          </button>
        </div>
      </section>
    </div>
  );
}

function AssetsPage({
  api,
  characters,
  knowledgeDocuments,
  projectId,
  worldItems,
  onRefresh,
  onSetStatus
}: {
  api: ZnovelApi;
  characters: CharacterProfile[];
  knowledgeDocuments: KnowledgeDocument[];
  projectId: string;
  worldItems: WorldItem[];
  onRefresh: () => Promise<void>;
  onSetStatus: (status: string) => void;
}): React.ReactElement {
  const [tab, setTab] = useState<AssetTab>("characters");
  const [selectedId, setSelectedId] = useState("");
  const selectedCharacter = characters.find((item) => item.id === selectedId) ?? characters[0] ?? null;
  const selectedWorldItem = worldItems.find((item) => item.id === selectedId) ?? worldItems[0] ?? null;
  const selectedDocument = knowledgeDocuments.find((item) => item.id === selectedId) ?? knowledgeDocuments[0] ?? null;

  return (
    <EntityManager
      tabs={[
        { id: "characters", label: `角色 ${characters.length}` },
        { id: "world", label: `世界设定 ${worldItems.length}` },
        { id: "knowledge", label: `知识文档 ${knowledgeDocuments.length}` }
      ]}
      activeTab={tab}
      onSetTab={(next) => { setTab(next as AssetTab); setSelectedId(""); }}
      list={
        tab === "characters"
          ? characters.map((item) => ({ id: item.id, title: item.name, detail: item.role || "未定位" }))
          : tab === "world"
            ? worldItems.map((item) => ({ id: item.id, title: item.name, detail: item.category }))
            : knowledgeDocuments.map((item) => ({ id: item.id, title: item.title, detail: item.segmentStatus }))
      }
      selectedId={selectedId}
      onSelect={setSelectedId}
      createLabel={tab === "characters" ? "新建角色" : tab === "world" ? "新建设定" : "新建知识"}
      onCreate={async () => {
        if (tab === "characters") {
          const item = await api.characters.create({ projectId, name: "未命名角色", role: "", description: "" });
          setSelectedId(item.id);
        } else if (tab === "world") {
          const item = await api.worldItems.create({ projectId, name: "未命名设定", category: "setting", content: "" });
          setSelectedId(item.id);
        } else {
          const item = await api.knowledgeDocuments.create({ projectId, title: "未命名资料", source: "manual", content: "" });
          setSelectedId(item.id);
        }
        await onRefresh();
        onSetStatus("资料已创建");
      }}
    >
      {tab === "characters" && selectedCharacter ? <CharacterForm api={api} item={selectedCharacter} onRefresh={onRefresh} onSetStatus={onSetStatus} /> : null}
      {tab === "world" && selectedWorldItem ? <WorldItemForm api={api} item={selectedWorldItem} onRefresh={onRefresh} onSetStatus={onSetStatus} /> : null}
      {tab === "knowledge" && selectedDocument ? <KnowledgeWorkbench api={api} item={selectedDocument} onRefresh={onRefresh} onSetStatus={onSetStatus} /> : null}
    </EntityManager>
  );
}

function OutlinePage({ api, chapters, outlines, projectId, onRefresh, onSetStatus }: { api: ZnovelApi; chapters: Chapter[]; outlines: OutlineItem[]; projectId: string; onRefresh: () => Promise<void>; onSetStatus: (status: string) => void }): React.ReactElement {
  const [selectedId, setSelectedId] = useState("");
  const selected = outlines.find((item) => item.id === selectedId) ?? outlines[0] ?? null;
  return (
    <EntityManager
      tabs={[{ id: "outline", label: `大纲 ${outlines.length}` }]}
      activeTab="outline"
      onSetTab={() => undefined}
      list={outlines.map((item) => ({ id: item.id, title: item.title, detail: chapterTitle(chapters, item.chapterId) }))}
      selectedId={selectedId}
      onSelect={setSelectedId}
      createLabel="新建大纲"
      onCreate={async () => {
        const item = await api.outlines.create({ projectId, title: "未命名大纲", content: "", chapterId: null });
        setSelectedId(item.id);
        await onRefresh();
        onSetStatus("大纲已创建");
      }}
    >
      {selected ? <OutlineForm api={api} chapters={chapters} item={selected} onRefresh={onRefresh} onSetStatus={onSetStatus} /> : null}
    </EntityManager>
  );
}

function ForeshadowPage({ api, chapters, foreshadows, projectId, onRefresh, onSetStatus }: { api: ZnovelApi; chapters: Chapter[]; foreshadows: Foreshadow[]; projectId: string; onRefresh: () => Promise<void>; onSetStatus: (status: string) => void }): React.ReactElement {
  const [selectedId, setSelectedId] = useState("");
  const selected = foreshadows.find((item) => item.id === selectedId) ?? foreshadows[0] ?? null;
  return (
    <EntityManager
      tabs={[{ id: "open", label: `待回收 ${foreshadows.filter((item) => item.status === "open").length}` }, { id: "resolved", label: `已回收 ${foreshadows.filter((item) => item.status === "resolved").length}` }]}
      activeTab="open"
      onSetTab={() => undefined}
      list={foreshadows.map((item) => ({ id: item.id, title: item.title, detail: `${item.status === "open" ? "待回收" : "已回收"} · ${chapterTitle(chapters, item.chapterId)}` }))}
      selectedId={selectedId}
      onSelect={setSelectedId}
      createLabel="新建伏笔"
      onCreate={async () => {
        const item = await api.foreshadows.create({ projectId, title: "未命名伏笔", note: "", chapterId: null });
        setSelectedId(item.id);
        await onRefresh();
        onSetStatus("伏笔已创建");
      }}
    >
      {selected ? <ForeshadowForm api={api} chapters={chapters} item={selected} onRefresh={onRefresh} onSetStatus={onSetStatus} /> : null}
    </EntityManager>
  );
}

function EntityManager({
  activeTab,
  children,
  createLabel,
  list,
  selectedId,
  tabs,
  onCreate,
  onSelect,
  onSetTab
}: {
  activeTab: string;
  children: React.ReactNode;
  createLabel: string;
  list: Array<{ id: string; title: string; detail: string }>;
  selectedId: string;
  tabs: Array<{ id: string; label: string }>;
  onCreate: () => Promise<void>;
  onSelect: (id: string) => void;
  onSetTab: (id: string) => void;
}): React.ReactElement {
  return (
    <div className="manager-layout">
      <aside className="manager-list">
        <div className="tab-row">{tabs.map((tab) => <button className={activeTab === tab.id ? "chip active" : "chip"} key={tab.id} onClick={() => onSetTab(tab.id)}>{tab.label}</button>)}</div>
        <button onClick={() => void onCreate()}>{createLabel}</button>
        <div className="entity-list">
          {list.map((item) => <button className={selectedId === item.id ? "entity-row active" : "entity-row"} key={item.id} onClick={() => onSelect(item.id)}><strong>{item.title}</strong><small>{item.detail}</small></button>)}
        </div>
      </aside>
      <section className="manager-detail">{children || <div className="empty-state">选择或新建一条记录。</div>}</section>
    </div>
  );
}

function CharacterForm({ api, item, onRefresh, onSetStatus }: { api: ZnovelApi; item: CharacterProfile; onRefresh: () => Promise<void>; onSetStatus: (status: string) => void }): React.ReactElement {
  const [draft, setDraft] = useState(item);
  useEffect(() => setDraft(item), [item.id]);
  return <DetailForm title="角色详情" onSave={async () => { await api.characters.update(item.id, draft); await onRefresh(); onSetStatus("角色已保存"); }}>
    <label>名称<input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></label>
    <label>定位<input value={draft.role} onChange={(event) => setDraft({ ...draft, role: event.target.value })} /></label>
    <label>说明<textarea value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} /></label>
  </DetailForm>;
}

function WorldItemForm({ api, item, onRefresh, onSetStatus }: { api: ZnovelApi; item: WorldItem; onRefresh: () => Promise<void>; onSetStatus: (status: string) => void }): React.ReactElement {
  const [draft, setDraft] = useState(item);
  useEffect(() => setDraft(item), [item.id]);
  return <DetailForm title="世界设定详情" onSave={async () => { await api.worldItems.update(item.id, draft); await onRefresh(); onSetStatus("世界设定已保存"); }}>
    <label>名称<input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></label>
    <label>分类<input value={draft.category} onChange={(event) => setDraft({ ...draft, category: event.target.value })} /></label>
    <label>内容<textarea value={draft.content} onChange={(event) => setDraft({ ...draft, content: event.target.value })} /></label>
  </DetailForm>;
}

function KnowledgeForm({ api, item, onRefresh, onSetStatus }: { api: ZnovelApi; item: KnowledgeDocument; onRefresh: () => Promise<void>; onSetStatus: (status: string) => void }): React.ReactElement {
  const [draft, setDraft] = useState(item);
  useEffect(() => setDraft(item), [item.id]);
  return <DetailForm title="知识文档详情" onSave={async () => { await api.knowledgeDocuments.update(item.id, draft); await onRefresh(); onSetStatus("知识文档已保存"); }}>
    <label>标题<input value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} /></label>
    <label>来源<input value={draft.source} onChange={(event) => setDraft({ ...draft, source: event.target.value })} /></label>
    <label>内容<textarea value={draft.content} onChange={(event) => setDraft({ ...draft, content: event.target.value })} /></label>
  </DetailForm>;
}

function KnowledgeWorkbench({ api, item, onRefresh, onSetStatus }: { api: ZnovelApi; item: KnowledgeDocument; onRefresh: () => Promise<void>; onSetStatus: (status: string) => void }): React.ReactElement {
  const [draft, setDraft] = useState(item);
  const [chunks, setChunks] = useState<KnowledgeChunk[]>([]);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<KnowledgeSearchResult[]>([]);

  useEffect(() => {
    setDraft(item);
    setResults([]);
    void api.knowledge.listChunks(item.id).then(setChunks);
  }, [item.id]);

  return <DetailForm title="知识文档详情" onSave={async () => { await api.knowledgeDocuments.update(item.id, draft); await onRefresh(); setChunks(await api.knowledge.listChunks(item.id)); onSetStatus("知识文档已保存"); }}>
    <div className="tool-row">
      <button type="button" onClick={async () => { const imported = await api.knowledge.importFile(item.projectId); await onRefresh(); if (imported) onSetStatus(`已导入：${imported.title}`); }}>导入 .txt/.md</button>
      <button className="ghost-button" type="button" onClick={async () => { await api.knowledge.delete(item.id); await onRefresh(); onSetStatus("知识文档已删除"); }}>删除文档</button>
    </div>
    <label>标题<input value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} /></label>
    <label>来源<input value={draft.source} onChange={(event) => setDraft({ ...draft, source: event.target.value })} /></label>
    <label>内容<textarea value={draft.content} onChange={(event) => setDraft({ ...draft, content: event.target.value })} /></label>
    <div className="knowledge-tools">
      <label>搜索知识库<input value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      <button type="button" onClick={async () => setResults(await api.knowledge.search(item.projectId, query, 5))}>搜索</button>
      <small>分段状态：{draft.segmentStatus}，共 {chunks.length} 段</small>
    </div>
    <div className="knowledge-result-list">
      {results.map((result) => (
        <article className="knowledge-reference" key={result.chunk.id}>
          <strong>{result.documentTitle}</strong>
          <small>{result.documentSource || "手动资料"}</small>
          <p>{result.snippet}</p>
        </article>
      ))}
      {chunks.slice(0, 4).map((chunk) => (
        <article className="knowledge-reference" key={chunk.id}>
          <strong>分段 {chunk.position}</strong>
          <small>约 {chunk.tokenEstimate} tokens</small>
          <p>{chunk.content.slice(0, 180)}</p>
        </article>
      ))}
    </div>
  </DetailForm>;
}

function OutlineForm({ api, chapters, item, onRefresh, onSetStatus }: { api: ZnovelApi; chapters: Chapter[]; item: OutlineItem; onRefresh: () => Promise<void>; onSetStatus: (status: string) => void }): React.ReactElement {
  const [draft, setDraft] = useState(item);
  useEffect(() => setDraft(item), [item.id]);
  return <DetailForm title="大纲详情" onSave={async () => { await api.outlines.update(item.id, draft); await onRefresh(); onSetStatus("大纲已保存"); }}>
    <label>标题<input value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} /></label>
    <label>关联章节<select value={draft.chapterId ?? ""} onChange={(event) => setDraft({ ...draft, chapterId: event.target.value || null })}><option value="">全局大纲</option>{chapters.map((chapter) => <option key={chapter.id} value={chapter.id}>{chapter.title}</option>)}</select></label>
    <label>内容<textarea value={draft.content} onChange={(event) => setDraft({ ...draft, content: event.target.value })} /></label>
  </DetailForm>;
}

function ForeshadowForm({ api, chapters, item, onRefresh, onSetStatus }: { api: ZnovelApi; chapters: Chapter[]; item: Foreshadow; onRefresh: () => Promise<void>; onSetStatus: (status: string) => void }): React.ReactElement {
  const [draft, setDraft] = useState(item);
  useEffect(() => setDraft(item), [item.id]);
  return <DetailForm title="伏笔详情" onSave={async () => { await api.foreshadows.update(item.id, draft); await onRefresh(); onSetStatus("伏笔已保存"); }}>
    <label>标题<input value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} /></label>
    <label>状态<select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value as Foreshadow["status"] })}><option value="open">待回收</option><option value="resolved">已回收</option></select></label>
    <label>关联章节<select value={draft.chapterId ?? ""} onChange={(event) => setDraft({ ...draft, chapterId: event.target.value || null })}><option value="">未关联</option>{chapters.map((chapter) => <option key={chapter.id} value={chapter.id}>{chapter.title}</option>)}</select></label>
    <label>说明<textarea value={draft.note} onChange={(event) => setDraft({ ...draft, note: event.target.value })} /></label>
  </DetailForm>;
}

function DetailForm({ children, title, onSave }: { children: React.ReactNode; title: string; onSave: () => Promise<void> }): React.ReactElement {
  return <form className="panel detail-form" onSubmit={(event) => { event.preventDefault(); void onSave(); }}><div className="section-title"><h2>{title}</h2><button type="submit">保存</button></div>{children}</form>;
}

function Inspector({
  conversationMessages,
  conversationToolRuns,
  memories,
  pendingAction,
  project,
  storyBible,
  useMock,
  onCancelConversationAction,
  onConfirmConversationAction,
  onPreviewConversationAction,
  onSaveProject,
  onSaveStoryBible
}: {
  conversationMessages: ConversationMessage[];
  conversationToolRuns: ConversationToolRun[];
  memories: MemoryEntry[];
  pendingAction: ConversationDraftAction | null;
  project: Project;
  storyBible: StoryBible | null;
  useMock: boolean;
  onCancelConversationAction: () => void;
  onConfirmConversationAction: () => Promise<void>;
  onPreviewConversationAction: (message: string) => Promise<void>;
  onSaveProject: (input: Partial<Pick<Project, "title" | "premise" | "genre" | "targetChapters" | "targetWordsPerChapter" | "status">>) => Promise<void>;
  onSaveStoryBible: (input: Partial<Pick<StoryBible, "coreSeed" | "worldview" | "characterMotivations" | "trilogyStructure">>) => Promise<void>;
}): React.ReactElement {
  const [projectDraft, setProjectDraft] = useState(project);
  const [bibleDraft, setBibleDraft] = useState<StoryBible | null>(storyBible);
  const [conversationDraft, setConversationDraft] = useState("");
  useEffect(() => setProjectDraft(project), [project.id, project.updatedAt]);
  useEffect(() => setBibleDraft(storyBible), [storyBible?.id, storyBible?.updatedAt]);

  return (
    <aside className="inspector">
      <section className="panel">
        <div className="section-title"><h2>项目档案</h2><button onClick={() => void onSaveProject(projectDraft)}>保存</button></div>
        <label>作品名<input value={projectDraft.title} onChange={(event) => setProjectDraft({ ...projectDraft, title: event.target.value })} /></label>
        <label>核心设定<textarea value={projectDraft.premise} onChange={(event) => setProjectDraft({ ...projectDraft, premise: event.target.value })} /></label>
        <div className="field-grid two">
          <label>类型<input value={projectDraft.genre} onChange={(event) => setProjectDraft({ ...projectDraft, genre: event.target.value })} /></label>
          <label>状态<select value={projectDraft.status} onChange={(event) => setProjectDraft({ ...projectDraft, status: event.target.value as Project["status"] })}><option value="planning">规划中</option><option value="drafting">写作中</option><option value="reviewing">审稿中</option><option value="completed">已完成</option><option value="archived">已归档</option></select></label>
          <label>目标章节<input type="number" value={projectDraft.targetChapters} onChange={(event) => setProjectDraft({ ...projectDraft, targetChapters: Number(event.target.value) || 1 })} /></label>
          <label>单章字数<input type="number" value={projectDraft.targetWordsPerChapter} onChange={(event) => setProjectDraft({ ...projectDraft, targetWordsPerChapter: Number(event.target.value) || 100 })} /></label>
        </div>
      </section>

      <section className="panel">
        <div className="section-title"><h2>故事设定集</h2><button disabled={!bibleDraft} onClick={() => bibleDraft && void onSaveStoryBible(bibleDraft)}>保存</button></div>
        {bibleDraft ? (
          <>
            <label>核心种子<textarea value={bibleDraft.coreSeed} onChange={(event) => setBibleDraft({ ...bibleDraft, coreSeed: event.target.value })} /></label>
            <label>世界观<textarea value={bibleDraft.worldview} onChange={(event) => setBibleDraft({ ...bibleDraft, worldview: event.target.value })} /></label>
            <label>角色动机<textarea value={bibleDraft.characterMotivations} onChange={(event) => setBibleDraft({ ...bibleDraft, characterMotivations: event.target.value })} /></label>
            <label>三幕/卷级结构<textarea value={bibleDraft.trilogyStructure} onChange={(event) => setBibleDraft({ ...bibleDraft, trilogyStructure: event.target.value })} /></label>
          </>
        ) : null}
      </section>

      <section className="panel compact-feed">
        <h2>最近记忆</h2>
        {memories.slice(0, 6).map((memory) => <article key={memory.id}><strong>{memory.subject}</strong><small>{memory.category}</small><p>{memory.content}</p></article>)}
      </section>

      <section className="panel compact-feed">
        <h2>对话记录</h2>
        {conversationMessages.slice(0, 4).map((message) => <article key={message.id}><strong>{message.role}</strong><p>{message.content}</p></article>)}
      </section>
      <section className="panel conversation-manager">
        <div className="section-title"><h2>对话管理器</h2><small>{useMock ? "Mock" : "Live"}</small></div>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const message = conversationDraft.trim();
            if (!message) return;
            setConversationDraft("");
            void onPreviewConversationAction(message);
          }}
        >
          <textarea
            value={conversationDraft}
            placeholder="例如：帮我补三个反派角色，或检查第 3 章和世界观有没有冲突"
            onChange={(event) => setConversationDraft(event.target.value)}
          />
          <button type="submit">解析动作</button>
        </form>
        {pendingAction ? (
          <article className={`pending-action risk-${pendingAction.riskLevel}`}>
            <strong>将执行：{pendingAction.summary}</strong>
            <small>{pendingAction.toolName} / {pendingAction.riskLevel} / {pendingAction.target}</small>
            <div className="tool-row">
              <button onClick={() => void onConfirmConversationAction()}>确认执行</button>
              <button onClick={onCancelConversationAction}>取消</button>
            </div>
          </article>
        ) : null}
        <div className="compact-feed">
          {conversationToolRuns.slice(0, 5).map((run) => (
            <article key={run.id}>
              <strong>{run.toolName}</strong>
              <small>{run.status} / {run.riskLevel}</small>
              <p>{run.error || run.outputSummary || run.inputSummary}</p>
            </article>
          ))}
        </div>
      </section>
    </aside>
  );
}

function ModelSettingsPage({ api, config, onBack, onSave }: { api: ZnovelApi; config: OpenAICompatibleConfig; onBack: () => void; onSave: (config: OpenAICompatibleConfig) => void; }): React.ReactElement {
  const initialProvider = MODEL_PROVIDERS.find((provider) => config.baseURL.replace(/\/+$/, "") === provider.baseURL.replace(/\/+$/, "")) ?? MODEL_PROVIDERS[0]!;
  const [providerId, setProviderId] = useState(initialProvider.id);
  const [draft, setDraft] = useState<OpenAICompatibleConfig>({ ...config, temperature: config.temperature ?? 0.7 });
  const [models, setModels] = useState<string[]>(initialProvider.models);
  const [activeGroup, setActiveGroup] = useState<ModelProviderPreset["group"] | "all">("all");
  const [query, setQuery] = useState("");
  const [modelQuery, setModelQuery] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [loadingModels, setLoadingModels] = useState(false);
  const [message, setMessage] = useState("");

  const visibleProviders = MODEL_PROVIDERS.filter((provider) => {
    const q = query.trim().toLowerCase();
    if (activeGroup !== "all" && provider.group !== activeGroup) return false;
    return !q || provider.name.toLowerCase().includes(q) || provider.id.includes(q);
  });
  const filteredModels = models.filter((model) => model.toLowerCase().includes(modelQuery.trim().toLowerCase()));

  function selectProvider(nextProviderId: string): void {
    const provider = MODEL_PROVIDERS.find((item) => item.id === nextProviderId) ?? MODEL_PROVIDERS[0]!;
    setProviderId(provider.id);
    setDraft((current) => ({ ...current, baseURL: provider.baseURL || current.baseURL, model: provider.models[0] ?? current.model }));
    setModels(provider.models);
  }

  async function queryModels(): Promise<void> {
    setLoadingModels(true);
    setMessage("");
    try {
      const nextModels = await api.settings.listModels(draft);
      setModels(nextModels);
      if (nextModels[0] && !nextModels.includes(draft.model)) setDraft((current) => ({ ...current, model: nextModels[0]! }));
      setMessage(`查询到 ${nextModels.length} 个模型`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setLoadingModels(false);
    }
  }

  async function save(): Promise<void> {
    const saved = await api.settings.saveModelConfig(draft);
    onSave(saved);
    setMessage("已保存");
  }

  return (
    <main className="settings-page">
      <header className="settings-header"><button onClick={onBack}>返回</button><div><h1>服务商管理</h1><p>选择 OpenAI-compatible 服务，保存默认生成模型。</p></div></header>
      <section className="service-manager">
        <aside className="service-sidebar">
          <input placeholder="搜索服务商" value={query} onChange={(event) => setQuery(event.target.value)} />
          <div className="tab-row">{MODEL_GROUPS.map((group) => <button className={activeGroup === group.id ? "chip active" : "chip"} key={group.id} onClick={() => setActiveGroup(group.id)}>{group.label}</button>)}</div>
          <div className="service-card-grid">{visibleProviders.map((provider) => <button className={provider.id === providerId ? "service-card active" : "service-card"} key={provider.id} onClick={() => selectProvider(provider.id)}><strong>{provider.name}</strong><small>{provider.baseURL || "手动填写 Base URL"}</small></button>)}</div>
        </aside>
        <section className="settings-panel">
          <div className="section-title"><h2>{MODEL_PROVIDERS.find((item) => item.id === providerId)?.name}</h2><button disabled={loadingModels} onClick={() => void queryModels()}>{loadingModels ? "查询中" : "查询模型"}</button></div>
          <div className="field-grid two">
            <label>Base URL<input value={draft.baseURL} onChange={(event) => setDraft({ ...draft, baseURL: event.target.value })} /></label>
            <label>默认模型<input value={draft.model} onChange={(event) => setDraft({ ...draft, model: event.target.value })} /></label>
            <label>Temperature<input max={2} min={0} step={0.1} type="number" value={draft.temperature ?? 0.7} onChange={(event) => setDraft({ ...draft, temperature: Number(event.target.value) })} /></label>
            <label>API Key<div className="secret-input"><input type={showKey ? "text" : "password"} value={draft.apiKey ?? ""} onChange={(event) => setDraft({ ...draft, apiKey: event.target.value })} /><button type="button" onClick={() => setShowKey((value) => !value)}>{showKey ? "隐藏" : "显示"}</button></div></label>
          </div>
          <div className="model-picker"><div className="section-title"><h2>可用模型</h2><input placeholder="搜索模型" value={modelQuery} onChange={(event) => setModelQuery(event.target.value)} /></div><div className="model-list">{filteredModels.map((model) => <button className={model === draft.model ? "model-row active" : "model-row"} key={model} onClick={() => setDraft({ ...draft, model })}><span>{model}</span><small>{model === draft.model ? "已选择" : ""}</small></button>)}</div></div>
          <footer className="settings-actions"><button onClick={() => void save()}>保存模型配置</button>{message ? <span>{message}</span> : null}</footer>
        </section>
      </section>
    </main>
  );
}

function Metric({ detail, label, value }: { detail: string; label: string; value: string }): React.ReactElement {
  return <article className="metric"><small>{label}</small><strong>{value}</strong><span>{detail}</span></article>;
}

function AgentSteps({ steps }: { steps: AgentStepResult[] }): React.ReactElement {
  if (steps.length === 0) return <section className="panel"><h2>Agent 输出</h2><p className="muted">运行后会显示 Planner、Writer、Reviewer、Archivist 的结果。</p></section>;
  return <section className="panel agent-steps"><h2>Agent 输出</h2>{steps.map((step) => <details key={`${step.step}-${step.startedAt}`} open><summary>{step.title}</summary><pre>{step.output}</pre></details>)}</section>;
}

function ReviewReportView({
  report,
  onConfirmForeshadowSuggestion
}: {
  report: ReviewReport;
  onConfirmForeshadowSuggestion: (suggestion: { foreshadowId: string | null; title: string; action: "resolve" | "reinforce"; reason: string }) => Promise<void>;
}): React.ReactElement {
  return (
    <div className="review-report">
      <p>{report.summary}</p>
      {Object.entries(reviewDimensionLabels).map(([dimension, label]) => {
        const issues = report.issues.filter((issue) => issue.dimension === dimension);
        return (
          <details key={dimension} open={issues.length > 0}>
            <summary>{label} · {issues.length}</summary>
            {issues.length === 0 ? <small>未发现明显问题</small> : null}
            {issues.map((issue, index) => (
              <article className={`review-issue severity-${issue.severity}`} key={`${dimension}-${index}`}>
                <strong>{issue.title || label}</strong>
                <small>{issue.severity}</small>
                <p>{issue.detail}</p>
                {issue.suggestion ? <p>{issue.suggestion}</p> : null}
              </article>
            ))}
          </details>
        );
      })}
      {report.foreshadowSuggestions.length > 0 ? (
        <div className="foreshadow-suggestions">
          <strong>伏笔建议</strong>
          {report.foreshadowSuggestions.map((suggestion, index) => (
            <article key={`${suggestion.foreshadowId ?? suggestion.title}-${index}`}>
              <small>{suggestion.action === "resolve" ? "建议回收" : "建议强化"}</small>
              <p>{suggestion.title}：{suggestion.reason}</p>
              <button className="ghost-button" onClick={() => void onConfirmForeshadowSuggestion(suggestion)}>确认建议</button>
            </article>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function chapterTitle(chapters: Chapter[], chapterId: string | null): string {
  return chapterId ? chapters.find((chapter) => chapter.id === chapterId)?.title ?? "未知章节" : "全局";
}

function formatStepRun(run: GenerationStepRun | undefined): string {
  if (!run) return "未运行";
  if (run.status === "running") return "运行中";
  if (run.status === "failed") return run.error ? `失败：${run.error}` : "失败";
  return run.outputSummary || "已完成";
}

function statusLabel(status: Project["status"]): string {
  return { planning: "规划中", drafting: "写作中", reviewing: "审稿中", completed: "已完成", archived: "已归档" }[status];
}

function generationLabel(status: Chapter["generationStatus"]): string {
  return { idle: "未生成", generating: "生成中", draft_ready: "草稿就绪", accepted: "已定稿", failed: "失败" }[status];
}

try {
  const root = document.getElementById("root");
  if (!root) throw new Error("Missing #root element.");
  window.znovel ??= createBrowserPreviewApi();
  createRoot(root).render(<App />);
} catch (error) {
  showBootError(error);
}
