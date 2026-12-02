做了一半，弃坑了，不会更新了
# Znovel

Znovel is a local-first desktop novel writing workbench built with Electron, React, TypeScript, and SQLite.

The MVP focuses on one complete writing loop:

1. Create a project.
2. Create and edit Markdown chapters.
3. Configure an OpenAI-compatible model endpoint.
4. Run a four-agent loop: Planner, Writer, Reviewer, Archivist.
5. Save the final chapter text, review trace, and extracted memory locally.

## Clean-Room Note

This project was designed after reading the feature shape of several public novel-writing tools, but it does not copy their source code. The initial codebase is an original implementation so the project can keep an independent license path.

## Requirements

- Node.js 24+
- pnpm 10+
- Git

On Windows PowerShell, use `pnpm.cmd` if script execution policy blocks `pnpm.ps1`.

## Development

```powershell
pnpm.cmd install
pnpm.cmd dev
```

Useful scripts:

```powershell
pnpm.cmd build
pnpm.cmd test
pnpm.cmd typecheck
pnpm.cmd lint
```

## Data Location

The desktop app stores the SQLite database in Electron's user data directory as `znovel.sqlite`.
Model API keys are encrypted with Electron `safeStorage` when available and are not written to `.env` or source files.

## Model Configuration

Znovel uses an OpenAI-compatible API shape:

- `baseURL`
- `model`
- `apiKey`

This works with OpenAI and other providers that expose compatible `/chat/completions` endpoints.
