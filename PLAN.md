# PLAN.md - Znovel 整体实现路线

## Summary

Znovel 的目标定位为“本地桌面优先的 AI 长篇小说创作工作台”：保留 Electron + React + TypeScript + SQLite 的轻量本地架构，吸收 4 个参考项目的优点，但不复制其源码或提示词。

核心取舍：

- 吸收 `MuMuAINovel` / `inkos` 的可视化可操作性：作品、角色、世界观、大纲、章节、伏笔、记忆都可在 UI 中管理。
- 吸收 `AI_NovelGenerator` 的简单 Step 流程：配置模型后，按“设定 -> 目录 -> 章节 -> 定稿/记忆更新”生成。
- 吸收 `webnovel-writer` 的对话式管理器思想：用户可以用自然语言要求系统创建、修改、审稿、补设定。
- 知识库第一版采用 SQLite FTS 轻量检索，后续再增强 embedding 向量检索。
- 第一目标是可日用 MVP，而不是一开始做成多人 Web 服务或复杂插件平台。

## Implementation Roadmap

### Phase 0 - 稳定当前基础

目标：把已有改动整理成可靠基线，避免后续越改越乱。

交付物：

- 修复并统一所有乱码中文文案。
- 清理当前 renderer 单文件过大的问题，将 UI 拆成 `Sidebar`、`EditorPane`、`AgentPane`、`StoryAssetsPanel`、`PreflightPanel`。
- 建立统一 IPC 命名规则：`domain:action`，例如 `projects:list`、`chapters:create`。
- 保持 `pnpm.cmd typecheck`、`pnpm.cmd test`、`pnpm.cmd build` 全部通过。

验收标准：

- App 能启动。
- 可创建作品、章节、角色、设定、大纲、伏笔。
- 模拟 Agent 可生成章节并写入记忆。
- README 中的开发命令仍准确。

### Phase 1 - 数据模型与项目框架（已完成）

目标：把 Znovel 从“章节编辑器”升级为“小说项目系统”。

完成记录：

- 状态：已完成，作为 Phase 2 的前置基础。
- 完成方式：先扩展 `packages/shared` 的领域类型，再同步扩展 `packages/db` 的 SQLite schema、开发期兼容迁移、repository CRUD；随后补齐 Electron main IPC、preload API、renderer 状态加载与浏览器预览 fallback。
- 验证方式：新增 repository 单元测试覆盖 Phase 1 新实体与章节草稿/定稿字段；保留并通过 `pnpm.cmd typecheck`、`pnpm.cmd test`、`pnpm.cmd build`。

新增/调整类型：

- [x] `Project` 增加：`genre`、`targetChapters`、`targetWordsPerChapter`、`status`。
- [x] 新增 `GenerationConfig`：OpenAI-compatible LLM 配置、模型用途、温度、max tokens。
- [x] 新增 `StoryBible`：核心种子、世界观、角色动力、三幕/卷级结构。
- [x] 新增 `KnowledgeDocument`：标题、来源、内容、分段状态、创建时间。
- [x] 新增 `ConversationMessage`：对话式管理器历史。
- [x] `Chapter` 增加：`draftMarkdown`、`acceptedMarkdown`、`reviewNotes`、`generationStatus`。

数据库：

- [x] 在 SQLite schema 中补齐 `generation_configs`、`story_bibles`、`knowledge_documents`、`conversation_messages`，并补齐 `projects` / `chapters` 新字段。
- [x] 增加开发期兼容迁移：旧库缺列时通过 `ALTER TABLE` 补字段，并把旧 `chapters.markdown` 回填到草稿/定稿相关字段。
- [x] 所有新增仓储方法都有单元测试覆盖。
- [x] 新增 IPC / preload 通道：`storyBible:*`、`generationConfigs:*`、`knowledgeDocuments:*`、`conversation:*`，并保持已有 `projects:*`、`chapters:*` 数据流一致。
- [x] 浏览器预览模式新增 `localStorage` fallback API，方便在非 Electron 环境中做 UI 标注；Electron 环境仍使用真实 IPC + SQLite。

