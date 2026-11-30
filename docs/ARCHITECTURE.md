# DevForge Architecture

DevForge is a **local-first, offline-ready developer workbench** (DevToys / IT-Tools style) built with **Vite + React 19 + TypeScript + Tailwind CSS v4 + Vitest**. All core tools run 100% client-side with zero required network calls.

## 1. High-Level Directory Layout

```text
dev-forge/
├── AGENTS.md                   # Quick context anchor for multi-session work
├── docs/
│   ├── ARCHITECTURE.md         # System architecture & plugin contracts
│   ├── PLAN.md                 # Milestone checklist (M0–M7)
│   └── PROGRESS.md             # Checkpoint log & git SHA tracker
├── index.html                  # Color-scheme meta + FOUC-prevention script
├── src/
│   ├── main.tsx                # Entry point
│   ├── App.tsx                 # Wires plugin registry into AppShell
│   ├── index.css               # Tailwind v4 + light-dark() design tokens
│   ├── test/
│   │   └── setup.ts            # Testing Library matchers & jsdom polyfills
│   ├── core/
│   │   ├── types.ts            # ToolPlugin, Category, ClipboardMatch contracts
│   │   ├── registry.ts         # Plugin registry, fuzzy search, clipboard detection
│   │   ├── storage.ts          # LocalStorage persistence (favorites, recents, state)
│   │   ├── theme.ts            # System/Light/Dark manager synced with <meta name="color-scheme">
│   │   ├── components/
│   │   │   ├── AppShell.tsx        # Sidebar + TopBar + Workspace + Clipboard Banner
│   │   │   ├── Sidebar.tsx         # Collapsible category nav, favorites, recents
│   │   │   ├── CommandPalette.tsx  # Native <dialog closedby="any"> Cmd+K fuzzy search
│   │   │   ├── HomeDashboard.tsx   # Quick launch grid, favorites, smart paste box
│   │   │   └── CopyButton.tsx      # Shared clipboard copy button with feedback
│   │   └── __tests__/          # Core unit & integration tests
│   └── modules/
│       ├── index.ts            # Registers all enabled tool plugins
│       ├── json-tools/         # Module 1: JSON Workbench
│       ├── encoding-security/  # Module 2: JWT, Base64/URL, Hash, UUID/ULID
│       ├── regex-cron/         # Module 3: Regex Tester & Cron Parser
│       ├── time-color-text/    # Module 4: Timestamp, Color/Contrast, Diff/Case
│       └── ai-helper/          # Module 5: Optional BYOK AI Drawer + Offline Templates
└── package.json
```

## 2. Plugin Contract (`src/core/types.ts`)

Every developer tool registers as a self-contained `ToolPlugin`:

```ts
export type ToolCategoryId =
  | 'json'
  | 'encoding'
  | 'regex-cron'
  | 'time-color-text'
  | 'ai';

export interface ClipboardMatch {
  score: number;      // 0..100 confidence score
  reason: string;     // Short explanation shown in recommendation chip
}

export interface ToolComponentProps {
  initialInput?: string;
  onNavigateTool?: (toolId: string, payload?: string) => void;
}

export interface ToolPlugin {
  id: string;
  name: string;
  shortName?: string;
  description: string;
  category: ToolCategoryId;
  icon: ComponentType<{ className?: string }>;
  keywords: string[];
  detect?: (text: string) => ClipboardMatch | null;
  component: ComponentType<ToolComponentProps>;
}
```

### Design Invariants
1. **Pure Logic Isolation**: Every module puts deterministic algorithms in `engine.ts` (or focused `*Engine.ts` files). Engines must not import React or access `window`/`document` (except Web Crypto passed or guarded for browser/Node compatibility).
2. **File Size Discipline**: Keep every source file <= 300–400 lines. Break multi-tab tools into separate tab components and focused engine files.
3. **Smart Clipboard Detection**: When the user pastes text globally (outside an active input/textarea) or clicks "Paste from Clipboard", `detectClipboardTools(text)` evaluates every registered plugin's `detect(text)` and surfaces ranked suggestions sorted by `score` descending.
4. **Offline-First Guarantee**: No external CDN fonts/scripts, no telemetry, and all tools work completely offline. The optional AI Helper stores API configuration strictly in `localStorage` and degrades cleanly to built-in offline templates when unconfigured.

