import type { ChapterPipelineInput } from "@znovel/shared";

function listBlock(title: string, items: string[]): string {
  if (items.length === 0) {
    return `${title}: none`;
  }
  return `${title}:\n${items.map((item) => `- ${item}`).join("\n")}`;
}

export function buildContext(input: ChapterPipelineInput): string {
  return [
    `Project: ${input.project.title}`,
    `Premise: ${input.project.premise || "未填写"}`,
    `Current chapter: ${input.chapter.title}`,
    listBlock(
      "Recent chapters",
      input.recentChapters.map((chapter) => `${chapter.title}: ${chapter.summary || chapter.markdown.slice(0, 160)}`)
    ),
    listBlock("Characters", input.characters.map((character) => `${character.name} (${character.role}): ${character.description}`)),
    listBlock("World items", input.worldItems.map((item) => `${item.category}/${item.name}: ${item.content}`)),
    listBlock("Outlines", input.outlines.map((outline) => `${outline.title}: ${outline.content}`)),
    listBlock("Open foreshadows", input.foreshadows.map((item) => `${item.title}: ${item.note}`)),
    listBlock("Memories", input.memories.map((memory) => `${memory.category}/${memory.subject}: ${memory.content}`)),
    listBlock(
      "Knowledge references",
      input.knowledgeChunks?.map((item) => `${item.documentTitle}${item.documentSource ? ` (${item.documentSource})` : ""}: ${item.chunk.content.slice(0, 500)}`) ?? []
    )
  ].join("\n\n");
}

export function plannerPrompt(context: string): string {
  return [
    "You are the Planner agent for Znovel.",
    "Produce a concise Chinese chapter task brief with goal, conflict, must-keep facts, must-avoid risks, and ending hook.",
    context
  ].join("\n\n");
}

export function writerPrompt(context: string, plan: string, existingDraft: string, review?: string): string {
  const mode = review ? "revision pass" : "draft pass";
  return [
    `You are the Writer agent for Znovel. Write Chinese web-novel style Markdown. This is the ${mode}.`,
    "Keep continuity strict, avoid generic AI-sounding summaries, and write concrete scene action.",
    context,
    `Plan:\n${plan}`,
    existingDraft ? `Existing draft:\n${existingDraft}` : "",
    review ? `Reviewer notes:\n${review}` : "",
    "Return only the chapter Markdown."
  ]
    .filter(Boolean)
    .join("\n\n");
}

export function reviewerPrompt(context: string, plan: string, draft: string): string {
  return [
    "You are the Reviewer agent for Znovel. Review consistency, character behavior, pacing, foreshadowing, and reader pull.",
    "Return actionable Chinese review notes grouped by severity.",
    context,
    `Plan:\n${plan}`,
    `Draft:\n${draft}`
  ].join("\n\n");
}

export function archivistPrompt(context: string, finalMarkdown: string): string {
  return [
    "You are the Archivist agent for Znovel. Extract durable story memory from the final chapter.",
    "Return compact JSON with shape: {\"summary\":\"...\",\"memories\":[{\"category\":\"summary|character_state|world_rule|foreshadow|style|note\",\"subject\":\"...\",\"content\":\"...\"}]}",
    context,
    `Final chapter:\n${finalMarkdown}`
  ].join("\n\n");
}
