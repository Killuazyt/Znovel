import type {
  ArchitectureGenerationResult,
  Chapter,
  ChapterDraftGenerationResult,
  CharacterProfile,
  DirectoryGenerationResult,
  FinalizeChapterResult,
  Foreshadow,
  KnowledgeSearchResult,
  MemoryEntry,
  OutlineItem,
  Project,
  ReviewDimension,
  ReviewIssueSeverity,
  ReviewReport,
  StoryBible,
  WorldItem
} from "@znovel/shared";
import type { LLMClient } from "./llm/client.js";

interface StepContext {
  project: Project;
  storyBible?: StoryBible;
  chapters?: Chapter[];
  chapter?: Chapter;
  recentChapters?: Chapter[];
  characters?: CharacterProfile[];
  worldItems?: WorldItem[];
  outlines?: OutlineItem[];
  foreshadows?: Foreshadow[];
  memories?: MemoryEntry[];
  knowledgeChunks?: KnowledgeSearchResult[];
  userNote?: string;
}

function listBlock(title: string, items: string[] = []): string {
  if (items.length === 0) {
    return `${title}: none`;
  }
  return `${title}:\n${items.map((item) => `- ${item}`).join("\n")}`;
}

function baseContext(input: StepContext): string {
  return [
    `Project: ${input.project.title}`,
    `Premise: ${input.project.premise || "empty"}`,
    `Genre: ${input.project.genre || "unspecified"}`,
    `Target chapters: ${input.project.targetChapters}`,
    `Target words per chapter: ${input.project.targetWordsPerChapter}`,
    input.storyBible
      ? [
          `Story bible core seed: ${input.storyBible.coreSeed}`,
          `Worldview: ${input.storyBible.worldview}`,
          `Character motivations: ${input.storyBible.characterMotivations}`,
          `Trilogy structure: ${input.storyBible.trilogyStructure}`
        ].join("\n")
      : "",
    listBlock("Characters", input.characters?.map((item) => `${item.name} (${item.role}): ${item.description}`)),
    listBlock("World items", input.worldItems?.map((item) => `${item.category}/${item.name}: ${item.content}`)),
    listBlock("Outlines", input.outlines?.map((item) => `${item.title}: ${item.content}`)),
    listBlock("Open foreshadows", input.foreshadows?.filter((item) => item.status === "open").map((item) => `${item.title}: ${item.note}`)),
    listBlock("Memories", input.memories?.map((item) => `${item.category}/${item.subject}: ${item.content}`)),
    listBlock(
      "Knowledge references",
      input.knowledgeChunks?.map((item) => `${item.documentTitle}${item.documentSource ? ` (${item.documentSource})` : ""}: ${item.chunk.content.slice(0, 500)}`)
    ),
    input.userNote ? `User note: ${input.userNote}` : ""
  ]
    .filter(Boolean)
    .join("\n\n");
}

function extractJsonObject(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) {
    throw new Error("Model did not return a JSON object.");
  }
  return JSON.parse(text.slice(start, end + 1));
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function ensureTitle(markdown: string, title: string): string {
  const trimmed = markdown.trim();
  if (trimmed.startsWith("# ")) {
    return trimmed;
  }
  return `# ${title}\n\n${trimmed}`;
}

const reviewDimensions: ReviewDimension[] = ["setting", "character", "timeline", "foreshadow", "pacing", "repetition", "hook"];
const reviewSeverities: ReviewIssueSeverity[] = ["info", "warning", "blocking"];
const memoryCategories: MemoryEntry["category"][] = ["summary", "character_state", "world_rule", "foreshadow", "style", "note"];

function asReviewDimension(value: unknown): ReviewDimension {
  return reviewDimensions.includes(value as ReviewDimension) ? (value as ReviewDimension) : "setting";
}

function asReviewSeverity(value: unknown): ReviewIssueSeverity {
  return reviewSeverities.includes(value as ReviewIssueSeverity) ? (value as ReviewIssueSeverity) : "info";
}

