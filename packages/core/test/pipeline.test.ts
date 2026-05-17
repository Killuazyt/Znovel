import { describe, expect, it } from "vitest";
import { MockLLMClient, runChapterPipeline } from "../src/index.js";

describe("runChapterPipeline", () => {
  it("runs the four-agent loop with a mock model", async () => {
    const project = {
      id: "p1",
      title: "星海旧梦",
      premise: "失忆舰长寻找真相。",
      language: "zh" as const,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    const chapter = {
      id: "c1",
      projectId: "p1",
      volumeId: null,
      title: "第一章",
      position: 1,
      status: "draft" as const,
      markdown: "",
      summary: "",
      createdAt: project.createdAt,
      updatedAt: project.updatedAt
    };

    const result = await runChapterPipeline(
      {
        project,
        chapter,
        recentChapters: [],
        characters: [],
        worldItems: [],
        outlines: [],
        foreshadows: [],
        memories: []
      },
      new MockLLMClient()
    );

    expect(result.steps.map((step) => step.step)).toEqual(["planner", "writer", "reviewer", "archivist"]);
    expect(result.finalMarkdown).toContain("# 自动修订章节");
    expect(result.memoriesToCreate.length).toBeGreaterThan(0);
  });
});

