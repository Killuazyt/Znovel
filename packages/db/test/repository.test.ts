import { describe, expect, it } from "vitest";
import { openZnovelDatabase, ZnovelRepository } from "../src/index.js";

describe("ZnovelRepository", () => {
  it("creates the core schema and persists project, story assets, chapter, memory, and agent run records", () => {
    const db = openZnovelDatabase();
    const repo = new ZnovelRepository(db);

    const project = repo.createProject({ title: "星海旧梦", premise: "失忆舰长寻找被删除的文明。" });
    const chapter = repo.createChapter({ projectId: project.id, title: "第一章 失重醒来" });
    repo.createCharacter({ projectId: project.id, name: "林澈", role: "主角", description: "失忆舰长。" });
    repo.createWorldItem({ projectId: project.id, name: "星门协议", category: "rule", content: "禁止无授权跃迁。" });
    repo.createOutline({ projectId: project.id, title: "开场危机", content: "主角在警报中醒来。", chapterId: chapter.id });
    const foreshadow = repo.createForeshadow({ projectId: project.id, title: "未知广播", note: "结尾回响。" });

    repo.updateForeshadowStatus(foreshadow.id, "resolved");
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
    expect(repo.listCharacters(project.id)).toHaveLength(1);
    expect(repo.listWorldItems(project.id)).toHaveLength(1);
    expect(repo.listOutlines(project.id)).toHaveLength(1);
    expect(repo.listForeshadows(project.id)[0]?.status).toBe("resolved");
    expect(repo.listMemories(project.id)[0]?.id).toBe(memory.id);
    expect(repo.listAgentRuns(chapter.id)[0]?.id).toBe(run.id);
  });

  it("persists phase one project metadata, story bible, generation config, knowledge, conversation, and chapter draft fields", () => {
    const db = openZnovelDatabase();
    const repo = new ZnovelRepository(db);

    const project = repo.createProject({
      title: "Phase One",
      premise: "A local-first writing project.",
      genre: "fantasy",
      targetChapters: 36,
      targetWordsPerChapter: 2800,
      status: "drafting"
    });
    const updatedProject = repo.updateProject(project.id, {
      genre: "science fantasy",
      targetChapters: 40,
      targetWordsPerChapter: 3200,
      status: "reviewing"
    });
    const chapter = repo.createChapter({ projectId: project.id, title: "Opening" });
    const updatedChapter = repo.updateChapter(chapter.id, {
      draftMarkdown: "draft",
      acceptedMarkdown: "accepted",
      reviewNotes: "tighten the ending",
      generationStatus: "draft_ready"
    });

    const bible = repo.updateStoryBible(project.id, {
      coreSeed: "A lost archivist rebuilds a forbidden history.",
      worldview: "Memory is a regulated commodity.",
      characterMotivations: "Truth versus safety.",
      trilogyStructure: "Discovery / rebellion / renewal."
    });
    const config = repo.createGenerationConfig({
      projectId: project.id,
      name: "Draft model",
      baseURL: "https://api.example.com/v1",
      model: "writer-model",
      role: "draft",
      temperature: 0.8,
      maxTokens: 6000
    });
    const knowledge = repo.createKnowledgeDocument({
      projectId: project.id,
      title: "World notes",
      source: "manual",
      content: "The archive city has seven gates.",
      segmentStatus: "pending"
    });
    const conversation = repo.createConversationMessage({
      projectId: project.id,
      role: "user",
      content: "Add a rival archivist."
    });

    expect(updatedProject.genre).toBe("science fantasy");
    expect(updatedProject.targetChapters).toBe(40);
    expect(updatedProject.targetWordsPerChapter).toBe(3200);
    expect(updatedProject.status).toBe("reviewing");
    expect(updatedChapter.draftMarkdown).toBe("draft");
    expect(updatedChapter.acceptedMarkdown).toBe("accepted");
    expect(updatedChapter.reviewNotes).toBe("tighten the ending");
    expect(updatedChapter.generationStatus).toBe("draft_ready");
    expect(repo.getStoryBible(project.id).id).toBe(bible.id);
    expect(repo.listGenerationConfigs(project.id)[0]?.id).toBe(config.id);
    expect(repo.listKnowledgeDocuments(project.id)[0]?.id).toBe(knowledge.id);
    expect(repo.listConversationMessages(project.id)[0]?.id).toBe(conversation.id);
  });

  it("tracks phase two generation step runs without clearing existing output on failure", () => {
    const db = openZnovelDatabase();
    const repo = new ZnovelRepository(db);

    const project = repo.createProject({ title: "Step Project", premise: "A step-driven project." });
    const chapter = repo.createChapter({ projectId: project.id, title: "Opening" });
    repo.updateStoryBible(project.id, { coreSeed: "Existing seed." });
    repo.updateChapter(chapter.id, { draftMarkdown: "existing draft", generationStatus: "draft_ready" });

    const run = repo.createGenerationStepRun({
      projectId: project.id,
      chapterId: chapter.id,
      step: "chapterDraft",
      status: "running",
      model: "mock",
      inputSummary: "Opening"
    });
    const failed = repo.updateGenerationStepRun(run.id, {
      status: "failed",
      error: "model failed"
    });
    const retry = repo.createGenerationStepRun({
      projectId: project.id,
      chapterId: chapter.id,
      step: "chapterDraft",
      status: "succeeded",
      model: "mock",
      inputSummary: "Opening",
      outputSummary: "draft generated"
    });

    expect(failed.status).toBe("failed");
    expect(failed.error).toBe("model failed");
    expect(repo.getStoryBible(project.id).coreSeed).toBe("Existing seed.");
    expect(repo.getChapter(chapter.id)?.draftMarkdown).toBe("existing draft");
    expect(repo.listGenerationStepRuns(project.id)[0]?.id).toBe(retry.id);
    expect(repo.listGenerationStepRuns(project.id).some((item) => item.id === run.id)).toBe(true);
  });

  it("updates visual workbench assets through form-backed repository methods", () => {
    const db = openZnovelDatabase();
    const repo = new ZnovelRepository(db);

    const project = repo.createProject({ title: "Workbench Project", premise: "A form-editable project." });
    const chapter = repo.createChapter({ projectId: project.id, title: "Opening" });
    const character = repo.createCharacter({ projectId: project.id, name: "Old Name", role: "lead", description: "old" });
    const worldItem = repo.createWorldItem({ projectId: project.id, name: "Old Rule", category: "rule", content: "old" });
    const outline = repo.createOutline({ projectId: project.id, chapterId: null, title: "Old Outline", content: "old" });
    const foreshadow = repo.createForeshadow({ projectId: project.id, title: "Old Hook", note: "old" });

    const updatedCharacter = repo.updateCharacter(character.id, { name: "New Name", role: "rival", description: "new" });
    const updatedWorldItem = repo.updateWorldItem(worldItem.id, { name: "New Rule", category: "place", content: "new" });
    const updatedOutline = repo.updateOutline(outline.id, { chapterId: chapter.id, title: "New Outline", content: "new" });
    const updatedForeshadow = repo.updateForeshadow(foreshadow.id, {
      chapterId: chapter.id,
      title: "New Hook",
      status: "resolved",
      note: "new"
    });

    expect(updatedCharacter.name).toBe("New Name");
    expect(updatedCharacter.role).toBe("rival");
    expect(updatedWorldItem.category).toBe("place");
    expect(updatedOutline.chapterId).toBe(chapter.id);
    expect(updatedForeshadow.status).toBe("resolved");
    expect(updatedForeshadow.note).toBe("new");
  });
});
