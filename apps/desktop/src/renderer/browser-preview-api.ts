import type {
  Chapter,
  ChapterPipelineResult,
  CharacterProfile,
  ConversationMessage,
  Foreshadow,
  GenerationConfig,
  GenerationStepRun,
  KnowledgeDocument,
  MemoryEntry,
  OpenAICompatibleConfig,
  OutlineItem,
  Project,
  StoryBible,
  WorldItem
} from "@znovel/shared";
import type { ZnovelApi } from "./api-types.js";

interface PreviewState {
  projects: Project[];
  chapters: Chapter[];
  characters: CharacterProfile[];
  worldItems: WorldItem[];
  outlines: OutlineItem[];
  foreshadows: Foreshadow[];
  memories: MemoryEntry[];
  storyBibles: StoryBible[];
  generationConfigs: GenerationConfig[];
  generationStepRuns: GenerationStepRun[];
  knowledgeDocuments: KnowledgeDocument[];
  conversationMessages: ConversationMessage[];
  modelConfig: OpenAICompatibleConfig;
}

const STORAGE_KEY = "znovel.browserPreviewState";

function timestamp(): string {
  return new Date().toISOString();
}

function entityId(): string {
  return crypto.randomUUID();
}

function defaultState(): PreviewState {
  const now = timestamp();
  const projectId = entityId();
  const chapterId = entityId();
  return {
    projects: [
      {
        id: projectId,
        title: "Browser Preview Project",
        premise: "This browser-only preview uses localStorage so the UI can be annotated outside Electron.",
        language: "en",
        genre: "fantasy",
        targetChapters: 20,
        targetWordsPerChapter: 3000,
        status: "planning",
        createdAt: now,
        updatedAt: now
      }
    ],
    chapters: [
      {
        id: chapterId,
        projectId,
        volumeId: null,
        title: "Chapter 1",
        position: 1,
        status: "draft",
        markdown: "# Chapter 1\n\nUse this browser preview for UI review notes.",
        draftMarkdown: "",
        acceptedMarkdown: "",
        reviewNotes: "",
        generationStatus: "idle",
        summary: "",
        createdAt: now,
        updatedAt: now
      }
    ],
    characters: [],
    worldItems: [],
    outlines: [],
    foreshadows: [],
    memories: [],
    storyBibles: [
      {
        id: entityId(),
        projectId,
        coreSeed: "",
        worldview: "",
        characterMotivations: "",
        trilogyStructure: "",
        createdAt: now,
        updatedAt: now
      }
    ],
    generationConfigs: [],
    generationStepRuns: [],
    knowledgeDocuments: [],
    conversationMessages: [],
    modelConfig: {
      baseURL: "https://api.openai.com/v1",
      model: "",
      apiKey: "",
      temperature: 0.7
    }
  };
}

function loadState(): PreviewState {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return defaultState();
  }
  try {
    return { ...defaultState(), ...(JSON.parse(raw) as PreviewState) };
  } catch {
    return defaultState();
  }
}