验收标准：

- [x] 空项目、新项目、已有项目都能正常打开。
- [x] 数据能完整持久化到 SQLite。
- [x] 类型、数据库、IPC、UI 数据流一致。
- [x] 模型配置入口改为独立“服务商管理 -> 服务商详情配置”页面，支持多服务商、分组、搜索、自定义 OpenAI-compatible 服务、查询 `/models`。

### Phase 2 - AI_NovelGenerator 式 Step 生成流程（已完成）

目标：让用户“配置好 API 和小说参数后，很简单就能生成”。

实现 4 个主流程按钮：

1. `生成设定`
   - 输入：主题、类型、目标章节数、单章字数、用户补充要求。
   - 输出：核心种子、角色动力、世界观、总体剧情结构。
   - 写入 StoryBible、角色、世界设定。

2. `生成目录`
   - 输入：StoryBible、目标章节数。
   - 输出：章节列表、大纲、每章定位、悬念/伏笔提示。
   - 写入 chapters/outlines/foreshadows。

3. `生成章节`
   - 输入：当前章节、大纲、最近章节摘要、角色状态、世界规则、知识库检索结果、用户本章要求。
   - 输出：章节草稿。
   - 写入 `draftMarkdown`，不直接覆盖定稿。

4. `定稿并更新记忆`
   - 输入：章节草稿、审稿意见、用户确认。
   - 输出：定稿章节、章节摘要、角色状态、伏笔变化、记忆条目。
   - 写入 `acceptedMarkdown`、`memories`、`foreshadows`。

验收标准：

- 用户只填模型配置、主题、类型、章节数、单章字数，即可跑完整 Step1-4。
- 每一步可单独重跑。
- 每一步失败时保留已有结果，不清空项目。
- UI 显示当前流程状态、失败原因、可重试入口。

完成记录：

- 状态：已完成，作为 Phase 3 可视化工作台和后续知识库/对话管理器的生成基础。
- 参考方式：仅借鉴 `AI_NovelGenerator` 的四步流程入口、`MuMuAINovel` 的资产/伏笔/记忆管理边界、`inkos` 的服务商配置优先形态、`webnovel-writer` 的“写后提交 -> 更新记忆/read model”思路；未复制参考项目源码、提示词或 UI 文案。
- 类型与数据：在 `packages/shared` 新增 `GenerationStepKind`、`GenerationStepStatus`、`GenerationStepRun` 以及四类 Step 结果类型；在 `packages/db` 新增 `generation_step_runs`，记录 step、状态、模型、输入摘要、输出摘要、错误和时间戳。
- 核心逻辑：在 `packages/core/src/steps.ts` 新增 `generateArchitecture`、`generateDirectory`、`generateChapterDraft`、`finalizeChapterMemory` 四个独立 Step runner；`MockLLMClient` 支持 Step1-4，便于无 API key 验收。
- 写入方式：由 `apps/desktop/src/main/service.ts` 负责读取项目上下文、调用 Step runner、通过 repository 写入；生成设定写入故事设定集/角色/世界项，生成目录写入章节/大纲/伏笔，生成章节只写 `draftMarkdown`，定稿步骤才写 `acceptedMarkdown` / `markdown`、章节摘要、记忆和伏笔状态。
- UI 与接口：新增 `generationSteps:*` IPC/preload/browser-preview API；右侧面板新增“Step 生成”四步按钮，展示最近运行状态和失败原因，章节编辑区以草稿为主并明确区分草稿/定稿。
- 验证方式：新增 core mock Step 链路测试、repository Step run 测试；已通过 `pnpm.cmd typecheck`、`pnpm.cmd test`、`pnpm.cmd build`。

### Phase 3 - 可视化工作台

目标：让项目像真正的创作软件，而不是调试面板。

主要界面：

