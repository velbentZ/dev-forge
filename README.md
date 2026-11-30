<img src="assets/icon.svg" width="64" height="64" alt="DevForge">

# DevForge

> 本地优先（local-first）、100% 离线可用的全能开发者瑞士军刀。

DevForge 灵感源自 [DevToys](https://devtoys.app) 与 [IT-Tools](https://it-tools.tech)，把日常开发中高频使用的编解码、格式化、校验、转换与生成工具，聚合成一个开箱即用的浏览器工作台。项目基于 **Vite 6 + React 19 + TypeScript + Tailwind CSS v4 + Vitest** 构建，所有核心工具完全在客户端运行——**零遥测、零强制外网依赖**，打开即用，断网也能照常工作。

`Vite 6` · `React 19` · `TypeScript 5.8` · `Tailwind CSS v4` · `Vitest 3` · `Electron` · `CLI & MCP`

**5 大模块 · 11 个工作台插件 · 本地 macOS 桌面应用（`.app`/`.dmg`） · AI 友好 CLI（`devforge`） · 内置 MCP Server（`devforge mcp`）**

---

## 核心功能矩阵（5 大模块 · 11 个内置插件）

| 模块 | 插件 ID | 名称 | 核心能力 |
| --- | --- | --- | --- |
| 1 · JSON 工作台 | `json-workbench` | JSON 工作台 | 格式化 / 压缩 / 键排序 / 错误定位 / 结构化 Diff / JSONPath |
| 2 · 编解码与安全 | `jwt-inspector` | JWT 解析器 | Header / Payload 解码、声明与时效检查 |
| 2 · 编解码与安全 | `base64-url` | Base64 / URL 编解码 | UTF-8 安全 Base64 + URL 编解码与 Query 透视 |
| 2 · 编解码与安全 | `hash-generator` | Hash & HMAC 摘要 | SHA-1/256/384/512 + HMAC-SHA256、比对校验 |
| 2 · 编解码与安全 | `id-generator` | UUID / ULID 生成器 | UUID v4 / v7 / ULID 批量生成（1–100） |
| 3 · 正则与 Cron | `regex-tester` | 正则表达式测试器 | 实时高亮、捕获组表格、标志位、预设速查 |
| 3 · 正则与 Cron | `cron-parser` | Cron 表达式解析器 | 5/6 段式 + 宏、中文语义、未来触发时间 |
| 4 · 时间、颜色与文本 | `timestamp-converter` | 时间戳与多时区转换 | Unix s/ms ↔ ISO 8601 / RFC 2822 / 多时区 |
| 4 · 时间、颜色与文本 | `color-converter` | 颜色转换与对比度 | HEX / RGB / HSL + WCAG 2.1 对比度检查 |
| 4 · 时间、颜色与文本 | `text-diff-case` | 文本 Diff 与命名转换 | LCS 行级 Diff + 7 种命名风格互转 |
| 5 · AI 助手 | `ai-helper` | AI 辅助生成器 | BYOK + 离线模板，生成 Regex / Cron / SQL / Mock JSON |

### 模块 1 — JSON 工作台（`json-workbench`）

- **格式化 / 压缩 / 递归键排序**：支持升序与降序，递归处理嵌套对象与数组。
- **语法错误精准定位**：给出行列号并附 `^` 指示快照，快速锁定问题字符。
- **结构化 Diff 对比**：左右两栏逐节点比对，高亮新增 / 删除 / 修改。
- **纯 TS JSONPath 查询引擎**：支持通配符 `*`、递归下降 `..`、切片 `[start:end]` 与过滤器表达式 `?(@.price > 10)`。
- **剪贴板自动识别**：粘贴 JSON 文本时自动推荐本工具并带入数据。

### 模块 2 — 编解码与安全

**`jwt-inspector` — JWT 解析器**

- Header / Payload 解码与声明（claims）检查。
- `exp` / `nbf` / `iat` 有效期计算与人类可读状态（有效 / 已过期 / 尚未生效 / 无过期时间）。
- 展示 Signature 段内容（仅解码 inspection，不做密码学验签）。
- 剪贴板自动识别。

**`base64-url` — Base64 / URL 编解码**

- UTF-8 安全的 Base64 编解码，支持标准与 URL-Safe 字母表（URL-Safe 可选去除 padding）。
- URL 百分比编解码与 Query 参数透视表。

**`hash-generator` — Hash & HMAC 摘要**

- 基于 Web Crypto API 计算 SHA-1 / SHA-256 / SHA-384 / SHA-512。
- HMAC-SHA256（自定义密钥）。
- Hex / Base64 输出，支持摘要比对校验与剪贴板摘要自动识别。

**`id-generator` — UUID / ULID 生成器**

- UUID v4、UUID v7（单调递增时间戳）与 26 位 ULID。
- 批量生成 1–100 个，支持大小写与连字符格式，并内置 UUID / ULID 解析检视与剪贴板自动识别。

### 模块 3 — 正则与 Cron

**`regex-tester` — 正则表达式测试器**

- 实时高亮匹配结果。
- 编号与命名捕获组表格。
- 标志位切换：`g` / `i` / `m` / `s` / `u`。
- 常用正则预设与速查表。

**`cron-parser` — Cron 表达式解析器**

- 纯 TS 解析 5 / 6 段式（含秒）表达式与常见宏：`@daily` / `@hourly` / `@weekly` / `@monthly` / `@yearly` / `@annually` / `@midnight`。
- 中文语义解释，逐字段拆解。
- 计算未来 5 / 10 / 20 次触发时间。
- 剪贴板自动识别。

### 模块 4 — 时间、颜色与文本

**`timestamp-converter` — 时间戳与多时区转换**

- Unix 秒 / 毫秒 ↔ ISO 8601 / RFC 2822 / 多时区双向转换。
- 实时时钟，可暂停 / 一键抓取当前时间戳。
- 剪贴板自动识别。

**`color-converter` — 颜色转换与对比度**

- HEX（3 / 4 / 6 / 8 位）↔ RGB ↔ HSL 双向同步，附色块预览。
- WCAG 2.1 AA / AAA 对比度检查器：正文（≥4.5 / ≥7.0）与大字（≥3.0 / ≥4.5）达标徽章。
- 前景 / 背景一键互换。
- 剪贴板自动识别。

**`text-diff-case` — 文本 Diff 与命名转换**

- 纯 TS LCS 行级文本 Diff，支持忽略空白 / 忽略大小写 / Unified Diff 导出。
- 7 种命名风格批量互转：`camelCase` / `PascalCase` / `snake_case` / `SCREAMING_SNAKE_CASE` / `kebab-case` / `dot.case` / `Title Case`。

### 模块 5 — 可选 AI 助手侧边栏（`ai-helper`）

- 顶栏按钮与 `Cmd/Ctrl + Shift + A` 呼出右侧停靠侧边栏，同时支持独立工具页。
- 四大模式：生成 **Regex / Cron / SQL / Mock JSON**，并一键发送到对应工具（Regex → 正则测试器、Cron → Cron 解析器、Mock JSON → JSON 工作台、SQL → 文本 Diff）。
- **100% 离线模板回退引擎**：未配置 API、断网或请求失败时，自动无缝回退到内置离线模板，四大模式始终可用。

---

## 工作台体验亮点

- **插件化注册架构**（`ToolRegistry`）+ **模糊搜索命令面板**（`Cmd/Ctrl + K`）：基于原生 `<dialog closedby="any">`，并为不支持的浏览器（如 Safari）提供点击外部关闭回退。
- **全局智能剪贴板识别**：在输入框外粘贴文本时，自动评估所有插件的探测器，按置信度排序推荐最合适的工具（最多展示 3 条）并带入数据。
- **原生明暗主题**：`<meta name="color-scheme">` + CSS `light-dark()`，配合防 FOUC 内联脚本，无闪烁切换，且跨标签页自动同步。
- **状态持久化**：收藏夹、最近使用、侧边栏折叠状态全部保存至 `localStorage`，刷新后原样恢复。

---

## 架构与目录结构

```text
dev-forge/
├── assets/
│   └── icon.svg                    # 品牌图标（橙琥珀 #ea580c）
├── docs/
│   ├── ARCHITECTURE.md             # 系统架构与插件契约
│   ├── PLAN.md                     # 里程碑清单（M0–M7）
│   └── PROGRESS.md                 # 检查点日志与 git SHA 追踪
├── index.html                      # color-scheme meta + 防 FOUC 内联脚本
├── src/
│   ├── main.tsx                    # 应用入口
│   ├── App.tsx                     # 将插件注册表接入 AppShell
│   ├── index.css                   # Tailwind v4 + light-dark() 设计令牌
│   ├── core/                       # 应用外壳与平台能力
│   │   ├── types.ts                # ToolPlugin / Category / ClipboardMatch 契约
│   │   ├── registry.ts             # 插件注册表、模糊搜索、剪贴板识别
│   │   ├── storage.ts              # localStorage 持久化（收藏 / 最近 / 侧边栏）
│   │   ├── theme.ts                # System / Light / Dark 主题管理
│   │   ├── components/             # AppShell / Sidebar / TopBar / CommandPalette / HomeDashboard / CopyButton
│   │   └── __tests__/              # 核心单元与集成测试
│   └── modules/                    # 5 大工具模块
│       ├── index.ts                # 注册全部启用的工具插件
│       ├── json-tools/             # 模块 1：JSON 工作台
│       ├── encoding-security/      # 模块 2：JWT / Base64/URL / Hash / UUID/ULID
│       ├── regex-cron/             # 模块 3：正则测试器 & Cron 解析器
│       ├── time-color-text/        # 模块 4：时间戳 / 颜色对比度 / Diff / 命名
│       └── ai-helper/              # 模块 5：可选 BYOK AI 侧边栏 + 离线模板
└── package.json
```

每个模块遵循统一的**逻辑 / UI 分离**约定：确定性算法放在 `engine.ts` / `*Engine.ts`（零 React / DOM 依赖），界面放在 `Component.tsx` 及聚焦的子组件。核心设计不变量：

- **纯逻辑隔离**：引擎不导入 React、不访问 `window` / `document`，可在浏览器与 Node（测试）中复用。
- **文件体量纪律**：单个源文件保持在 300–400 行以内，多 Tab 工具拆分为独立 Tab 组件与引擎文件。
- **离线优先**：无外部 CDN 字体 / 脚本、无遥测；可选 AI 助手仅将配置存于 `localStorage`，未配置时干净回退到离线模板。

---

## 快速开始与验证命令

> 环境要求：Node.js 18.18+（推荐 20 LTS 及以上）与 npm。

```bash
npm install             # 安装依赖
npm run dev             # 启动 Web 开发服务器（Vite）
npm run typecheck       # TypeScript 类型检查（Web + CLI/Electron 双工程）
npm test                # 运行单元 / 组件 / CLI & MCP 端到端测试（Vitest）
npm run build           # 生产构建 Web 工作台（dist/）
npm run cli:build       # 构建独立可执行 CLI & MCP（dist-cli/devforge.mjs）
npm run desktop:dev     # 本地热重载运行 Electron macOS 桌面应用
npm run desktop:build   # 构建 Web + CLI + Electron 主进程产物
npm run desktop:pack    # 生成本地 macOS .app 与 .dmg 安装包（release/）
```

完整验证门禁：

```bash
npm run typecheck && npm test && npm run desktop:build
```

---

## 本地 macOS 桌面应用（Electron）

DevForge 桌面端基于 Electron 封装现有工作台，100% 离线运行并内置原生 macOS 体验：

- **原生窗口与系统主题同步**：`hiddenInset` 标题栏、记住窗口位置/尺寸，与 macOS 深浅色模式（`nativeTheme`）双向同步。
- **顶部菜单栏（Tray）常驻与全局快捷键**：
  - 按 `⌘⇧D`（`CommandOrControl+Shift+D`）随时在任意应用上方一键呼出/隐藏 DevForge。
  - 点击菜单栏 `DF` 图标可一键「智能识别剪贴板内容」并直接跳转到对应工具，或快速切换工具、切换主题、复制 MCP 配置 JSON。
- **内置安全边界**：`contextIsolation: true`、`nodeIntegration: false`、`sandbox: true`，限制窗口导航/重定向与 IPC 调用仅允许来自应用主文档帧。
- **随包分发 CLI / MCP**：打包后的 `DevForge.app/Contents/Resources/cli/devforge.mjs` 内置完整 CLI 与 MCP 服务。

```bash
# 本地开发运行桌面版
npm run desktop:dev

# 打包本地 macOS .app 与 .dmg（产物输出到 release/）
npm run desktop:pack
```

---

## AI 友好 CLI（`devforge`）与内置 MCP Server（`devforge mcp`）

所有纯 TypeScript 引擎均可脱离浏览器直接由命令行或 AI Agent 调用：

### 安装到全局命令

```bash
npm run cli:build
npm link   # 注册全局 `devforge` 命令（或直接运行 `node dist-cli/devforge.mjs`）
```

### 常用命令示例

```bash
# 1. AI 自描述发现：列出全部 20 个工具与完整 JSON Schema
devforge tools --json
devforge tools cron_next --schema

# 2. JSON 格式化 / 压缩 / Diff / JSONPath（支持 stdin、--file、位置参数）
echo '{"b":1,"a":2}' | devforge json format --sort asc --json
devforge json diff --left-file old.json --right-file new.json --json
echo '{"items":[{"name":"a","price":5},{"name":"b","price":20}]}' | devforge json query '$.items[?(@.price > 10)].name' --json

# 3. 编解码与安全（JWT / Base64 / URL / Hash / HMAC / UUID v7 / ULID）
devforge jwt decode "<token>" --json
devforge base64 encode "hello" --url-safe --json
printf "hello" | devforge hash --algorithm SHA-256 --json
devforge hmac "payload" --key "secret" --json
devforge id generate --type uuid-v7 --count 5 --json

# 4. 正则 / Cron / 时间戳 / 颜色 WCAG / 文本 Diff & 命名转换 / 智能识别
devforge regex match '(?<user>\w+)@(?<host>[\w.]+)' 'ada@devforge.local' --flags gi --json
devforge cron parse "0 9 * * MON-FRI" --json
devforge cron next "*/15 * * * *" --count 5 --json
devforge time parse 1700000000 --json
devforge color contrast "#ffffff" "#ea580c" --json
devforge text case "getHTTPResponseCode" --to snake --json
pbpaste | devforge detect --json
```

### AI 结构化输出契约（`--json`）

- **成功（退出码 `0`）**：`{ "ok": true, "tool": "<tool_id>", "data": { ... } }`
- **工具/输入错误（退出码 `1`）**：`{ "ok": false, "tool": "<tool_id>", "error": { "code": "...", "message": "...", "details": ... } }`
- **参数用法错误（退出码 `2`）**：始终在 `stdout` 输出同等结构的 JSON 错误信封，方便 AI Agent 零解析失败地自动纠错。

### 挂载内置 MCP Server（`devforge mcp`）

`devforge mcp` 启动基于标准输入输出的 JSON-RPC 2.0 MCP Server（支持 MCP `2025-03-26` / `2024-11-05`、`initialize`、`ping`、`tools/list`、`tools/call` 与批量请求），复用同一套纯本地引擎与 JSON Schema。

一键打印可粘贴的客户端配置（适用于 Claude Code / Cursor / Codex / T3 Code 等）：

```bash
devforge mcp --print-config
```

输出示例：

```json
{
  "mcpServers": {
    "devforge": {
      "command": "node",
      "args": ["/path/to/dev-forge/dist-cli/devforge.mjs", "mcp"]
    }
  }
}
```

---

## 键盘快捷键

| 快捷键 | 作用 |
| --- | --- |
| `Cmd/Ctrl + K` | 打开 / 关闭命令面板，模糊搜索全部工具 |
| `Cmd/Ctrl + Shift + A` | 打开 / 关闭 AI 助手右侧侧边栏 |
| `Esc` | 关闭当前最顶层浮层（命令面板或 AI 助手侧边栏） |
| `↑` / `↓` / `Enter` | 命令面板内上下选择并打开工具 |
| `Cmd/Ctrl + V`（输入框外全局粘贴） | 触发智能剪贴板识别，推荐最匹配的工具 |

---

## BYOK AI 隐私与离线保证

可选的 AI 助手采用 **BYOK（Bring Your Own Key）** 模式，隐私边界清晰：

- **零遥测**：不采集任何使用数据，无分析 / 跟踪脚本，无外部 CDN 字体或脚本。
- **无硬编码密钥**：仓库中不含任何 API Key。
- **仅 localStorage 存储**：AI 配置（Base URL / API Key / Model）只保存在浏览器 `localStorage` 的 `devforge:ai-config:v1` 键下，绝不上传到任何第三方服务器。
- **直连端点**：仅当你主动配置并触发生成时，浏览器才直接向你填写的 OpenAI 兼容端点发起请求（client-to-endpoint），不经过任何中间代理。
- **100% 离线回退**：未配置 API、断网或请求失败时，自动无缝回退到内置离线模板引擎。
- **核心工具完全离线**：除可选 AI 的在线模式外，所有工具无需任何网络调用即可完整使用。

---

## 扩展新工具

DevForge 的每个工具都是一个自包含的 `ToolPlugin`。新增工具只需两步：

**1. 定义插件**（例如新建 `src/modules/my-tool/index.ts`）：

```ts
import { Wrench } from 'lucide-react';
import type { ToolPlugin } from '../../core';
import { MyToolComponent } from './Component';

export const myToolPlugin: ToolPlugin = {
  id: 'my-tool',
  name: '我的工具',
  description: '一句话描述这个工具能做什么',
  category: 'encoding', // json | encoding | regex-cron | time-color-text | ai
  icon: Wrench,
  keywords: ['my', 'tool', '关键词'],
  // 可选：剪贴板自动识别
  detect: (text) =>
    /^\d{4}-\d{2}-\d{2}$/.test(text.trim())
      ? { score: 80, reason: '看起来像 ISO 日期' }
      : null,
  component: MyToolComponent,
};
```

**2. 在 `src/modules/index.ts` 中注册**：

```ts
import { myToolPlugin } from './my-tool';

export const registeredPlugins: readonly ToolPlugin[] = [
  jsonWorkbenchPlugin,
  ...encodingSecurityPlugins,
  ...regexCronPlugins,
  ...timeColorTextPlugins,
  aiHelperPlugin,
  myToolPlugin, // ← 新增插件
];
```

注册后，新工具会自动出现在侧边栏、命令面板模糊搜索与剪贴板识别中，无需改动外壳代码。请把确定性算法放入独立的 `engine.ts`（零 React / DOM 依赖），并为引擎与组件补充测试。

---

更多细节参见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)（插件契约与工程规范）、[docs/PLAN.md](docs/PLAN.md)（里程碑）与 [docs/PROGRESS.md](docs/PROGRESS.md)（进度检查点）。