## 3. Modern Web Platform Standards

- **Theming (`color-scheme` + `light-dark()`)**:
  - `index.html` declares `<meta name="color-scheme" content="light dark">` followed by a tiny inline non-deferred script reading `localStorage` to prevent FOUC.
  - `:root` sets `color-scheme: light dark` and maps `<meta>` overrides via `:has(> head > meta[name="color-scheme"][content="dark"|"light"])`.
  - Color tokens define raw light/dark pairs with `@media (prefers-color-scheme: dark)` fallbacks and `@supports (color: light-dark(white, black))` progressive enhancement.
  - Multi-tab theme sync listens to `window` `storage` events without retroactively deleting pinned user preferences on OS scheme changes.
- **Accessible Modal Dialog (`Cmd+K` Command Palette)**:
  - Uses native `<dialog closedby="any">` opened via `showModal()` for top-layer stacking, focus trapping, and `Esc` handling, paired with a feature-detected `'closedBy' in HTMLDialogElement.prototype` click-outside fallback for Safari.

## 4. Visual Aesthetic Direction

- **Precision Developer Workbench**: High-contrast, low-glare slate/zinc surfaces with crisp 1px borders, warm orange-amber (`#ea580c` / `#fb923c`, matching `assets/icon.svg`) brand accent, monospace code editors (`ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`), subtle elevation, and zero visual clutter.
- Keyboard-first UX: `Cmd/Ctrl+K` for command palette, instant copy feedback, clear inline error badges with exact line/column numbers.

## 5. Multi-Surface Architecture (Phase 4: CLI + MCP + Electron Desktop)

All 5 tool modules isolate their deterministic algorithms in zero-DOM `*Engine.ts` files, enabling three first-class local surfaces powered by a single source of truth:

```text
Pure TS Engines (src/modules/*/*Engine.ts)
 ├── Web Workbench (Vite + React 19 + Tailwind v4 -> dist/)
 ├── AI-First CLI & MCP Server (src/cli/ -> dist-cli/devforge.mjs)
 │    ├── CLI runner (`devforge <cmd> --json`, stdin/file pipelines, `devforge tools --json`)
 │    └── Built-in MCP stdio server (`devforge mcp`, JSON-RPC 2.0 `tools/list` & `tools/call`)
 └── macOS Desktop App (electron/ -> dist-electron/{main,preload}.cjs -> release/DevForge*.dmg)
      ├── Isolated preload bridge (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`)
      ├── System light/dark sync (`nativeTheme` <-> `src/core/theme.ts`)
      ├── Menu bar Tray + global shortcut (`Cmd+Shift+D`) + smart clipboard auto-jump
      └── Ships bundled CLI/MCP executable inside `Contents/Resources/cli/devforge.mjs`
```

### CLI & MCP Contract
- **Structured JSON Envelope (`--json`)**:
  - Success (exit `0`): `{ "ok": true, "tool": "<id>", "data": ... }`
  - Tool/input error (exit `1`): `{ "ok": false, "tool": "<id>", "error": { "code": "...", "message": "...", "details"?: ... } }`
  - CLI usage error (exit `2`): same JSON error envelope on `stdout` when `--json` is passed anywhere before `--`.
- **Schema Single Source of Truth**: Every tool in `src/cli/catalog.ts` declares a JSON Schema (`inputSchema`) shared verbatim by `devforge tools --json`, `--schema`, argument validation, and MCP `tools/list` / `tools/call`.
- **MCP Stdio Isolation**: `devforge mcp` speaks newline-delimited JSON-RPC 2.0 on `stdin`/`stdout` with zero extraneous stdout logs.

### Electron Security Boundary
- Renderer runs with `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`.
- Preload (`electron/preload.ts`) exposes only a minimal typed API (`window.devforgeDesktop`) via `contextBridge` over allowlisted channels in `electron/channels.ts`.
- Navigation is locked to local `file://` (or `DEVFORGE_DEV_URL` in dev); external `http(s)://` links open via `shell.openExternal`, and `window.open` is denied.