function asMemoryCategory(value: unknown): MemoryEntry["category"] {
  return memoryCategories.includes(value as MemoryEntry["category"]) ? (value as MemoryEntry["category"]) : "note";
}

function asReviewReport(value: unknown, summary: string): ReviewReport {
  const report = (value && typeof value === "object" ? value : {}) as any;
  const issues = asArray(report.issues)
    .map((item: any) => ({
      dimension: asReviewDimension(item?.dimension),
      severity: asReviewSeverity(item?.severity),
      title: asString(item?.title),
      detail: asString(item?.detail),
      suggestion: asString(item?.suggestion)
    }))
    .filter((item) => item.title || item.detail || item.suggestion);
  const foreshadowSuggestions = asArray(report.foreshadowSuggestions)
    .map((item: any) => ({
      foreshadowId: typeof item?.foreshadowId === "string" && item.foreshadowId ? item.foreshadowId : null,
      title: asString(item?.title),
      action: item?.action === "resolve" ? "resolve" as const : "reinforce" as const,
      reason: asString(item?.reason)
    }))
    .filter((item) => item.title || item.foreshadowId);

  return {
    summary: asString(report.summary, summary),
    issues,
    foreshadowSuggestions
  };
}

export async function generateArchitecture(input: { project: Project; userNote?: string }, client: LLMClient): Promise<ArchitectureGenerationResult> {
  const response = await client.complete([
    { role: "system", content: "Znovel Step: architecture" },
    {
      role: "user",
      content: [
        "Create a Chinese long-form novel architecture for Znovel.",
        "Return compact JSON only with keys: storyBible, characters, worldItems, summary.",
        "storyBible must contain coreSeed, worldview, characterMotivations, trilogyStructure.",
        "characters must contain name, role, description. worldItems must contain name, category, content.",
        baseContext({ project: input.project, userNote: input.userNote })
      ].join("\n\n")
    }
  ]);

  const parsed = extractJsonObject(response) as any;
  const storyBible = parsed.storyBible ?? {};
  return {
    storyBible: {
      coreSeed: asString(storyBible.coreSeed),
      worldview: asString(storyBible.worldview),
      characterMotivations: asString(storyBible.characterMotivations),
      trilogyStructure: asString(storyBible.trilogyStructure)
    },
    characters: asArray(parsed.characters)
      .map((item: any) => ({
        name: asString(item?.name),
        role: asString(item?.role),
        description: asString(item?.description)
      }))
      .filter((item) => item.name),
    worldItems: asArray(parsed.worldItems)
      .map((item: any) => ({
        name: asString(item?.name),
        category: asString(item?.category, "setting"),
        content: asString(item?.content)
      }))
      .filter((item) => item.name),
    summary: asString(parsed.summary, "Architecture generated.")
  };
}

export async function generateDirectory(
  input: { project: Project; storyBible: StoryBible; userNote?: string },
  client: LLMClient
): Promise<DirectoryGenerationResult> {
  const response = await client.complete([
    { role: "system", content: "Znovel Step: directory" },
    {
      role: "user",
      content: [
        "Create a chapter directory for Znovel.",
        "Return compact JSON only with keys: chapters, foreshadows, summary.",
        "chapters must contain title, outline, hook. foreshadows must contain title, note, optional chapterTitle.",
        baseContext({ project: input.project, storyBible: input.storyBible, userNote: input.userNote })
      ].join("\n\n")
    }
  ]);

  const parsed = extractJsonObject(response) as any;
  return {
    chapters: asArray(parsed.chapters)
      .map((item: any) => ({
        title: asString(item?.title),
        outline: asString(item?.outline),
        hook: asString(item?.hook)
      }))
      .filter((item) => item.title),
    foreshadows: asArray(parsed.foreshadows)
      .map((item: any) => ({
        title: asString(item?.title),
        note: asString(item?.note),
        chapterTitle: asString(item?.chapterTitle) || undefined
      }))
      .filter((item) => item.title),
    summary: asString(parsed.summary, "Directory generated.")
  };
}

