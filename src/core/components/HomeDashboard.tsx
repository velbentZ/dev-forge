import { useState } from 'react';
import {
  ClipboardPaste,
  Search,
  Sparkles,
  Star,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { detectClipboardTools } from '../registry';
import {
  TOOL_CATEGORIES,
  type ClipboardSuggestion,
  type ToolPlugin,
} from '../types';

interface HomeDashboardProps {
  tools: readonly ToolPlugin[];
  favorites: readonly string[];
  onSelectTool: (toolId: string, initialInput?: string) => void;
  onToggleFavorite: (toolId: string) => void;
  onOpenPalette: () => void;
}

export function HomeDashboard({
  tools,
  favorites,
  onSelectTool,
  onToggleFavorite,
  onOpenPalette,
}: HomeDashboardProps) {
  const [pasteInput, setPasteInput] = useState('');
  const suggestions: ClipboardSuggestion[] = pasteInput.trim()
    ? detectClipboardTools(tools, pasteInput)
    : [];

  return (
    <div className="mx-auto max-w-6xl space-y-8 p-6 md:p-8">
      {/* Hero + Smart Clipboard Box */}
      <section
        className="rounded-2xl border p-6"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'var(--bg-surface)',
        }}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium"
              style={{
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent)',
              }}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>100% 本地离线优先 · 零数据上传</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight">
              欢迎使用 DevForge
            </h1>
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              开发者本地瑞士军刀。粘贴任意 JSON、JWT、Cron、时间戳或色值，自动推荐最匹配的工具。
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenPalette}
            className="inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-medium cursor-pointer"
            style={{
              borderColor: 'var(--border-strong)',
              backgroundColor: 'var(--bg-elevated)',
              color: 'var(--text-primary)',
            }}
          >
            <Search className="h-4 w-4" style={{ color: 'var(--accent)' }} />
            <span>快速搜索</span>
            <kbd
              className="rounded border px-1.5 py-0.5 text-[11px] font-mono-code"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              ⌘K
            </kbd>
          </button>
        </div>

        {/* Smart Paste Box */}
        <div className="mt-5">
          <label
            htmlFor="df-smart-paste"
            className="mb-1.5 flex items-center gap-1.5 text-xs font-medium"
            style={{ color: 'var(--text-secondary)' }}
          >
            <ClipboardPaste className="h-3.5 w-3.5" />
            <span>智能剪贴板识别区（粘贴文本即可自动推荐工具）</span>
          </label>
          <textarea
            id="df-smart-paste"
            rows={2}
            value={pasteInput}
            onChange={(e) => setPasteInput(e.target.value)}
            placeholder='粘贴任意内容，例如 {"name":"DevForge"}、eyJhbGci...、0 9 * * 1-5 或 #ea580c'
            className="w-full rounded-xl border p-3 text-sm font-mono-code outline-none resize-none"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-code)',
              color: 'var(--text-primary)',
            }}
          />

          {suggestions.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1 text-xs font-medium"
                style={{ color: 'var(--accent)' }}
              >
                <Sparkles className="h-3.5 w-3.5" />
                推荐工具：
              </span>
              {suggestions.slice(0, 4).map(({ tool, match }) => {
                const Icon = tool.icon;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => onSelectTool(tool.id, pasteInput)}
                    className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer"
                    style={{
                      borderColor: 'var(--accent)',
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{tool.name}</span>
                    <span
                      className="text-[11px]"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      ({match.reason})
                    </span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Categorized Tool Directory */}
      {TOOL_CATEGORIES.map((category) => {
        const categoryTools = tools.filter((t) => t.category === category.id);
        if (categoryTools.length === 0) return null;

        return (
          <section key={category.id} className="space-y-3">
            <div>
              <h2 className="text-base font-semibold tracking-tight">
                {category.label}
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                {category.description}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {categoryTools.map((tool) => {
                const Icon = tool.icon;
                const isFav = favorites.includes(tool.id);
                return (
                  <div
                    key={tool.id}
                    className="group relative flex flex-col justify-between rounded-xl border p-4 transition-colors"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: 'var(--bg-surface)',
                    }}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => onSelectTool(tool.id)}
                        className="flex flex-1 items-start gap-3 text-left cursor-pointer"
                      >
                        <span
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border"
                          style={{
                            borderColor: 'var(--border-subtle)',
                            backgroundColor: 'var(--bg-elevated)',
                            color: 'var(--accent)',
                          }}
                        >
                          <Icon className="h-5 w-5" />
                        </span>
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold">{tool.name}</h3>
                          <p
                            className="mt-1 line-clamp-2 text-xs leading-relaxed"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            {tool.description}
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleFavorite(tool.id)}
                        aria-label={isFav ? `取消收藏 ${tool.name}` : `收藏 ${tool.name}`}
                        className="rounded-md p-1.5 cursor-pointer"
                        style={{
                          color: isFav ? 'var(--warning)' : 'var(--text-muted)',
                        }}
                      >
                        <Star
                          className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`}
                        />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
