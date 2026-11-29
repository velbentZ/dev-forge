# DevForge Implementation Plan

Each milestone is a self-contained vertical slice verified with:
`npm run typecheck && npm test && npm run build`
before committing and pushing to `velbentZ/dev-forge`.

## Phase 1 — Foundation, Core Shell & JSON Workbench

- [x] **M0: Project Scaffolding, Docs & GitHub Init**
  - Initialize Vite + React 19 + TypeScript + Tailwind CSS v4 + Vitest + Testing Library
  - Create `AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/PLAN.md`, `docs/PROGRESS.md`
  - Configure `index.html` (`<meta name="color-scheme">`, FOUC-prevention script), `src/index.css` (design tokens), `src/test/setup.ts`
  - Create & push GitHub repository `velbentZ/dev-forge`

- [x] **M1: Core Framework & Plugin Registry (`src/core/`)**
  - Plugin contract (`types.ts`), `ToolRegistry`, fuzzy search (`searchTools`), clipboard auto-detection (`detectClipboardTools`)
  - LocalStorage persistence (`storage.ts`: favorites, recent tools, sidebar collapsed state)
  - Theme manager (`theme.ts`: system/light/dark, `<meta name="color-scheme">`, cross-tab `storage` sync)
  - UI Shell (`AppShell.tsx`, `Sidebar.tsx`, `CommandPalette.tsx` with `Cmd+K` & `<dialog closedby="any">`, `HomeDashboard.tsx`, `CopyButton.tsx`)
  - Unit tests + React component/integration tests

- [x] **M2: Module 1 — JSON Workbench (`src/modules/json-tools/`)**
  - Pure engines:
    - `engine.ts`: JSON format (2/4 spaces/tab), minify, recursive key sorting (asc/desc), syntax error line/column + snippet locator
    - `diffEngine.ts`: Structural JSON diff (added, removed, changed, unchanged with JSON path keys & summary stats)
    - `jsonPathEngine.ts`: Pure-TS JSONPath query evaluator (`$`, `.prop`, `['prop']`, `[idx]`, `[start:end]`, `[*]`, `..prop`, filter expressions `[?(@.key == val)]`)
  - UI components: `Component.tsx`, `FormatTab.tsx`, `DiffTab.tsx`, `JsonPathTab.tsx`
  - Clipboard auto-detector for JSON objects/arrays
  - Comprehensive engine unit tests + component tests

## Phase 2 — Encoding/Security & Regex/Cron

- [x] **M3: Module 2 — Encoding & Security (`src/modules/encoding-security/`)**
  - `jwt-inspector`: Header & Payload decode, algorithm/claims view, `exp`/`nbf`/`iat` human-readable status & expiry check, clipboard auto-detect
  - `base64-url`: UTF-8 safe Base64 (standard & URL-safe) encode/decode + URL percent encode/decode & query parameter inspector
  - `hash-generator`: Web Crypto API SHA-1 / SHA-256 / SHA-384 / SHA-512 + HMAC-SHA256, Hex/Base64 output, hash comparison matcher
  - `id-generator`: UUID v4, UUID v7 (monotonic timestamp), ULID batch generator (1–100) with formatting options
  - Unit tests + component tests

- [x] **M4: Module 3 — Regex & Cron (`src/modules/regex-cron/`)**
  - `regex-tester`: Live match highlight segments, capture groups & named groups table, flags (`g/i/m/s/u`), quick regex cheat sheet & presets
  - `cron-parser`: Pure-TS Cron parser (5-field standard + optional 6-field with seconds), Chinese semantic explanation (中文语义解析), next 5–10 trigger timestamps calculator, clipboard auto-detect
  - Unit tests + component tests

## Phase 3 — Time/Color/Text, AI Helper & Final Release

- [x] **M5: Module 4 — Time, Color & Text (`src/modules/time-color-text/`)**
  - `timestamp-converter`: Unix seconds/ms <-> ISO 8601 / RFC 2822 / multi-timezone converter + live clock + clipboard auto-detect
  - `color-converter`: HEX / RGB / HSL bidirectional converter, swatch preview, WCAG 2.1 AA/AAA contrast ratio checker, clipboard auto-detect
  - `text-diff-case`: Line-level text diff viewer + naming convention converter (`camelCase`, `PascalCase`, `snake_case`, `SCREAMING_SNAKE_CASE`, `kebab-case`, `dot.case`, `Title Case`)
  - Unit tests + component tests

- [x] **M6: Module 5 — Optional AI Helper Sidebar (`src/modules/ai-helper/`)**
  - Docked/slide-over AI Helper panel (`Cmd+Shift+A` / header button)
  - Local-only BYOK OpenAI-compatible API settings (`baseUrl`, `apiKey`, `model` in `localStorage`)
  - Task modes: Generate Regex, Generate Cron, Generate SQL, Generate Mock JSON
  - 100% offline template fallback engine when unconfigured or network unavailable + one-click send to relevant DevForge tool
  - Unit tests + component tests

- [x] **M7: Final Verification, Cross-Module Polish & README**
  - Full codebase review & audit (file sizes, accessibility, keyboard navigation, dark/light contrast, offline behavior)
  - Complete `README.md` (features overview, screenshots/structure, quickstart, testing, architecture)
  - Final verification gate & push to `velbentZ/dev-forge`
