# DevForge — Agent Workspace Guide

Concise map for resuming work across sessions without re-scanning the repository.

## Quick Commands
- **Dev server (Web)**: `npm run dev`
- **Typecheck**: `npm run typecheck` (`tsc -p tsconfig.app.json --noEmit && tsc -p tsconfig.node.json --noEmit`)
- **Test suite**: `npm test` (`vitest run`)
- **Production build (Web)**: `npm run build` (`tsc -b && vite build`)
- **CLI & MCP build**: `npm run cli:build` (`dist-cli/devforge.mjs`)
- **Desktop dev (Electron)**: `npm run desktop:dev`
- **Desktop build (Electron bundles)**: `npm run desktop:build`
- **macOS `.app` / `.dmg` package**: `npm run desktop:pack` (outputs in `release/`)
- **Full verification gate** (run after every milestone): `npm run typecheck && npm test && npm run desktop:build`

## Architecture Map
- `docs/ARCHITECTURE.md` — Plugin contract, theming, CLI/MCP contract, Electron security boundary
- `docs/PLAN.md` — Milestone-by-milestone checklist (M0–M11)
- `docs/PROGRESS.md` — Live checkpoint log (commit SHAs, completed modules, next handoff target)
- `src/core/` — App shell, plugin registry, fuzzy search, clipboard auto-detect, theme manager, desktop bridge (`desktop.ts`), LocalStorage persistence, `Cmd+K` command palette
- `src/cli/` — AI-first `devforge` CLI (`catalog.ts`, `argParser.ts`, `runner.ts`, `handlers/*`) + built-in MCP stdio server (`mcp/server.ts`)
- `electron/` — macOS Electron shell (`main.ts`, `preload.ts`, `tray.ts`, `menu.ts`, `windowState.ts`, `channels.ts`)
- `src/modules/json-tools/` — Module 1: JSON Workbench (format/minify/sort/error locator, structural diff, JSONPath)
- `src/modules/encoding-security/` — Module 2: JWT Inspector, Base64/URL, Web Crypto Hash/HMAC, UUID/ULID
- `src/modules/regex-cron/` — Module 3: Regex Tester + Cheat Sheet, Cron Chinese Parser & Schedule Calculator
- `src/modules/time-color-text/` — Module 4: Timestamp/Timezone, Color/WCAG Contrast, Line Diff & Case Converter
- `src/modules/ai-helper/` — Module 5: Optional BYOK OpenAI-compatible AI sidebar + offline template fallback
- `src/modules/index.ts` — Central static plugin registration entry point

## Hard Engineering Rules
1. **Strict logic/UI split**: Pure TypeScript engines (`engine.ts` / `*Engine.ts`) have zero React/DOM dependencies; UI lives in `Component.tsx` + focused sub-components.
2. **Small files**: Keep every file <= 300–400 lines. Split before growing large.
3. **Verify every single module**: Unit tests + component tests + `npm run typecheck && npm test && npm run build` green before `git commit` & `git push`.
4. **Context hygiene**: Complete 2–3 milestones per session, update `docs/PROGRESS.md`, push to `origin/main`, then launch a continuation thread via `t3_thread_launch` (`projectId: "1674e5c6-c4b2-415b-ab21-5e2cb505b8e7"`, `workspaceStrategy: { type: "root" }`, `runtimeMode: "full-access"`).
5. **Model routing redline**:
   - Architecture / UI / orchestration: `antigravity` / `gemini-4-neon`
   - Complex parsers (Cron/Diff/JSONPath) / debugging / strict review: `codex` / `gpt-6.2-sol` (**ONLY `gpt-6.2-sol` under `codex`; never any other codex model!**)
   - Standard independent plugins / docs: `qwen` / `qwen4-max` or `antigravity` / `gemini-3.8-flash`
6. **GitHub remote**: `velbentZ/dev-forge` (`origin/main`).
