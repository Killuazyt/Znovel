import { randomUUID } from "node:crypto";
import type {
  Chapter,
  CharacterProfile,
  ConversationDraftAction,
  ConversationMessage,
  ConversationRiskLevel,
  ConversationToolName,
  Foreshadow,
  KnowledgeDocument,
  MemoryEntry,
  OutlineItem,
  Project,
  StoryBible,
  WorldItem
} from "@znovel/shared";
import type { LLMClient } from "./llm/client.js";

const TOOL_NAMES: ConversationToolName[] = [
  "createCharacter",
  "updateWorldItem",
  "createOutline",
  "runArchitectureGeneration",
  "runChapterGeneration",
  "reviewChapter",
  "queryKnowledge",
  "summarizeProjectState"
];

export interface ConversationContext {
  project: Project;
  selectedChapter?: Chapter | null;
  chapters: Chapter[];
  storyBible: StoryBible | null;
  characters: CharacterProfile[];
  worldItems: WorldItem[];
  outlines: OutlineItem[];
  foreshadows: Foreshadow[];
  memories: MemoryEntry[];
  knowledgeDocuments: KnowledgeDocument[];
  recentMessages: ConversationMessage[];
}

export interface ConversationToolServices {
  createCharacter(input: Record<string, unknown>): Promise<string>;
  updateWorldItem(input: Record<string, unknown>): Promise<string>;
  createOutline(input: Record<string, unknown>): Promise<string>;
  runArchitectureGeneration(input: Record<string, unknown>): Promise<string>;
  runChapterGeneration(input: Record<string, unknown>): Promise<string>;
  reviewChapter(input: Record<string, unknown>): Promise<string>;
  queryKnowledge(input: Record<string, unknown>): Promise<string>;
  summarizeProjectState(input: Record<string, unknown>): Promise<string>;
}

interface ParsedAction {
  toolName: ConversationToolName;
  riskLevel?: ConversationRiskLevel;
  summary?: string;
  target?: string;
  input?: Record<string, unknown>;
}

function includesAny(text: string, values: string[]): boolean {
  return values.some((value) => text.includes(value));
}

function chapterFromText(text: string, chapters: Chapter[], selectedChapter?: Chapter | null): Chapter | null {
  const numberMatch = text.match(/第\s*(\d+)\s*章/);
  if (numberMatch) {
    const position = Number(numberMatch[1]);
    return chapters.find((chapter) => chapter.position === position || chapter.title.includes(`第${position}`)) ?? null;
  }
  return chapters.find((chapter) => text.includes(chapter.title)) ?? selectedChapter ?? chapters[0] ?? null;
}

function pickWorldItem(text: string, worldItems: WorldItem[]): WorldItem | null {
  return worldItems.find((item) => text.includes(item.name)) ?? null;
}

function riskForTool(toolName: ConversationToolName): ConversationRiskLevel {
  return toolName === "runChapterGeneration" || toolName === "runArchitectureGeneration" || toolName === "updateWorldItem"
    ? "high"
    : "low";
}

function buildAction(input: {
  projectId: string;
  userMessageId: string;
  toolName: ConversationToolName;
  message: string;
  riskLevel?: ConversationRiskLevel;
  summary?: string;
  target?: string;
  payload?: Record<string, unknown>;
}): ConversationDraftAction {
  const riskLevel = input.riskLevel ?? riskForTool(input.toolName);
  return {
    id: randomUUID(),
    projectId: input.projectId,
    userMessageId: input.userMessageId,
    toolName: input.toolName,
    riskLevel,
    summary: input.summary ?? `${input.toolName}: ${input.message.slice(0, 80)}`,
    target: input.target ?? "当前项目",
    input: input.payload ?? { instruction: input.message },
    requiresConfirmation: true,
    createdAt: new Date().toISOString()
  };
}

