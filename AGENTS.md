# AGENTS.md

## Project Snapshot

Znovel is a local-first desktop novel writing app in `D:\Project\novel\Znovel`.
It is a clean-room implementation inspired by reference projects, but source code from GPL/AGPL references must not be copied into this repo.

The MVP stack is:

- Electron desktop shell
- React + TypeScript renderer
- SQLite data layer through Node 24 `node:sqlite`
- OpenAI-compatible LLM client
- Four-agent writing loop: Planner, Writer, Reviewer, Archivist

## Important Paths

- `apps/desktop`: Electron main process, preload bridge, React renderer
- `packages/shared`: shared domain types and validation helpers
- `packages/db`: SQLite schema and repository layer
- `packages/core`: OpenAI-compatible client, mock client, prompt builders, agent pipeline
- `apps/desktop/src/preload/index.cjs`: CommonJS preload bridge used by Electron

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

## Product Behavior

Current UI:

- Left: projects and chapters
- Center: Markdown writing/editor area
- Right: model config, AI agent run panel, memory list

Default writing behavior:

- The mock-agent checkbox is enabled by default in the right panel.
- The mock path lets the Planner/Writer/Reviewer/Archivist loop run without a real API key.
- Live model calls use OpenAI-compatible `/chat/completions` with `baseURL`, `model`, and `apiKey`.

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
