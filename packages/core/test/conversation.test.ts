import { describe, expect, it } from "vitest";
import {
  executeConversationTool,
  MockLLMClient,
  parseConversationIntent,
  type ConversationContext
} from "../src/index.js";

const project = {
  id: "project-1",
  title: "测试项目",
  premise: "本地创作",
  language: "zh" as const,
  genre: "fantasy",
  targetChapters: 20,
  targetWordsPerChapter: 3000,
  status: "planning" as const,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z"
};

const chapter = {
  id: "chapter-1",
  projectId: project.id,
  volumeId: null,
  title: "第1章 开端",
  position: 1,
  status: "draft" as const,
  markdown: "",
  draftMarkdown: "",
  acceptedMarkdown: "",
  reviewNotes: "",
  generationStatus: "idle" as const,
  summary: "",
  createdAt: project.createdAt,
  updatedAt: project.updatedAt
};

function context(): ConversationContext {
  return {
    project,
    selectedChapter: chapter,
    chapters: [chapter],
    storyBible: null,
    characters: [],
    worldItems: [{ id: "world-1", projectId: project.id, name: "星门规则", category: "rule", content: "", createdAt: project.createdAt, updatedAt: project.updatedAt }],
    outlines: [],
    foreshadows: [],
    memories: [],
    knowledgeDocuments: [],
    recentMessages: []
  };
}

async function parse(message: string) {
  return parseConversationIntent({
    projectId: project.id,
    userMessageId: "message-1",
    message,
    context: context(),
    client: new MockLLMClient()
  });
}

describe("conversation manager", () => {
  it("parses the eight common tool intents with rules", async () => {
    await expect(parse("帮我补三个反派角色")).resolves.toMatchObject({ toolName: "createCharacter" });
    await expect(parse("把星门规则设定补充得更严格")).resolves.toMatchObject({ toolName: "updateWorldItem", riskLevel: "high" });
    await expect(parse("给第 1 章新增大纲")).resolves.toMatchObject({ toolName: "createOutline" });
    await expect(parse("重新生成故事设定")).resolves.toMatchObject({ toolName: "runArchitectureGeneration" });
    await expect(parse("根据当前设定生成第 1 章")).resolves.toMatchObject({ toolName: "runChapterGeneration" });
    await expect(parse("检查第 1 章和世界观有没有冲突")).resolves.toMatchObject({ toolName: "reviewChapter" });
    await expect(parse("查询知识库里的星门资料")).resolves.toMatchObject({ toolName: "queryKnowledge" });
    await expect(parse("总结项目状态")).resolves.toMatchObject({ toolName: "summarizeProjectState" });
  });

  it("uses the LLM fallback when rules do not match", async () => {
    const action = await parse("现在怎么样");
    expect(action.toolName).toBe("summarizeProjectState");
    expect(action.requiresConfirmation).toBe(true);
  });

  it("rejects unsupported tool names during execution", async () => {
    await expect(
      executeConversationTool(
        {
          id: "action-1",
          projectId: project.id,
          userMessageId: "message-1",
          toolName: "deleteProject" as never,
          riskLevel: "high",
          summary: "bad",
          target: "project",
          input: {},
          requiresConfirmation: true,
          createdAt: project.createdAt
        },
        {} as never
      )
    ).rejects.toThrow("Unsupported conversation tool");
  });
});
