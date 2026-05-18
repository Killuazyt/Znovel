import type {
  ArchitectureGenerationResult,
  Chapter,
  ChapterDraftGenerationResult,
  CharacterProfile,
  DirectoryGenerationResult,
  FinalizeChapterResult,
  Foreshadow,
  MemoryEntry,
  OutlineItem,
  Project,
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
    summary: asString(parsed.summary)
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
        "Return compact JSON only with keys: acceptedMarkdown, summary, reviewNotes, memoriesToCreate, foreshadowsToResolve.",
        "memoriesToCreate must contain category, subject, content.",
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
    memoriesToCreate: asArray(parsed.memoriesToCreate)
      .map((item: any) => ({
        category: asString(item?.category, "note") as MemoryEntry["category"],
        subject: asString(item?.subject),
        content: asString(item?.content)
      }))
      .filter((item) => item.subject && item.content),
    foreshadowsToResolve: asArray(parsed.foreshadowsToResolve).filter((item): item is string => typeof item === "string")
  };
}
