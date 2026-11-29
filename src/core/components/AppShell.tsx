import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ClipboardPaste,
  Moon,
  Search,
  Sparkles,
  Star,
  Sun,
  X,
} from 'lucide-react';
import type { ToolRegistry } from '../registry';
import {
  getFavorites,
  getRecentTools,
  getSidebarCollapsed,
  recordRecentTool,
  setSidebarCollapsed,
  toggleFavorite,
} from '../storage';
import {
  applyThemePreference,
  computeNextToggledTheme,
  getStoredThemePreference,
  getSystemTheme,
  resolveTheme,
  subscribeThemeSync,
} from '../theme';
import type { ClipboardSuggestion, ResolvedTheme, ThemePreference } from '../types';
import { CommandPalette } from './CommandPalette';
import { HomeDashboard } from './HomeDashboard';
import { Sidebar } from './Sidebar';

interface AppShellProps {
  registry: ToolRegistry;
  headerRightSlot?: React.ReactNode;
}

interface ActiveSession {
  toolId: string;
  initialInput?: string;
  nonce: number;
}

export function AppShell({ registry, headerRightSlot }: AppShellProps) {
  const tools = useMemo(() => registry.getAll(), [registry]);

  const [session, setSession] = useState<ActiveSession | null>(null);
  const [favorites, setFavorites] = useState<string[]>(() => getFavorites());
  const [recents, setRecents] = useState<string[]>(() => getRecentTools());
  const [collapsed, setCollapsed] = useState<boolean>(() => getSidebarCollapsed());
  const [paletteOpen, setPaletteOpen] = useState(false);

  const [themePref, setThemePref] = useState<ThemePreference>(() =>
    getStoredThemePreference(),
  );
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(() =>
    getSystemTheme(),
  );
  const renderedTheme = resolveTheme(themePref, systemTheme);

  const [clipboardBanner, setClipboardBanner] = useState<{
    text: string;
    suggestions: ClipboardSuggestion[];
  } | null>(null);

  // Sync theme on mount and across tabs/OS changes
  useEffect(() => {
    applyThemePreference(themePref);
  }, [themePref]);

  useEffect(() => {
    return subscribeThemeSync({
      onPreferenceChange: (pref) => setThemePref(pref),
      onSystemThemeChange: (sys) => setSystemTheme(sys),
    });
  }, []);

  const handleSelectTool = useCallback(
    (toolId: string | null, initialInput?: string) => {
      if (!toolId) {
        setSession(null);
        return;
      }
      if (!registry.getById(toolId)) return;
      setSession((prev) => ({
        toolId,
        initialInput,
        nonce: (prev?.nonce ?? 0) + 1,
      }));
      setRecents(recordRecentTool(toolId));
      setClipboardBanner(null);
    },
    [registry],
  );

  const handleToggleFavorite = useCallback((toolId: string) => {
    setFavorites(toggleFavorite(toolId));
  }, []);

  const handleToggleCollapsed = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      setSidebarCollapsed(next);
      return next;
    });
  }, []);

  const handleToggleTheme = useCallback(() => {
    setThemePref((prev) => computeNextToggledTheme(prev, systemTheme));
  }, [systemTheme]);

  // Global Cmd+K / Ctrl+K command palette trigger
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Global smart clipboard detection when pasting outside text inputs
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      const text = event.clipboardData?.getData('text/plain') ?? '';
      if (!text.trim()) return;
      const suggestions = registry.detectClipboard(text);
      if (suggestions.length > 0) {
        setClipboardBanner({ text, suggestions: suggestions.slice(0, 3) });
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [registry]);

  const handleSmartReadClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) return;
      const suggestions = registry.detectClipboard(text);
      if (suggestions.length > 0) {
        setClipboardBanner({ text, suggestions: suggestions.slice(0, 3) });
      }
    } catch {
      // Clipboard API permission denied or unavailable
    }
  };

  const activeTool = session ? registry.getById(session.toolId) ?? null : null;
  const ActiveComponent = activeTool?.component;
  const isActiveFav = activeTool ? favorites.includes(activeTool.id) : false;

  return (
    <div className="flex h-screen w-screen overflow-hidden">
      <Sidebar
        tools={tools}
        activeToolId={activeTool?.id ?? null}
        favorites={favorites}
        recents={recents}
        collapsed={collapsed}
        onToggleCollapsed={handleToggleCollapsed}
        onSelectTool={(id) => handleSelectTool(id)}
        onToggleFavorite={handleToggleFavorite}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header
          className="flex h-14 shrink-0 items-center justify-between gap-3 border-b px-4"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-surface)',
          }}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            {activeTool ? (
              <>
                <h2 className="truncate text-sm font-semibold">
                  {activeTool.name}
                </h2>
                <button
                  type="button"
                  onClick={() => handleToggleFavorite(activeTool.id)}
                  aria-label={isActiveFav ? '取消收藏当前工具' : '收藏当前工具'}
                  className="rounded-md p-1 cursor-pointer"
                  style={{
                    color: isActiveFav ? 'var(--warning)' : 'var(--text-muted)',
                  }}
                >
                  <Star
                    className={`h-4 w-4 ${isActiveFav ? 'fill-current' : ''}`}
                  />
                </button>
              </>
            ) : (
              <span
                className="text-sm font-medium"
                style={{ color: 'var(--text-secondary)' }}
              >
                全部开发者工具
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs transition-colors cursor-pointer"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-elevated)',
                color: 'var(--text-secondary)',
              }}
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">搜索工具...</span>
              <kbd
                className="rounded border px-1 py-0.5 text-[10px] font-mono-code"
                style={{ borderColor: 'var(--border-strong)' }}
              >
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={handleSmartReadClipboard}
              title="读取剪贴板并智能推荐工具"
              aria-label="智能识别剪贴板"
              className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs cursor-pointer"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-elevated)',
                color: 'var(--text-primary)',
              }}
            >
              <ClipboardPaste className="h-3.5 w-3.5" />
              <span className="hidden md:inline">智能粘贴</span>
            </button>

            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={
                renderedTheme === 'dark' ? '切换到浅色主题' : '切换到深色主题'
              }
              title={`当前：${
                themePref === 'system'
                  ? `跟随系统（${renderedTheme === 'dark' ? '深色' : '浅色'}）`
                  : renderedTheme === 'dark'
                    ? '深色'
                    : '浅色'
              }`}
              className="inline-flex items-center justify-center rounded-lg border p-1.5 cursor-pointer"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-elevated)',
                color: 'var(--text-primary)',
              }}
            >
              {renderedTheme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            {headerRightSlot}
          </div>
        </header>

        {/* Smart Clipboard Detection Banner */}
        {clipboardBanner && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2 text-xs"
            style={{
              borderColor: 'var(--accent)',
              backgroundColor: 'var(--accent-soft)',
            }}
          >
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1 font-semibold"
                style={{ color: 'var(--accent)' }}
              >
                <Sparkles className="h-3.5 w-3.5" />
                检测到剪贴板内容：
              </span>
              {clipboardBanner.suggestions.map(({ tool, match }) => (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => handleSelectTool(tool.id, clipboardBanner.text)}
                  className="rounded-md border px-2 py-1 font-medium cursor-pointer"
                  style={{
                    borderColor: 'var(--border-strong)',
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                  }}
                >
                  用 {tool.name} 打开（{match.reason}）
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setClipboardBanner(null)}
              aria-label="关闭剪贴板提示"
              className="rounded p-1 cursor-pointer"
              style={{ color: 'var(--text-secondary)' }}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Main Workspace */}
        <main className="min-h-0 flex-1 overflow-y-auto">
          {ActiveComponent && activeTool ? (
            <ActiveComponent
              key={`${activeTool.id}:${session?.nonce ?? 0}`}
              initialInput={session?.initialInput}
              onNavigateTool={(toolId, payload) =>
                handleSelectTool(toolId, payload)
              }
            />
          ) : (
            <HomeDashboard
              tools={tools}
              favorites={favorites}
              onSelectTool={(id, input) => handleSelectTool(id, input)}
              onToggleFavorite={handleToggleFavorite}
              onOpenPalette={() => setPaletteOpen(true)}
            />
          )}
        </main>
      </div>

      <CommandPalette
        open={paletteOpen}
        tools={tools}
        favorites={favorites}
        onClose={() => setPaletteOpen(false)}
        onSelectTool={(id) => handleSelectTool(id)}
      />
    </div>
  );
}
