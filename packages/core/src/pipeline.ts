import type { AgentStepResult, ChapterPipelineInput, ChapterPipelineResult, MemoryEntry } from "@znovel/shared";
import { archivistPrompt, buildContext, plannerPrompt, reviewerPrompt, writerPrompt } from "./agents/prompts.js";
import type { LLMClient } from "./llm/client.js";

function timestamp(): string {
  return new Date().toISOString();
}

async function runStep(
  step: AgentStepResult["step"],
  title: string,
  action: () => Promise<string>
): Promise<AgentStepResult> {
  const startedAt = timestamp();
  const output = await action();
  return {
    step,
    title,
    output,
    startedAt,
    finishedAt: timestamp()
  };
}

function ensureMarkdownTitle(markdown: string, title: string): string {
  const trimmed = markdown.trim();
  if (trimmed.startsWith("# ")) {
    return trimmed;
  }
  return `# ${title}\n\n${trimmed}`;
}

function parseArchivistOutput(output: string): ChapterPipelineResult["memoriesToCreate"] {
  const jsonStart = output.indexOf("{");
  const jsonEnd = output.lastIndexOf("}");
  if (jsonStart >= 0 && jsonEnd > jsonStart) {
    try {
      const parsed = JSON.parse(output.slice(jsonStart, jsonEnd + 1)) as {
        memories?: Array<Pick<MemoryEntry, "category" | "subject" | "content">>;
      };
      if (Array.isArray(parsed.memories)) {
        return parsed.memories
          .filter((memory) => memory.category && memory.subject && memory.content)
          .map((memory) => ({
            category: memory.category,
            subject: memory.subject,
            content: memory.content
          }));
      }
    } catch {
      // Fall through to the durable fallback below.
    }
  }

  return [
    {
      category: "summary",
      subject: "章节摘要",
      content: output.slice(0, 500)
    }
  ];
}

export async function runChapterPipeline(input: ChapterPipelineInput, client: LLMClient): Promise<ChapterPipelineResult> {
  const context = buildContext(input);
  const steps: AgentStepResult[] = [];

  const planner = await runStep("planner", "Planner 章节任务书", () =>
    client.complete([
      { role: "system", content: "Planner agent" },
      { role: "user", content: plannerPrompt(context) }
    ])
  );
  steps.push(planner);

  const writerDraft = await client.complete([
    { role: "system", content: "Writer agent" },
    { role: "user", content: writerPrompt(context, planner.output, input.chapter.markdown) }
  ]);

  const reviewer = await runStep("reviewer", "Reviewer 多维审稿", () =>
    client.complete([
      { role: "system", content: "Reviewer agent" },
      { role: "user", content: reviewerPrompt(context, planner.output, writerDraft) }
    ])
  );
  steps.push(reviewer);

  const revised = await runStep("writer", "Writer 草稿与修订", () =>
    client.complete([
      { role: "system", content: "Writer agent revision pass" },
      { role: "user", content: writerPrompt(context, planner.output, writerDraft, reviewer.output) }
    ])
  );
  const finalMarkdown = ensureMarkdownTitle(revised.output, input.chapter.title);
  steps.splice(1, 0, { ...revised, output: `草稿：\n${writerDraft}\n\n修订稿：\n${finalMarkdown}` });

  const archivist = await runStep("archivist", "Archivist 记忆入库摘要", () =>
    client.complete([
      { role: "system", content: "Archivist agent" },
      { role: "user", content: archivistPrompt(context, finalMarkdown) }
    ])
  );
  steps.push(archivist);

  return {
    steps,
    finalMarkdown,
    review: reviewer.output,
    memoriesToCreate: parseArchivistOutput(archivist.output)
  };
}

