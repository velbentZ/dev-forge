import { useCallback, useEffect, useMemo, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { getDesktopApi, readClipboardText } from '../desktop';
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
import { TopBar } from './TopBar';

export interface RightDrawerContext {
  open: boolean;
  onClose: () => void;
  onNavigateTool: (toolId: string, payload?: string) => void;
}

interface AppShellProps {
  registry: ToolRegistry;
  headerRightSlot?: React.ReactNode;
  renderRightDrawer?: (context: RightDrawerContext) => React.ReactNode;
}

interface ActiveSession {
  toolId: string;
  initialInput?: string;
  nonce: number;
}

export function AppShell({
  registry,
  headerRightSlot,
  renderRightDrawer,
}: AppShellProps) {
  const tools = useMemo(() => registry.getAll(), [registry]);

  const [session, setSession] = useState<ActiveSession | null>(null);
  const [favorites, setFavorites] = useState<string[]>(() => getFavorites());
  const [recents, setRecents] = useState<string[]>(() => getRecentTools());
  const [collapsed, setCollapsed] = useState<boolean>(() => getSidebarCollapsed());
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [rightDrawerOpen, setRightDrawerOpen] = useState(false);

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

  // Global Cmd+K / Ctrl+K command palette and Cmd+Shift+A AI drawer shortcuts
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        (event.metaKey || event.ctrlKey) &&
        !event.shiftKey &&
        event.key.toLowerCase() === 'k'
      ) {
        event.preventDefault();
        setPaletteOpen((prev) => !prev);
      } else if (
        renderRightDrawer &&
        (event.metaKey || event.ctrlKey) &&
        event.shiftKey &&
        event.key.toLowerCase() === 'a'
      ) {
        event.preventDefault();
        setRightDrawerOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [renderRightDrawer]);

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
      const text = await readClipboardText();
      if (!text.trim()) return;
      const suggestions = registry.detectClipboard(text);
      if (suggestions.length > 0) {
        setClipboardBanner({ text, suggestions: suggestions.slice(0, 3) });
      }
    } catch {
      // Clipboard API permission denied or unavailable
    }
  };

  // Native desktop (Electron) menu/tray/global-shortcut events
  useEffect(() => {
    const desktop = getDesktopApi();
    if (!desktop) return;

    const unsubClipboard = desktop.onSmartClipboard((text) => {
      if (!text.trim()) return;
      const suggestions = registry.detectClipboard(text);
      if (suggestions.length === 0) return;
      if (suggestions[0].match.score >= 70) {
        handleSelectTool(suggestions[0].tool.id, text);
      } else {
        setClipboardBanner({ text, suggestions: suggestions.slice(0, 3) });
      }
    });
    const unsubPalette = desktop.onOpenCommandPalette(() => {
      setPaletteOpen(true);
    });
    const unsubNavigate = desktop.onNavigateTool((toolId, payload) => {
      handleSelectTool(toolId, payload);
    });
    const unsubThemePref = desktop.onThemePreferenceRequested((pref) => {
      setThemePref(pref);
    });

    return () => {
      unsubClipboard();
      unsubPalette();
      unsubNavigate();
      unsubThemePref();
    };
  }, [registry, handleSelectTool]);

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
        <TopBar
          activeTool={activeTool}
          isActiveFav={isActiveFav}
          renderedTheme={renderedTheme}
          themePref={themePref}
          hasRightDrawer={Boolean(renderRightDrawer)}
          rightDrawerOpen={rightDrawerOpen}
          headerRightSlot={headerRightSlot}
          onToggleFavorite={handleToggleFavorite}
          onOpenPalette={() => setPaletteOpen(true)}
          onSmartReadClipboard={handleSmartReadClipboard}
          onToggleTheme={handleToggleTheme}
          onToggleRightDrawer={() => setRightDrawerOpen((prev) => !prev)}
        />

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

      {renderRightDrawer?.({
        open: rightDrawerOpen,
        onClose: () => setRightDrawerOpen(false),
        onNavigateTool: (toolId, payload) => handleSelectTool(toolId, payload),
      })}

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
