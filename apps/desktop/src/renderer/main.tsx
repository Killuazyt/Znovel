import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import type { AgentStepResult, Chapter, ChapterPipelineResult, MemoryEntry, OpenAICompatibleConfig, Project } from "@znovel/shared";
import "./styles.css";

function showBootError(error: unknown): void {
  const message = error instanceof Error ? `${error.message}\n${error.stack ?? ""}` : String(error);
  const root = document.getElementById("root");
  if (root) {
    root.innerHTML = `<div style="padding:24px;font-family:system-ui,sans-serif;color:#1d232a;white-space:pre-wrap;"><h1 style="font-size:20px;margin:0 0 12px;">Znovel 启动失败</h1><p>${escapeHtml(message)}</p></div>`;
  }
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    };
    return entities[char] ?? char;
  });
}

window.addEventListener("error", (event) => {
  showBootError(event.error ?? event.message);
});

window.addEventListener("unhandledrejection", (event) => {
  showBootError(event.reason);
});

function App(): React.ReactElement {
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [selectedChapterId, setSelectedChapterId] = useState<string>("");
  const [memories, setMemories] = useState<MemoryEntry[]>([]);
  const [modelConfig, setModelConfig] = useState<OpenAICompatibleConfig>({ baseURL: "https://api.openai.com/v1", model: "", apiKey: "" });
  const [useMock, setUseMock] = useState(true);
  const [running, setRunning] = useState(false);
  const [agentResult, setAgentResult] = useState<ChapterPipelineResult | null>(null);
  const [status, setStatus] = useState("");

  const selectedProject = useMemo(() => projects.find((project) => project.id === selectedProjectId) ?? null, [projects, selectedProjectId]);
  const selectedChapter = useMemo(() => chapters.find((chapter) => chapter.id === selectedChapterId) ?? null, [chapters, selectedChapterId]);

  async function refreshProjects(): Promise<void> {
    const nextProjects = await window.znovel.projects.list();
    setProjects(nextProjects);
    if (!selectedProjectId && nextProjects[0]) {
      setSelectedProjectId(nextProjects[0].id);
    }
  }

  async function refreshProjectData(projectId: string): Promise<void> {
    const [nextChapters, nextMemories] = await Promise.all([window.znovel.chapters.list(projectId), window.znovel.memories.list(projectId)]);
    setChapters(nextChapters);
    setMemories(nextMemories);
    if (!selectedChapterId && nextChapters[0]) {
      setSelectedChapterId(nextChapters[0].id);
    }
  }

  useEffect(() => {
    void refreshProjects();
    void window.znovel.settings.getModelConfig().then(setModelConfig);
  }, []);

  useEffect(() => {
    if (selectedProjectId) {
      void refreshProjectData(selectedProjectId);
    }
  }, [selectedProjectId]);

  async function createProject(): Promise<void> {
    const title = prompt("作品名", "未命名长篇");
    if (!title) {
      return;
    }
    const project = await window.znovel.projects.create({ title, premise: "在这里写下作品核心设定。" });
    await refreshProjects();
    setSelectedProjectId(project.id);
    setSelectedChapterId("");
  }

  async function createChapter(): Promise<void> {
    if (!selectedProject) {
      return;
    }
    const chapter = await window.znovel.chapters.create({ projectId: selectedProject.id });
    await refreshProjectData(selectedProject.id);
    setSelectedChapterId(chapter.id);
  }

  async function saveChapter(patch: Partial<Pick<Chapter, "title" | "markdown">>): Promise<void> {
    if (!selectedChapter || !selectedProject) {
      return;
    }
    await window.znovel.chapters.update(selectedChapter.id, patch);
    await refreshProjectData(selectedProject.id);
    setStatus("已保存");
  }

  async function saveProjectPremise(premise: string): Promise<void> {
    if (!selectedProject) {
      return;
    }
    const updated = await window.znovel.projects.update(selectedProject.id, { premise });
    setProjects((current) => current.map((project) => (project.id === updated.id ? updated : project)));
    setStatus("设定已保存");
  }

  async function saveModelConfig(): Promise<void> {
    const saved = await window.znovel.settings.saveModelConfig(modelConfig);
    setModelConfig(saved);
    setUseMock(!saved.apiKey || !saved.model);
    setStatus("模型配置已保存");
  }

  async function runAgent(): Promise<void> {
    if (!selectedProject || !selectedChapter) {
      return;
    }
    setRunning(true);
    setAgentResult(null);
    setStatus("AI 代理运行中");
    try {
      const result = await window.znovel.agent.runChapterPipeline({
        projectId: selectedProject.id,
        chapterId: selectedChapter.id,
        useMock
      });
      setAgentResult(result);
      await refreshProjectData(selectedProject.id);
      setStatus("代理闭环完成");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error));
    } finally {
      setRunning(false);
    }
  }

  async function exportMarkdown(): Promise<void> {
    if (!selectedChapter) {
      return;
    }
    const filePath = await window.znovel.chapters.exportMarkdown(selectedChapter.id);
    if (filePath) {
      setStatus(`已导出：${filePath}`);
    }
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span>Znovel</span>
          <button onClick={createProject}>新建</button>
        </div>
        <section>
          <h2>作品</h2>
          <div className="stack">
            {projects.map((project) => (
              <button
                className={project.id === selectedProjectId ? "list-item active" : "list-item"}
                key={project.id}
                onClick={() => {
                  setSelectedProjectId(project.id);
                  setSelectedChapterId("");
                }}
              >
                {project.title}
              </button>
            ))}
          </div>
        </section>
        <section>
          <div className="section-title">
            <h2>章节</h2>
            <button disabled={!selectedProject} onClick={createChapter}>
              添加
            </button>
          </div>
          <div className="stack">
            {chapters.map((chapter) => (
              <button
                className={chapter.id === selectedChapterId ? "list-item active" : "list-item"}
                key={chapter.id}
                onClick={() => setSelectedChapterId(chapter.id)}
              >
                <span>{chapter.title}</span>
                <small>{chapter.status}</small>
              </button>
            ))}
          </div>
        </section>
      </aside>

      <section className="editor-pane">
        {selectedProject ? (
          <>
            <div className="project-strip">
              <div>
                <label>作品核心设定</label>
                <textarea
                  value={selectedProject.premise}
                  onBlur={(event) => void saveProjectPremise(event.currentTarget.value)}
                  onChange={(event) =>
                    setProjects((current) =>
                      current.map((project) => (project.id === selectedProject.id ? { ...project, premise: event.target.value } : project))
                    )
                  }
                />
              </div>
            </div>

            {selectedChapter ? (
              <div className="chapter-editor">
                <div className="editor-toolbar">
                  <input
                    value={selectedChapter.title}
                    onBlur={(event) => void saveChapter({ title: event.currentTarget.value })}
                    onChange={(event) =>
                      setChapters((current) =>
                        current.map((chapter) => (chapter.id === selectedChapter.id ? { ...chapter, title: event.target.value } : chapter))
                      )
                    }
                  />
                  <button onClick={() => void saveChapter({ markdown: selectedChapter.markdown })}>保存</button>
                  <button onClick={() => void exportMarkdown()}>导出</button>
                </div>
                <textarea
                  className="markdown-editor"
                  spellCheck={false}
                  value={selectedChapter.markdown}
                  onChange={(event) =>
                    setChapters((current) =>
                      current.map((chapter) =>
                        chapter.id === selectedChapter.id ? { ...chapter, markdown: event.target.value } : chapter
                      )
                    )
                  }
                />
              </div>
            ) : (
              <div className="empty-state">创建一个章节后开始写作。</div>
            )}
          </>
        ) : (
          <div className="empty-state">创建第一个作品。</div>
        )}
      </section>

      <aside className="agent-pane">
        <section className="panel">
          <h2>模型</h2>
          <label>Base URL</label>
          <input value={modelConfig.baseURL} onChange={(event) => setModelConfig({ ...modelConfig, baseURL: event.target.value })} />
          <label>Model</label>
          <input value={modelConfig.model} onChange={(event) => setModelConfig({ ...modelConfig, model: event.target.value })} />
          <label>API Key</label>
          <input
            type="password"
            placeholder={modelConfig.apiKey ? "已保存" : "sk-..."}
            onChange={(event) => setModelConfig({ ...modelConfig, apiKey: event.target.value })}
          />
          <label className="check-row">
            <input type="checkbox" checked={useMock} onChange={(event) => setUseMock(event.target.checked)} />
            使用模拟代理
          </label>
          <button onClick={() => void saveModelConfig()}>保存配置</button>
        </section>

        <section className="panel">
          <div className="section-title">
            <h2>AI 代理</h2>
            <button disabled={!selectedChapter || running} onClick={() => void runAgent()}>
              {running ? "运行中" : "写一章"}
            </button>
          </div>
          <AgentSteps steps={agentResult?.steps ?? []} />
          <p className="status">{status}</p>
        </section>

        <section className="panel">
          <h2>记忆</h2>
          <div className="memory-list">
            {memories.map((memory) => (
              <article key={memory.id}>
                <strong>{memory.subject}</strong>
                <small>{memory.category}</small>
                <p>{memory.content}</p>
              </article>
            ))}
          </div>
        </section>
      </aside>
    </main>
  );
}

function AgentSteps({ steps }: { steps: AgentStepResult[] }): React.ReactElement {
  if (steps.length === 0) {
    return <p className="muted">运行后会显示 Planner、Writer、Reviewer、Archivist 的输出。</p>;
  }

  return (
    <div className="agent-steps">
      {steps.map((step) => (
        <details key={`${step.step}-${step.startedAt}`} open>
          <summary>{step.title}</summary>
          <pre>{step.output}</pre>
        </details>
      ))}
    </div>
  );
}

try {
  const root = document.getElementById("root");
  if (!root) {
    throw new Error("Missing #root element.");
  }
  if (!window.znovel) {
    throw new Error("Electron preload API window.znovel is unavailable.");
  }
  createRoot(root).render(<App />);
} catch (error) {
  showBootError(error);
}
