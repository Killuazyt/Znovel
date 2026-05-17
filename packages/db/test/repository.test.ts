import { describe, expect, it } from "vitest";
import { openZnovelDatabase, ZnovelRepository } from "../src/index.js";

describe("ZnovelRepository", () => {
  it("creates the core schema and persists project, chapter, memory, and agent run records", () => {
    const db = openZnovelDatabase();
    const repo = new ZnovelRepository(db);

    const project = repo.createProject({ title: "星海旧梦", premise: "失忆舰长寻找被删除的文明。" });
    const chapter = repo.createChapter({ projectId: project.id, title: "第一章 失重醒来" });

    repo.updateChapter(chapter.id, {
      markdown: "# 第一章 失重醒来\n\n她在警报声里醒来。",
      status: "accepted",
      summary: "主角醒来。"
    });

    const memory = repo.createMemory({
      projectId: project.id,
      chapterId: chapter.id,
      category: "summary",
      subject: chapter.title,
      content: "主角在飞船中醒来。"
    });

    const run = repo.createAgentRun({
      projectId: project.id,
      chapterId: chapter.id,
      status: "succeeded",
      model: "mock",
      promptSummary: "test",
      stepsJson: "[]",
      finalMarkdown: "text"
    });

    expect(repo.listProjects()).toHaveLength(1);
    expect(repo.listChapters(project.id)).toHaveLength(1);
    expect(repo.listMemories(project.id)[0]?.id).toBe(memory.id);
    expect(repo.listAgentRuns(chapter.id)[0]?.id).toBe(run.id);
  });
});

