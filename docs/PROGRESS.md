# DevForge Progress Log

> Checkpoint log for seamless cross-session continuation.

## Current Status
- **Phase**: Phase 2 In Progress — **M3 Complete** -> Next: **M4 (Regex & Cron)**
- **Repository**: `https://github.com/velbentZ/dev-forge` (`origin/main`)
- **Verification Gate**: `npm run typecheck && npm test && npm run build` — **ALL GREEN**
- **Test Status**: 9 test files, 108 tests passing (Vitest + Testing Library)

## Completed Milestones
- [x] **M0: Project Scaffolding, Docs & GitHub Init** (`b93bd18`) — Vite 6 + React 19 + TypeScript + Tailwind CSS v4 + Vitest + Testing Library + `AGENTS.md` + `docs/{ARCHITECTURE,PLAN,PROGRESS}.md` + GitHub repo `velbentZ/dev-forge`.
- [x] **M1: Core Framework & Plugin Registry (`src/core/`)** (`b93bd18`) — `ToolRegistry`, fuzzy search (`searchTools`), clipboard auto-detection (`detectClipboardTools`), LocalStorage persistence (`favorites`, `recents`, `sidebar-collapsed`), `<meta name="color-scheme">` theme manager (`light-dark()` + cross-tab `storage` sync), `AppShell`, `Sidebar`, native `<dialog closedby="any">` `Cmd+K` `CommandPalette`, `HomeDashboard`, `CopyButton`.
- [x] **M2: Module 1 — JSON Workbench (`src/modules/json-tools/`)** (`edea0b6`) — Pure TS engines (`engine.ts`, `diffEngine.ts`, `jsonPathEngine.ts`, 75 unit tests via `gpt-6.2-sol`) + UI (`Component.tsx`, `FormatTab.tsx`, `DiffTab.tsx`, `JsonPathTab.tsx`, `Component.test.tsx`), registered in `src/modules/index.ts`.
- [x] **M3: Module 2 — Encoding & Security (`src/modules/encoding-security/`)** — Pure TS engines (`jwtEngine.ts`, `base64UrlEngine.ts`, `hashEngine.ts`, `idEngine.ts`) + UI (`JwtInspector.tsx`, `Base64UrlTool.tsx`, `HashGenerator.tsx`, `IdGenerator.tsx`) + unit & component tests (18 new tests), all 4 plugins registered in `src/modules/index.ts`.

## Key Conventions to Preserve
- **Plugin registration**: Export `ToolPlugin` from each module and append to `registeredPlugins` in `src/modules/index.ts`.
- **Strict logic/UI split**: Pure TS engines (`engine.ts` / `*Engine.ts`) have zero React/DOM dependencies; keep every file <= 300–400 lines.
- **Verification gate**: Run `npm run typecheck && npm test && npm run build` before every commit & push.
- **Model routing redline**:
  - Architecture / UI / orchestration: `antigravity` / `gemini-4-neon`
  - Complex parsers (Cron/Diff/JSONPath) / debugging / strict review: `codex` / `gpt-6.2-sol` (**ONLY `gpt-6.2-sol` under `codex`; never any other codex model!**)
  - Standard independent plugins / docs: `qwen` / `qwen4-max` or `antigravity` / `gemini-3.8-flash`
- **CSS tokens**: Always style with CSS variables from `src/index.css` (`--bg-canvas`, `--bg-surface`, `--bg-elevated`, `--bg-code`, `--text-primary`, `--text-secondary`, `--text-muted`, `--border-subtle`, `--border-strong`, `--accent`, `--accent-soft`, `--success`, `--warning`, `--danger`) so dark/light themes work automatically.

## Next Up (Phase 2)
1. **M3: Module 2 — Encoding & Security (`src/modules/encoding-security/`)**:
   - `jwt-inspector`: JWT Header & Payload decode + signature breakdown + `exp`/`nbf`/`iat` expiry status + clipboard auto-detect (`eyJ...`)
   - `base64-url`: UTF-8 safe Base64 (standard & URL-safe) + URL percent encode/decode & query parameter parser
   - `hash-generator`: Web Crypto API SHA-1 / SHA-256 / SHA-384 / SHA-512 + HMAC-SHA256 + hex/base64 + hash compare
   - `id-generator`: UUID v4, UUID v7, ULID batch generator
   - Unit + component tests, register in `src/modules/index.ts`, verify, commit & push.
2. **M4: Module 3 — Regex & Cron (`src/modules/regex-cron/`)**:
   - `regex-tester`: Live match highlighting, numbered & named capture groups table, flags (`g/i/m/s/u`), quick regex cheat sheet & presets
   - `cron-parser`: Pure-TS 5-field (+ optional 6-field) Cron parser, Chinese semantic description (中文语义解析), next 5–10 trigger times calculator (delegate pure engine to `codex` / `gpt-6.2-sol`!) + clipboard auto-detect
   - Unit + component tests, register in `src/modules/index.ts`, verify, commit & push.
3. After M3 & M4 are green and pushed, update `docs/PROGRESS.md` and launch **Phase 3 (`M5`, `M6`, `M7`)** via `t3_thread_launch`.
