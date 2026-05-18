# AGENTS.md

## Project Snapshot

Znovel is a local-first desktop novel writing app in `D:\Project\novel\Znovel`.
It is a clean-room implementation inspired by reference projects, but source code from GPL/AGPL references must not be copied into this repo.

The target product is a local-first AI long-form novel workbench. Keep the project focused on a usable personal desktop app before considering web services, accounts, collaboration, or cloud sync.

The MVP stack is:

- Electron desktop shell
- React + TypeScript renderer
- SQLite data layer through Node 24 `node:sqlite`
- OpenAI-compatible LLM client
- Four-agent writing loop: Planner, Writer, Reviewer, Archivist

## Current Product Direction

Follow `PLAN.md` as the source of truth for staged implementation. The intended blend is:

- `MuMuAINovel` / `inkos`: visual, operable project workbench for stories, characters, world items, outlines, chapters, foreshadows, and memory.
- `AI_NovelGenerator`: simple Step flow after model setup: generate architecture, generate directory, generate chapter, finalize and update memory.
- `webnovel-writer`: conversation-style project manager, tool-mediated edits, story-system thinking, and knowledge management.
- Znovel itself: clean-room Electron + SQLite implementation with a small, maintainable local-first core.

First major goal: a daily-usable MVP. Prefer stable creation, editing, generation, review, memory, knowledge search, and export over ambitious fully autonomous book writing.

Knowledge base default for the first implementation pass: SQLite FTS. Do not jump directly to embedding/vector search unless the plan is explicitly revised.

## Reference Projects

Reference projects live outside the product tree under `D:\Project\novel\reference`:

- `inkos`
- `MuMuAINovel`
- `webnovel-writer`
- `AI_NovelGenerator`

Use them only for product analysis and feature-shape inspiration. Do not copy source code, prompts, docs, schemas, or UI text from GPL/AGPL projects into Znovel.

When borrowing an idea, express it in Znovel-native terms and keep implementation aligned with the existing TypeScript/Electron/SQLite architecture.

## Important Paths

- `apps/desktop`: Electron main process, preload bridge, React renderer
- `packages/shared`: shared domain types and validation helpers
- `packages/db`: SQLite schema and repository layer
- `packages/core`: OpenAI-compatible client, mock client, prompt builders, agent pipeline
- `apps/desktop/src/preload/index.cjs`: CommonJS preload bridge used by Electron
- `PLAN.md`: staged implementation roadmap. Keep it updated as phases complete or decisions change.

## Planning And Execution Rules

- Do not implement random features opportunistically. Pick the next task from `PLAN.md`, complete it, verify it, then move on.
- Each phase should preserve `pnpm.cmd typecheck`, `pnpm.cmd test`, and `pnpm.cmd build`.
- Prefer small, reviewable changes: data model/repository, then IPC/preload, then core logic, then renderer UI.
- Keep UI changes practical and dense enough for an authoring tool. Avoid landing-page or marketing-style layouts.
- Preserve existing user work and dirty files. Do not revert unrelated changes.
- If modifying persisted data shape, update shared types, SQLite schema, repository tests, and IPC surface together.
- High-risk AI actions should be tool-mediated and confirmable; do not let raw LLM output write directly to the database.

## Run And Verify

Use `.cmd` commands on Windows PowerShell to avoid execution-policy issues:

```powershell
pnpm.cmd dev
pnpm.cmd build
pnpm.cmd test
pnpm.cmd typecheck
pnpm.cmd lint
```

The app has been confirmed visible after:

```powershell
pnpm.cmd dev
```

The Vite renderer should be available at:

```text
http://127.0.0.1:5173
```

## Electron Compatibility Notes

The first working desktop launch required several compatibility fixes:

- Electron `39.x` failed on this Windows environment with Chromium GPU process errors.
- Electron was pinned to `36.9.5`.
- The dev command passes `--no-sandbox --disable-gpu --disable-gpu-compositing --disable-software-rasterizer`.
- `ZNOVEL_USER_DATA_DIR=%TEMP%/ZnovelDev` is used in development to avoid cache/userData permission failures.
- Preload must remain CommonJS. Do not replace `apps/desktop/src/preload/index.cjs` with ESM unless Electron loading is changed and tested.
- The Vite renderer config uses `base: "./"` so packaged/file-based loading can find assets.