function parseByRules(message: string, context: ConversationContext): ParsedAction | null {
  const text = message.trim();
  const lower = text.toLowerCase();
  const chapter = chapterFromText(text, context.chapters, context.selectedChapter);
  const worldItem = pickWorldItem(text, context.worldItems);

  if (includesAny(text, ["角色", "人物", "反派", "主角", "配角"]) && includesAny(text, ["补", "加", "新增", "创建", "设计"])) {
    return {
      toolName: "createCharacter",
      summary: "创建角色资料",
      target: "角色库",
      input: { instruction: text }
    };
  }

  if (includesAny(text, ["世界", "设定", "规则", "地点"]) && includesAny(text, ["改", "更新", "调整", "补充", "修改"])) {
    return {
      toolName: "updateWorldItem",
      riskLevel: "high",
      summary: worldItem ? `更新世界设定：${worldItem.name}` : "更新世界设定，需要匹配目标",
      target: worldItem?.name ?? "世界设定",
      input: { instruction: text, worldItemId: worldItem?.id ?? null }
    };
  }

  if (includesAny(text, ["大纲", "目录", "情节", "章节卡"]) && includesAny(text, ["补", "加", "新增", "创建", "设计"])) {
    return {
      toolName: "createOutline",
      summary: chapter ? `创建大纲：${chapter.title}` : "创建项目大纲",
      target: chapter?.title ?? "全局大纲",
      input: { instruction: text, chapterId: chapter?.id ?? null }
    };
  }

  if (includesAny(text, ["生成", "写", "起草"]) && includesAny(text, ["章", "章节"])) {
    return {
      toolName: "runChapterGeneration",
      riskLevel: "high",
      summary: chapter ? `生成章节草稿：${chapter.title}` : "生成章节草稿",
      target: chapter?.title ?? "当前章节",
      input: { instruction: text, chapterId: chapter?.id ?? null }
    };
  }

  if (includesAny(text, ["设定", "架构", "故事设定集"]) && includesAny(text, ["生成", "重跑", "规划"])) {
    return {
      toolName: "runArchitectureGeneration",
      riskLevel: "high",
      summary: "运行故事设定生成",
      target: "故事设定集、角色、世界项",
      input: { instruction: text }
    };
  }

  if (includesAny(text, ["检查", "审", "冲突", "矛盾", "review"])) {
    return {
      toolName: "reviewChapter",
      summary: chapter ? `审阅章节：${chapter.title}` : "审阅当前章节",
      target: chapter?.title ?? "当前章节",
      input: { instruction: text, chapterId: chapter?.id ?? null }
    };
  }

  if (includesAny(text, ["知识", "资料", "搜索", "查询", "查找"])) {
    return {
      toolName: "queryKnowledge",
      summary: "查询知识文档",
      target: "知识库",
      input: { query: text }
    };
  }

  if (includesAny(text, ["总结", "概览", "状态", "进度", "项目情况"]) || lower.includes("summary")) {
    return {
      toolName: "summarizeProjectState",
      summary: "汇总项目状态",
      target: "当前项目",
      input: { instruction: text }
    };
  }

  return null;
}

function parseJsonObject(value: string): Record<string, unknown> {
  const fenced = value.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1];
  const raw = fenced ?? value;
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end < start) {
    throw new Error("Conversation parser did not return JSON.");
  }
  return JSON.parse(raw.slice(start, end + 1)) as Record<string, unknown>;
}

function asToolName(value: unknown): ConversationToolName {
  if (typeof value === "string" && TOOL_NAMES.includes(value as ConversationToolName)) {
    return value as ConversationToolName;
  }
  throw new Error("Conversation parser returned an unsupported tool.");
}

export function buildConversationContext(context: ConversationContext): string {
  return [
    `Project: ${context.project.title}`,
    `Premise: ${context.project.premise}`,
    `Current chapter: ${context.selectedChapter?.title ?? "none"}`,
    `Chapters: ${context.chapters.map((chapter) => chapter.title).join(", ") || "none"}`,
    `Characters: ${context.characters.map((item) => item.name).join(", ") || "none"}`,
    `World items: ${context.worldItems.map((item) => item.name).join(", ") || "none"}`,
    `Open foreshadows: ${context.foreshadows.filter((item) => item.status === "open").map((item) => item.title).join(", ") || "none"}`,
    `Knowledge docs: ${context.knowledgeDocuments.map((item) => item.title).join(", ") || "none"}`
  ].join("\n");
}

export async function parseConversationIntent(input: {
  projectId: string;
  userMessageId: string;
  message: string;
  context: ConversationContext;
  client: LLMClient;
}): Promise<ConversationDraftAction> {
  const rule = parseByRules(input.message, input.context);
  if (rule) {
    return buildAction({
      projectId: input.projectId,
      userMessageId: input.userMessageId,
      toolName: rule.toolName,
      message: input.message,
      riskLevel: rule.riskLevel,
      summary: rule.summary,
      target: rule.target,
      payload: rule.input
    });
  }

  const response = await input.client.complete([
    {
      role: "system",
      content:
        "Znovel conversation intent parser. Return compact JSON only with toolName, riskLevel, summary, target, input. Allowed toolName values: " +
        TOOL_NAMES.join(", ")
    },
    { role: "user", content: `${buildConversationContext(input.context)}\n\nUser request:\n${input.message}` }
  ]);
  const parsed = parseJsonObject(response);
  const toolName = asToolName(parsed.toolName);
  return buildAction({
    projectId: input.projectId,
    userMessageId: input.userMessageId,
    toolName,
    message: input.message,
    riskLevel: parsed.riskLevel === "medium" || parsed.riskLevel === "high" || parsed.riskLevel === "low" ? parsed.riskLevel : undefined,
    summary: typeof parsed.summary === "string" ? parsed.summary : undefined,
    target: typeof parsed.target === "string" ? parsed.target : undefined,
    payload: typeof parsed.input === "object" && parsed.input ? (parsed.input as Record<string, unknown>) : { instruction: input.message }
  });
}

export async function executeConversationTool(action: ConversationDraftAction, services: ConversationToolServices): Promise<string> {
  if (!TOOL_NAMES.includes(action.toolName)) {
    throw new Error("Unsupported conversation tool.");
  }
  return services[action.toolName](action.input);
}
