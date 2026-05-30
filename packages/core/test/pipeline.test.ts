import { describe, expect, it } from "vitest";
import {
  finalizeChapterMemory,
  generateArchitecture,
  generateChapterDraft,
  generateDirectory,
  MockLLMClient,
  runChapterPipeline
} from "../src/index.js";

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

describe("phase two generation steps", () => {
  it("runs architecture, directory, draft, and finalize steps with a mock model", async () => {
    const now = new Date().toISOString();
    const project = {
      id: "p-step",
      title: "Step Story",
      premise: "A local-first story.",
      language: "zh" as const,
      genre: "sci-fi",
      targetChapters: 20,
      targetWordsPerChapter: 3000,
      status: "planning" as const,
      createdAt: now,
      updatedAt: now
    };
    const client = new MockLLMClient();

    const architecture = await generateArchitecture({ project }, client);
    const storyBible = {
      id: "b1",
      projectId: project.id,
      ...architecture.storyBible,
      createdAt: now,
      updatedAt: now
    };
    const directory = await generateDirectory({ project, storyBible }, client);
    const chapter = {
      id: "c1",
      projectId: project.id,
      volumeId: null,
      title: directory.chapters[0]?.title ?? "Chapter 1",
      position: 1,
      status: "draft" as const,
      markdown: "",
      draftMarkdown: "",
      acceptedMarkdown: "",
      reviewNotes: "",
      generationStatus: "idle" as const,
      summary: "",
      createdAt: now,
      updatedAt: now
    };
    const draft = await generateChapterDraft(
      {
        project,
        storyBible,
        chapter,
        recentChapters: [],
        characters: [],
        worldItems: [],
        outlines: [],
        foreshadows: [],
        memories: [],
        knowledgeChunks: [
          {
            chunk: {
              id: "k1",
              projectId: project.id,
              documentId: "d1",
              position: 1,
              content: "The archive city has seven gates.",
              tokenEstimate: 12,
              createdAt: now
            },
            documentTitle: "World Notes",
            documentSource: "manual.md",
            rank: 0,
            snippet: "The archive city has seven gates."
          }
        ]
      },
      client
    );
    const finalized = await finalizeChapterMemory(
      {
        project,
        storyBible,
        chapter: { ...chapter, draftMarkdown: draft.draftMarkdown },
        recentChapters: [],
        characters: [],
        worldItems: [],
        outlines: [],
        foreshadows: [],
        memories: []
      },
      client
    );

    expect(architecture.storyBible.coreSeed).toBeTruthy();
    expect(directory.chapters.length).toBeGreaterThan(0);
    expect(draft.draftMarkdown).toContain("#");
    expect(draft.knowledgeReferences?.[0]?.documentTitle).toBe("World Notes");
    expect(chapter.acceptedMarkdown).toBe("");
    expect(finalized.acceptedMarkdown).toContain("#");
    expect(finalized.memorySuggestions.length).toBeGreaterThan(0);
    expect(finalized.memoriesToCreate).toHaveLength(0);
    expect(finalized.reviewReport.issues.map((issue) => issue.title)).toEqual(
      expect.arrayContaining(["角色已知信息冲突", "伏笔未回收", "设定规则冲突"])
    );
  });
});