- 首页/项目列表：创建、打开、最近编辑、项目状态。
- 项目仪表盘：章节进度、字数、伏笔待回收、角色数量、知识库数量。
- 章节编辑器：左侧章节树，中间 Markdown 编辑，右侧上下文/审稿/记忆。
- 创作资料页：角色、组织、世界设定、道具、地点、规则。
- 大纲页：卷、大纲、章节卡片、拖拽排序后续再做。
- 伏笔页：待回收、已回收、关联章节。
- 模型配置页：多个 LLM 配置，选择生成/审稿/总结使用哪个模型。

验收标准：

- 所有核心数据都能通过表单新增、查看、编辑。
- 不再依赖 `prompt()` 完成主要操作。
- 重要动作都有保存状态或错误提示。
- 页面布局适合长时间写作，不做花哨营销式界面。

### Phase 4 - 对话式管理器

目标：吸收 `webnovel-writer` 的优势，让用户可以“聊天式管理项目”。

第一版能力：

- 用户输入自然语言，例如：
  - “帮我补三个反派角色”
  - “检查第 3 章和世界观有没有冲突”
  - “把女主的动机改得更强”
  - “根据当前设定生成第 5 章”
- 系统先解析意图，再调用内部工具。
- 每次执行前显示将要执行的动作摘要。
- 高风险动作，例如覆盖章节、批量修改设定，需要用户确认。

内部工具接口：

- `createCharacter`
- `updateWorldItem`
- `createOutline`
- `runArchitectureGeneration`
- `runChapterGeneration`
- `reviewChapter`
- `queryKnowledge`
- `summarizeProjectState`

验收标准：

- 对话管理器能完成至少 8 类常用操作。
- 对话记录持久化。
- 工具调用结果可追踪。
- 不让 LLM 直接写数据库，只能通过受控工具写入。

### Phase 5 - SQLite FTS 知识库

目标：先做稳定可用的本地知识库，不急着引入 embedding 复杂度。

实现：

- 支持导入 `.txt`、`.md` 文件。
- 自动分段，写入 `KnowledgeDocument` 与 `KnowledgeChunk`。
- 使用 SQLite FTS5 做全文检索。
- 章节生成前根据章节标题、大纲、角色、用户要求检索相关片段。
- 检索结果进入上下文面板，用户能看到“本章引用了哪些知识”。

验收标准：

- 可导入资料文件。
- 可搜索知识库。
- 生成章节时自动注入相关知识。
- 没有知识库或无匹配结果时，生成流程不失败。

### Phase 6 - 审稿、连续性与记忆治理

目标：从“能生成”升级到“能连续写长篇”。

实现：

- 审稿维度固定为：设定一致性、人物动机、时间线、伏笔、节奏、重复表达、读者钩子。
- 记忆分为：章节摘要、角色状态、世界规则、伏笔、风格、作者备注。
- 定稿后自动生成记忆更新建议。
- UI 中显示“建议写入记忆”，用户可接受/拒绝。
- 伏笔支持关联章节和状态变更。

验收标准：

- 审稿结果结构化展示。
- 定稿后记忆自动更新但允许用户确认。
- 后续章节生成能读取最近章节、长期记忆、知识库。
- 至少覆盖“角色已知信息冲突”“伏笔未回收”“设定规则冲突”三类检查。

### Phase 7 - 导入、导出、备份

目标：让项目可迁移、可恢复、可交付。

实现：

- 导出单章 Markdown。
- 导出全书 Markdown/TXT。
- 导出项目包 `.znovel`，包含 SQLite 数据和知识库文件。
- 导入 `.znovel` 项目包。
- 支持从纯文本章节导入并自动拆章。
- 支持备份到本地目录；WebDAV 只作为后续增强，不进第一版。

验收标准：

- 用户可以完整备份项目。
- 换机器后可以导入继续写。
- 导出的全书章节顺序正确。
- 导入失败不破坏已有项目。

### Phase 8 - 打包与日用质量

目标：形成可长期使用的桌面软件。

实现：