function saveState(state: PreviewState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function mutate<T>(state: PreviewState, action: () => T): T {
  const result = action();
  saveState(state);
  return result;
}

export function createBrowserPreviewApi(): ZnovelApi {
  const state = loadState();
  saveState(state);

  const api: ZnovelApi = {
    projects: {
      list: async () => [...state.projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
      create: async (input) =>
        mutate(state, () => {
          const now = timestamp();
          const project: Project = {
            id: entityId(),
            title: input.title.trim() || "Untitled project",
            premise: input.premise?.trim() ?? "",
            language: "zh",
            genre: input.genre?.trim() ?? "",
            targetChapters: input.targetChapters ?? 20,
            targetWordsPerChapter: input.targetWordsPerChapter ?? 3000,
            status: input.status ?? "planning",
            createdAt: now,
            updatedAt: now
          };
          state.projects.unshift(project);
          state.storyBibles.push({
            id: entityId(),
            projectId: project.id,
            coreSeed: "",
            worldview: "",
            characterMotivations: "",
            trilogyStructure: "",
            createdAt: now,
            updatedAt: now
          });
          return project;
        }),
      update: async (projectId, input) =>
        mutate(state, () => {
          const project = state.projects.find((item) => item.id === projectId);
          if (!project) {
            throw new Error("Project not found.");
          }
          Object.assign(project, input, { updatedAt: timestamp() });
          return project;
        })
    },
    chapters: {
      list: async (projectId) => state.chapters.filter((item) => item.projectId === projectId).sort((a, b) => a.position - b.position),
      create: async (input) =>
        mutate(state, () => {
          const now = timestamp();
          const chapters = state.chapters.filter((item) => item.projectId === input.projectId);
          const chapter: Chapter = {
            id: entityId(),
            projectId: input.projectId,
            volumeId: null,
            title: input.title?.trim() || `Chapter ${chapters.length + 1}`,
            position: chapters.length + 1,
            status: "draft",
            markdown: "",
            draftMarkdown: "",
            acceptedMarkdown: "",
            reviewNotes: "",
            generationStatus: "idle",
            summary: "",
            createdAt: now,
            updatedAt: now
          };
          state.chapters.push(chapter);
          return chapter;
        }),
      update: async (chapterId, input) =>
        mutate(state, () => {
          const chapter = state.chapters.find((item) => item.id === chapterId);
          if (!chapter) {
            throw new Error("Chapter not found.");
          }
          Object.assign(chapter, input, { updatedAt: timestamp() });
          return chapter;
        }),
      exportMarkdown: async () => null
    },
    storyBible: {
      get: async (projectId) =>
        mutate(state, () => {
          let bible = state.storyBibles.find((item) => item.projectId === projectId);
          if (!bible) {
            const now = timestamp();
            bible = {
              id: entityId(),
              projectId,
              coreSeed: "",
              worldview: "",
              characterMotivations: "",
              trilogyStructure: "",
              createdAt: now,
              updatedAt: now
            };
            state.storyBibles.push(bible);
          }
          return bible;
        }),
      update: async (projectId, input) =>
        mutate(state, () => {
          const bible = state.storyBibles.find((item) => item.projectId === projectId);
          if (!bible) {
            throw new Error("Story Bible not found.");
          }
          Object.assign(bible, input, { updatedAt: timestamp() });
          return bible;
        })
    },
    generationConfigs: {
      list: async (projectId) => state.generationConfigs.filter((item) => item.projectId === projectId),
      create: async (input) =>
        mutate(state, () => {
          const now = timestamp();
          const config: GenerationConfig = {
            id: entityId(),
            projectId: input.projectId,
            name: input.name.trim() || "Default model",
            baseURL: input.baseURL,
            model: input.model,
            role: input.role ?? "default",
            temperature: input.temperature ?? 0.7,
            maxTokens: input.maxTokens ?? 4000,
            createdAt: now,
            updatedAt: now
          };
          state.generationConfigs.push(config);
          return config;
        }),
      update: async (configId, input) =>
        mutate(state, () => {
          const config = state.generationConfigs.find((item) => item.id === configId);
          if (!config) {
            throw new Error("Generation config not found.");
          }
          Object.assign(config, input, { updatedAt: timestamp() });
          return config;
        })
    },
    knowledgeDocuments: {
      list: async (projectId) => state.knowledgeDocuments.filter((item) => item.projectId === projectId),
      create: async (input) =>
        mutate(state, () => {
          const now = timestamp();
          const document: KnowledgeDocument = {
            id: entityId(),
            projectId: input.projectId,
            title: input.title.trim() || "Untitled knowledge document",
            source: input.source ?? "",
            content: input.content ?? "",
            segmentStatus: input.segmentStatus ?? "pending",
            createdAt: now,
            updatedAt: now
          };
          state.knowledgeDocuments.push(document);
          return document;
        }),
      update: async (documentId, input) =>
        mutate(state, () => {
          const document = state.knowledgeDocuments.find((item) => item.id === documentId);
          if (!document) {
            throw new Error("Knowledge document not found.");
          }
          Object.assign(document, input, { updatedAt: timestamp() });
          return document;
        })
    },
    conversation: {
      list: async (projectId) => state.conversationMessages.filter((item) => item.projectId === projectId),
      create: async (input) =>
        mutate(state, () => {
          const message: ConversationMessage = {
            id: entityId(),
            projectId: input.projectId,
            role: input.role,
            content: input.content,
            toolName: input.toolName ?? null,
            createdAt: timestamp()
          };
          state.conversationMessages.push(message);
          return message;
        })
    },
    characters: {
      list: async (projectId) => state.characters.filter((item) => item.projectId === projectId),
      create: async (input) =>
        mutate(state, () => {
          const now = timestamp();
          const character: CharacterProfile = {
            id: entityId(),
            projectId: input.projectId,
            name: input.name.trim() || "Unnamed character",
            role: input.role ?? "",
            description: input.description ?? "",
            createdAt: now,
            updatedAt: now
          };
          state.characters.push(character);
          return character;
        }),
      update: async (characterId, input) =>
        mutate(state, () => {
          const character = state.characters.find((item) => item.id === characterId);
          if (!character) throw new Error("Character not found.");
          Object.assign(character, input, { updatedAt: timestamp() });
          return character;
        })
    },
    worldItems: {
      list: async (projectId) => state.worldItems.filter((item) => item.projectId === projectId),
      create: async (input) =>
        mutate(state, () => {
          const now = timestamp();
          const item: WorldItem = {
            id: entityId(),
            projectId: input.projectId,
            name: input.name.trim() || "Unnamed world item",
            category: input.category ?? "setting",
            content: input.content ?? "",
            createdAt: now,
            updatedAt: now
          };
          state.worldItems.push(item);
          return item;
        }),
      update: async (worldItemId, input) =>
        mutate(state, () => {
          const item = state.worldItems.find((entry) => entry.id === worldItemId);
          if (!item) throw new Error("World item not found.");
          Object.assign(item, input, { updatedAt: timestamp() });
          return item;
        })
    },
    outlines: {
      list: async (projectId) => state.outlines.filter((item) => item.projectId === projectId),
      create: async (input) =>
        mutate(state, () => {
          const now = timestamp();
          const outline: OutlineItem = {
            id: entityId(),
            projectId: input.projectId,
            chapterId: input.chapterId ?? null,
            title: input.title.trim() || "Untitled outline",
            content: input.content ?? "",
            createdAt: now,
            updatedAt: now
          };
          state.outlines.push(outline);
          return outline;
        }),
      update: async (outlineId, input) =>
        mutate(state, () => {
          const outline = state.outlines.find((item) => item.id === outlineId);
          if (!outline) throw new Error("Outline not found.");
          Object.assign(outline, input, { updatedAt: timestamp() });
          return outline;
        })
    },
    foreshadows: {
      list: async (projectId) => state.foreshadows.filter((item) => item.projectId === projectId),
      create: async (input) =>
        mutate(state, () => {
          const now = timestamp();
          const foreshadow: Foreshadow = {
            id: entityId(),
            projectId: input.projectId,
            chapterId: input.chapterId ?? null,
            title: input.title.trim() || "Untitled foreshadow",
            status: "open",
            note: input.note ?? "",
            createdAt: now,
            updatedAt: now
          };
          state.foreshadows.push(foreshadow);
          return foreshadow;
        }),
      update: async (foreshadowId, input) =>
        mutate(state, () => {
          const foreshadow = state.foreshadows.find((item) => item.id === foreshadowId);
          if (!foreshadow) throw new Error("Foreshadow not found.");
          Object.assign(foreshadow, input, { updatedAt: timestamp() });
          return foreshadow;
        }),
      updateStatus: async (foreshadowId, status) =>
        mutate(state, () => {
          const foreshadow = state.foreshadows.find((item) => item.id === foreshadowId);
          if (!foreshadow) {
            throw new Error("Foreshadow not found.");
          }
          foreshadow.status = status;
          foreshadow.updatedAt = timestamp();
          return foreshadow;
        })
    },
    memories: {
      list: async (projectId) => state.memories.filter((item) => item.projectId === projectId)
    },
    agent: {
      runChapterPipeline: async (input) => {
        const chapter = state.chapters.find((item) => item.id === input.chapterId);
        if (!chapter) {
          throw new Error("Chapter not found.");
        }
        const finalMarkdown = chapter.markdown.trim() || `# ${chapter.title}\n\nBrowser preview draft.`;
        const result: ChapterPipelineResult = {
          steps: [],
          finalMarkdown,
          review: "Browser preview mode does not call an LLM.",
          memoriesToCreate: []
        };
        chapter.markdown = finalMarkdown;
        chapter.draftMarkdown = finalMarkdown;
        chapter.generationStatus = "draft_ready";
        saveState(state);
        return result;
      }
    },
    generationSteps: {
      listRuns: async (projectId) => state.generationStepRuns.filter((item) => item.projectId === projectId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      runArchitecture: async (input) =>
        mutate(state, () => {
          const now = timestamp();
          const project = state.projects.find((item) => item.id === input.projectId);
          if (!project) throw new Error("Project not found.");
          const run: GenerationStepRun = {
            id: entityId(),
            projectId: project.id,
            chapterId: null,
            step: "architecture",
            status: "succeeded",
            model: input.useMock ? "browser-preview-mock" : state.modelConfig.model,
            inputSummary: project.title,
            outputSummary: "Browser preview architecture generated.",
            error: null,
            createdAt: now,
            updatedAt: now
          };
          state.generationStepRuns.push(run);
          const bible = state.storyBibles.find((item) => item.projectId === project.id);
          if (bible) {
            bible.coreSeed = bible.coreSeed || "Browser preview core seed.";
            bible.worldview = bible.worldview || "Browser preview worldview.";
            bible.characterMotivations = bible.characterMotivations || "Browser preview character motivations.";
            bible.trilogyStructure = bible.trilogyStructure || "Browser preview trilogy structure.";
            bible.updatedAt = now;
          }
          const result = {
            storyBible: {
              coreSeed: bible?.coreSeed ?? "",
              worldview: bible?.worldview ?? "",
              characterMotivations: bible?.characterMotivations ?? "",
              trilogyStructure: bible?.trilogyStructure ?? ""
            },
            characters: [{ name: "Preview Hero", role: "protagonist", description: "A local preview character." }],
            worldItems: [{ name: "Preview Rule", category: "rule", content: "A local preview world rule." }],
            summary: run.outputSummary
          };
          for (const character of result.characters) {
            state.characters.push({ id: entityId(), projectId: project.id, ...character, createdAt: now, updatedAt: now });
          }
          for (const item of result.worldItems) {
            state.worldItems.push({ id: entityId(), projectId: project.id, ...item, createdAt: now, updatedAt: now });
          }
          return result;
        }),
      runDirectory: async (input) =>
        mutate(state, () => {
          const now = timestamp();
          const project = state.projects.find((item) => item.id === input.projectId);
          if (!project) throw new Error("Project not found.");
          const chapters = [
            { title: "Preview Chapter 1", outline: "Open with a local preview incident.", hook: "A hidden message appears." },
            { title: "Preview Chapter 2", outline: "Follow the message into a larger conflict.", hook: "A trusted ally hesitates." }
          ];
          for (const item of chapters) {
            const chapter = state.chapters.find((existing) => existing.projectId === project.id && existing.title === item.title) ?? {
              id: entityId(),
              projectId: project.id,
              volumeId: null,
              title: item.title,
              position: state.chapters.filter((existing) => existing.projectId === project.id).length + 1,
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
            if (!state.chapters.some((existing) => existing.id === chapter.id)) state.chapters.push(chapter);
            state.outlines.push({ id: entityId(), projectId: project.id, chapterId: chapter.id, title: item.title, content: item.outline, createdAt: now, updatedAt: now });
          }
          state.foreshadows.push({ id: entityId(), projectId: project.id, chapterId: null, title: "Preview hook", status: "open", note: "Resolve later.", createdAt: now, updatedAt: now });
          state.generationStepRuns.push({
            id: entityId(),
            projectId: project.id,
            chapterId: null,
            step: "directory",
            status: "succeeded",
            model: input.useMock ? "browser-preview-mock" : state.modelConfig.model,
            inputSummary: project.title,
            outputSummary: "Browser preview directory generated.",
            error: null,
            createdAt: now,
            updatedAt: now
          });
          return { chapters, foreshadows: [{ title: "Preview hook", note: "Resolve later." }], summary: "Browser preview directory generated." };
        }),
      runChapterDraft: async (input) =>
        mutate(state, () => {
          const now = timestamp();
          const chapter = state.chapters.find((item) => item.id === input.chapterId);
          if (!chapter) throw new Error("Chapter not found.");
          chapter.draftMarkdown = `# ${chapter.title}\n\nBrowser preview draft generated for this chapter.`;
          chapter.generationStatus = "draft_ready";
          chapter.updatedAt = now;
          state.generationStepRuns.push({
            id: entityId(),
            projectId: input.projectId,
            chapterId: chapter.id,
            step: "chapterDraft",
            status: "succeeded",
            model: input.useMock ? "browser-preview-mock" : state.modelConfig.model,
            inputSummary: chapter.title,
            outputSummary: "Browser preview draft generated.",
            error: null,
            createdAt: now,
            updatedAt: now
          });
          return { chapterId: chapter.id, draftMarkdown: chapter.draftMarkdown, reviewNotes: "", summary: "Browser preview draft generated." };
        }),
      finalizeChapter: async (input) =>
        mutate(state, () => {
          const now = timestamp();
          const chapter = state.chapters.find((item) => item.id === input.chapterId);
          if (!chapter) throw new Error("Chapter not found.");
          const acceptedMarkdown = chapter.draftMarkdown || chapter.markdown || `# ${chapter.title}\n\nBrowser preview accepted chapter.`;
          chapter.markdown = acceptedMarkdown;
          chapter.acceptedMarkdown = acceptedMarkdown;
          chapter.status = "accepted";
          chapter.generationStatus = "accepted";
          chapter.updatedAt = now;
          const memory: MemoryEntry = {
            id: entityId(),
            projectId: input.projectId,
            chapterId: chapter.id,
            category: "summary",
            subject: chapter.title,
            content: "Browser preview chapter finalized.",
            createdAt: now
          };
          state.memories.push(memory);
          state.generationStepRuns.push({
            id: entityId(),
            projectId: input.projectId,
            chapterId: chapter.id,
            step: "finalizeMemory",
            status: "succeeded",
            model: input.useMock ? "browser-preview-mock" : state.modelConfig.model,
            inputSummary: chapter.title,
            outputSummary: "Browser preview chapter finalized.",
            error: null,
            createdAt: now,
            updatedAt: now
          });
          return {
            chapterId: chapter.id,
            acceptedMarkdown,
            summary: memory.content,
            reviewNotes: "",
            memoriesToCreate: [{ category: memory.category, subject: memory.subject, content: memory.content }],
            foreshadowsToResolve: []
          };
        })
    },
    settings: {
      getModelConfig: async () => state.modelConfig,
      saveModelConfig: async (input) =>
        mutate(state, () => {
          state.modelConfig = input;
          return state.modelConfig;
        }),
      listModels: async (input) => {
        const known = ["gpt-4.1", "gpt-4.1-mini", "gpt-4o", "gpt-4o-mini", "deepseek-chat", "kimi-k2", "qwen-plus"];
        return input.model && !known.includes(input.model) ? [input.model, ...known] : known;
      }
    }
  };

  return api;
}