If a blank window returns, first check:

1. Electron version is still `36.9.5`.
2. `apps/desktop/src/preload/index.cjs` exists and is the preload target.
3. `apps/desktop/vite.config.ts` still has `base: "./"`.
4. Renderer logs from `webContents.on("console-message")` in `apps/desktop/src/main/index.ts`.

## Data And Secrets

- Runtime DB target is `znovel.sqlite` under Electron `userData`.
- In dev, `userData` is redirected to `%TEMP%/ZnovelDev`.
- If SQLite file opening fails, the app logs the failure and falls back to an in-memory database so the UI can still boot.
- API keys are saved through Electron `safeStorage` via `apps/desktop/src/main/secure-store.ts`.
- Phase 1 added dev-time schema compatibility in `packages/db/src/database.ts`: missing `projects` / `chapters` columns are added with `ALTER TABLE`, and existing chapter markdown is backfilled into draft/accepted fields where possible.

## Product Behavior

Current UI after the Phase 2 Step generation pass:

- Left: projects and chapters
- Center: Markdown writing/editor area
- Right: preflight, model entry, project system panel, Step generation panel, legacy AI agent run panel, story assets, memory list
- Story assets currently include characters, world items, outlines, and foreshadows.
- Browser-only preview is supported through `apps/desktop/src/renderer/browser-preview-api.ts`, which provides a `localStorage` fallback for `window.znovel` when Electron preload is absent. Do not use this path for real persistence.
- Model configuration is no longer an inline right-panel form. The right panel opens a separate Chinese “服务商管理” flow: provider list -> provider detail. It supports grouped provider cards, custom OpenAI-compatible services, and `/models` lookup through `settings:listModels`.

- Phase 2 added a four-step generation panel: generate architecture/settings, generate directory, generate chapter draft, finalize and update memory. Draft generation writes `Chapter.draftMarkdown`; only finalize writes `acceptedMarkdown` / `markdown` and creates memories.
- User-facing `StoryBible` copy should be rendered as “故事设定集”, not the literal “故事圣经”.

Default writing behavior:

- The mock-agent checkbox is enabled by default in the right panel.
- The mock path lets both the Phase 2 Step flow and the legacy Planner/Writer/Reviewer/Archivist loop run without a real API key.
- Live model calls use OpenAI-compatible `/chat/completions` with `baseURL`, `model`, and `apiKey`.

Near-term implementation priorities from `PLAN.md`:

1. Phase 3: build visual workbench improvements around dashboard, chapter editor, story assets, model routing, and knowledge search.
2. Keep the Phase 2 Step flow stable while expanding UI: shared types -> DB repository -> IPC/preload -> renderer state.
3. Add SQLite FTS knowledge search before embedding/vector search.
4. Add a conversation-style manager that calls controlled internal tools.

## Current Data Concepts

Existing or recently added domain concepts:

- Project
- Chapter
- CharacterProfile
- WorldItem
- OutlineItem
- Foreshadow
- MemoryEntry
- AgentRun
- OpenAICompatibleConfig
- GenerationConfig
- StoryBible
- KnowledgeDocument
- ConversationMessage
- GenerationStepRun
- draft vs accepted chapter content through `Chapter.draftMarkdown` / `Chapter.acceptedMarkdown`
- structured review notes through `Chapter.reviewNotes`
- four Step result shapes in `@znovel/shared`: `ArchitectureGenerationResult`, `DirectoryGenerationResult`, `ChapterDraftGenerationResult`, `FinalizeChapterResult`

Likely upcoming concepts from `PLAN.md`:

- KnowledgeChunk with SQLite FTS5 search
- Tool run records for conversation manager actions

When changing persisted data, keep shared TypeScript types, schema, repository tests, IPC/preload API, and renderer state in sync.

## Git Notes

Local commits so far:

- `08b4c67` Initial Znovel desktop MVP
- `75464e7` Fix desktop renderer asset loading
- `d5da270` Fix Electron startup compatibility

Remote configured:

```text
origin https://github.com/Killuazyt/Znovel.git
```

Push previously failed because the GitHub repository did not exist or was not accessible.

The worktree may already contain uncommitted changes from prior implementation passes. Check `git status --short` before editing and avoid reverting unrelated files.