export async function generateChapterDraft(
  input: StepContext & { project: Project; storyBible: StoryBible; chapter: Chapter },
  client: LLMClient
): Promise<ChapterDraftGenerationResult> {
  const response = await client.complete([
    { role: "system", content: "Znovel Step: chapterDraft" },
    {
      role: "user",
      content: [
        "Write the selected chapter draft for Znovel.",
        "Return compact JSON only with keys: draftMarkdown, reviewNotes, summary.",
        "Do not summarize instead of writing scenes. Return Chinese Markdown in draftMarkdown.",
        "Use Knowledge references only when relevant; do not copy them verbatim or force unrelated facts into the scene.",
        `Current chapter: ${input.chapter.title}`,
        listBlock(
          "Recent accepted chapters",
          input.recentChapters?.map((chapter) => `${chapter.title}: ${chapter.summary || chapter.acceptedMarkdown.slice(0, 180)}`)
        ),
        baseContext(input)
      ].join("\n\n")
    }
  ]);

  const parsed = extractJsonObject(response) as any;
  return {
    chapterId: input.chapter.id,
    draftMarkdown: ensureTitle(asString(parsed.draftMarkdown), input.chapter.title),
    reviewNotes: asString(parsed.reviewNotes),
    summary: asString(parsed.summary),
    knowledgeReferences: input.knowledgeChunks ?? []
  };
}

export async function finalizeChapterMemory(
  input: StepContext & { project: Project; storyBible: StoryBible; chapter: Chapter },
  client: LLMClient
): Promise<FinalizeChapterResult> {
  const draft = input.chapter.draftMarkdown || input.chapter.markdown;
  const response = await client.complete([
    { role: "system", content: "Znovel Step: finalizeMemory" },
    {
      role: "user",
      content: [
        "Finalize the chapter and extract durable project memory for Znovel.",
        "Return compact JSON only with keys: acceptedMarkdown, summary, reviewNotes, reviewReport, memorySuggestions, foreshadowSuggestions.",
        "reviewReport.issues must use dimensions: setting, character, timeline, foreshadow, pacing, repetition, hook.",
        "Include checks for character-known-information conflict, unresolved foreshadow, and world-rule conflict when relevant.",
        "memorySuggestions must contain category, subject, content. Valid categories: summary, character_state, world_rule, foreshadow, style, note.",
        "foreshadowSuggestions must contain foreshadowId when known, title, action(resolve or reinforce), reason.",
        `Chapter draft:\n${draft}`,
        baseContext(input)
      ].join("\n\n")
    }
  ]);

  const parsed = extractJsonObject(response) as any;
  return {
    chapterId: input.chapter.id,
    acceptedMarkdown: ensureTitle(asString(parsed.acceptedMarkdown, draft), input.chapter.title),
    summary: asString(parsed.summary),
    reviewNotes: asString(parsed.reviewNotes),
    reviewReport: asReviewReport(parsed.reviewReport, asString(parsed.summary)),
    memorySuggestions: asArray(parsed.memorySuggestions ?? parsed.memoriesToCreate)
      .map((item: any) => ({
        category: asMemoryCategory(item?.category),
        subject: asString(item?.subject),
        content: asString(item?.content)
      }))
      .filter((item) => item.subject && item.content),
    foreshadowSuggestions: asArray(parsed.foreshadowSuggestions ?? parsed.reviewReport?.foreshadowSuggestions)
      .map((item: any) => ({
        foreshadowId: typeof item?.foreshadowId === "string" && item.foreshadowId ? item.foreshadowId : null,
        title: asString(item?.title),
        action: item?.action === "resolve" ? "resolve" as const : "reinforce" as const,
        reason: asString(item?.reason)
      }))
      .filter((item) => item.title || item.foreshadowId),
    memoriesToCreate: [],
    foreshadowsToResolve: []
  };
}