- Windows 开发启动稳定。
- 增加 Electron 打包配置。
- 增加错误日志页面或日志文件入口。
- 增加空状态、新手引导、配置检查。
- README 更新为真实使用说明。
- `PLAN.md` 随阶段推进持续维护。

验收标准：

- 能生成 Windows 可运行包。
- 新用户按 README 能启动、配置、生成第一章。
- 关键失败有可读错误信息。
- 所有阶段性功能有基本测试覆盖。

## Public Interfaces / Types

需要新增或稳定的接口：

- `projects`: create/list/update/getDashboard
- `chapters`: create/list/update/generateDraft/accept/export
- `storyBible`: get/update/generate
- `assets`: characters/worldItems/outlines/foreshadows CRUD
- `knowledge`: importFile/list/search/delete
- `conversation`: send/list/toolRuns
- `settings`: model configs CRUD、active model routing

模型配置默认规则：

- 第一版只要求 OpenAI-compatible chat completions。
- 多模型配置从 `AI_NovelGenerator` 借鉴：生成、设定、目录、审稿可选择不同配置。
- API Key 继续使用 Electron secure storage，不写入源码或普通设置表。

## Test Plan

每个阶段必须保留：

- `pnpm.cmd typecheck`
- `pnpm.cmd test`
- `pnpm.cmd build`

新增测试重点：

- 数据库 schema 与 repository CRUD。
- Step1-4 生成流程使用 mock LLM 跑通。
- 章节定稿后写入摘要、记忆、伏笔状态。
- 知识库导入、分段、FTS 搜索。
- 对话管理器意图解析后只调用允许的内部工具。
- 导入/导出项目包不会丢章节、设定、记忆。

手动验收场景：

- 从零创建一本 20 章小说，生成设定、目录、第 1 章，定稿。
- 导入一份世界观资料，生成第 2 章时能引用知识库。
- 用对话管理器新增角色并修改大纲。
- 导出全书 Markdown。
- 关闭 App 后重新打开，所有数据仍存在。

## Phase 6 Completion Note

- Status: implemented as a controlled review and memory-governance pass.
- Finalize now stores structured seven-dimension review data on the chapter and creates pending memory suggestions instead of writing long-term memories directly.
- Users can accept or reject memory suggestions; only accepted suggestions create `MemoryEntry` records.
- Foreshadow recommendations are shown as confirmable resolve/reinforce actions instead of being applied automatically.
- Verification completed for this pass: `pnpm.cmd typecheck`, `pnpm.cmd test`, and `pnpm.cmd build`.

## Phase 7 Completion Note

- Status: implemented as local import, export, and backup tooling.
- Added single-chapter Markdown export that uses accepted/draft/current chapter content instead of only the legacy markdown field.
- Added full-book Markdown/TXT export in chapter order.
- Added `.znovel` project package export/import. Import validates the package first, writes in a transaction, remaps IDs, and creates a new project rather than overwriting existing work.
- Added plain text / Markdown manuscript import that splits by common Chinese and English chapter headings and appends chapters to the current project.
- Added local backup directory export that writes `.znovel`, `.md`, and `.txt` files together.
- Added a renderer Import/Export page plus a home-page `.znovel` import entry for empty-database recovery.
- Verification completed for this pass: `pnpm.cmd typecheck`, `pnpm.cmd test`, and `pnpm.cmd build`.

## Assumptions

- 项目继续走本地桌面优先，不引入 Web 后端、账号系统、多人协作。
- 第一版知识库使用 SQLite FTS，不直接上 embedding 向量库。
- 参考项目只借鉴功能形态和产品思路，不复制 GPL/AGPL 项目的源码、提示词或文档内容。
- 第一目标是可日用 MVP：稳定生成、可视化管理、可编辑、可导出，比“全自动写完整本书”优先级更高。
- `PLAN.md` 采用“阶段 + 任务清单 + 验收标准”的颗粒度，并在每完成一个阶段后更新下一阶段细节。
