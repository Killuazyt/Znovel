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

  it("keeps finalize memory suggestions pending until the user accepts or rejects them", () => {
    const db = openZnovelDatabase();
    const repo = new ZnovelRepository(db);

    const project = repo.createProject({ title: "Memory Governance", premise: "Controlled memory writes." });
    const chapter = repo.createChapter({ projectId: project.id, title: "Opening" });
    const suggestion = repo.createMemorySuggestion({
      projectId: project.id,
      chapterId: chapter.id,
      category: "character_state",
      subject: "主角已知信息",
      content: "主角只凭直觉认出旧城区坐标，尚不知道坐标来源。"
    });
    const rejected = repo.createMemorySuggestion({
      projectId: project.id,
      chapterId: chapter.id,
      category: "world_rule",
      subject: "离线旧物",
      content: "旧城区旧物不受权限系统影响。"
    });

    expect(repo.listMemories(project.id)).toHaveLength(0);
    expect(repo.listMemorySuggestions(project.id, "pending")).toHaveLength(2);

    const accepted = repo.acceptMemorySuggestion(suggestion.id);
    const declined = repo.rejectMemorySuggestion(rejected.id);

    expect(accepted.suggestion.status).toBe("accepted");
    expect(accepted.memory.subject).toBe("主角已知信息");
    expect(declined.status).toBe("rejected");
    expect(repo.listMemories(project.id)).toHaveLength(1);
    expect(repo.listMemorySuggestions(project.id, "pending")).toHaveLength(0);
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

  it("tracks conversation tool runs alongside conversation messages", () => {
    const db = openZnovelDatabase();
    const repo = new ZnovelRepository(db);

    const project = repo.createProject({ title: "Conversation Project", premise: "Tool mediated edits." });
    const message = repo.createConversationMessage({
      projectId: project.id,
      role: "user",
      content: "帮我补三个反派角色"
    });
    const run = repo.createConversationToolRun({
      projectId: project.id,
      userMessageId: message.id,
      toolName: "createCharacter",
      status: "running",
      riskLevel: "low",
      inputSummary: "创建角色资料"
    });
    const updated = repo.updateConversationToolRun(run.id, {
      status: "succeeded",
      outputSummary: "已创建 3 个角色。",
      error: null
    });

    expect(repo.listConversationMessages(project.id)[0]?.id).toBe(message.id);
    expect(updated.status).toBe("succeeded");
    expect(updated.outputSummary).toContain("3");
    expect(repo.listConversationToolRuns(project.id)[0]?.id).toBe(run.id);
  });

  it("segments knowledge documents, searches with project isolation, refreshes chunks, and deletes cleanly", () => {
    const db = openZnovelDatabase();
    const repo = new ZnovelRepository(db);

    const project = repo.createProject({ title: "Knowledge Project", premise: "Uses local FTS." });
    const otherProject = repo.createProject({ title: "Other Project", premise: "Separate data." });
    const document = repo.createKnowledgeDocument({
      projectId: project.id,
      title: "World Notes",
      source: "manual.md",
      content: "# Archive City\n\nThe archive city has seven gates.\n\nMemory keys unlock restricted districts."
    });
    repo.createKnowledgeDocument({
      projectId: otherProject.id,
      title: "Other Notes",
      source: "other.md",
      content: "The archive city has a forbidden moon."
    });

    const chunks = repo.listKnowledgeChunks(document.id);
    const search = repo.searchKnowledge(project.id, "seven gates", 5);
    const otherSearch = repo.searchKnowledge(otherProject.id, "seven gates", 5);

    expect(document.segmentStatus).toBe("segmented");
    expect(chunks.length).toBeGreaterThan(0);
    expect(search[0]?.documentTitle).toBe("World Notes");
    expect(otherSearch).toHaveLength(0);

    repo.updateKnowledgeDocument(document.id, {
      content: "Only the glass harbor remains searchable."
    });
    expect(repo.searchKnowledge(project.id, "seven gates", 5)).toHaveLength(0);
    expect(repo.searchKnowledge(project.id, "glass harbor", 5)[0]?.chunk.content).toContain("glass harbor");

    repo.deleteKnowledgeDocument(document.id);
    expect(repo.listKnowledgeChunks(document.id)).toHaveLength(0);
    expect(repo.searchKnowledge(project.id, "glass harbor", 5)).toHaveLength(0);
  });

  it("exports and imports a .znovel project package without overwriting existing ids", () => {
    const db = openZnovelDatabase();
    const repo = new ZnovelRepository(db);

    const project = repo.createProject({ title: "Portable Project", premise: "Move between machines." });
    const chapter = repo.createChapter({ projectId: project.id, title: "Opening" });
    repo.updateChapter(chapter.id, {
      markdown: "# Opening\n\nThe archive wakes.",
      draftMarkdown: "# Opening\n\nThe archive wakes.",
      status: "draft"
    });
    repo.updateStoryBible(project.id, { coreSeed: "A movable local project." });
    repo.createKnowledgeDocument({ projectId: project.id, title: "Rules", source: "rules.md", content: "Only named keys open the archive." });
    repo.createMemory({ projectId: project.id, chapterId: chapter.id, category: "summary", subject: "Opening", content: "The archive wakes." });

    const exported = repo.exportProjectPackage(project.id);
    const imported = repo.importProjectPackage(exported);

    expect(imported.project.id).not.toBe(project.id);
    expect(imported.chapterCount).toBe(1);
    expect(imported.knowledgeDocumentCount).toBe(1);
    expect(imported.memoryCount).toBe(1);
    expect(repo.listProjects()).toHaveLength(2);
    expect(repo.listChapters(imported.project.id)[0]?.title).toBe("Opening");
    expect(repo.searchKnowledge(imported.project.id, "named keys", 5)[0]?.documentTitle).toBe("Rules");
    expect(repo.listMemories(imported.project.id)[0]?.subject).toBe("Opening");
  });

  it("imports plain text chapters by splitting chapter headings", () => {
    const db = openZnovelDatabase();
    const repo = new ZnovelRepository(db);
    const project = repo.createProject({ title: "Text Import", premise: "Append text chapters." });

    const result = repo.importPlainTextChapters({
      projectId: project.id,
      sourceTitle: "manuscript",
      content: "第 1 章 星门\n\n她醒来。\n\n第 2 章 旧城\n\n门再次打开。"
    });

    expect(result.createdCount).toBe(2);
    expect(repo.listChapters(project.id).map((chapter) => chapter.title)).toEqual(["第 1 章 星门", "第 2 章 旧城"]);
    expect(repo.listChapters(project.id)[1]?.draftMarkdown).toContain("门再次打开");
  });
});
