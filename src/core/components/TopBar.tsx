import {
  Bot,
  ClipboardPaste,
  Moon,
  Search,
  Star,
  Sun,
} from 'lucide-react';
import { isDesktopMac } from '../desktop';
import type { ResolvedTheme, ThemePreference, ToolPlugin } from '../types';

interface TopBarProps {
  activeTool: ToolPlugin | null;
  isActiveFav: boolean;
  renderedTheme: ResolvedTheme;
  themePref: ThemePreference;
  hasRightDrawer: boolean;
  rightDrawerOpen: boolean;
  headerRightSlot?: React.ReactNode;
  onToggleFavorite: (toolId: string) => void;
  onOpenPalette: () => void;
  onSmartReadClipboard: () => void;
  onToggleTheme: () => void;
  onToggleRightDrawer: () => void;
}

export function TopBar({
  activeTool,
  isActiveFav,
  renderedTheme,
  themePref,
  hasRightDrawer,
  rightDrawerOpen,
  headerRightSlot,
  onToggleFavorite,
  onOpenPalette,
  onSmartReadClipboard,
  onToggleTheme,
  onToggleRightDrawer,
}: TopBarProps) {
  const macDesktop = isDesktopMac();

  return (
    <header
      className={`flex h-14 shrink-0 items-center justify-between gap-3 border-b px-4 ${macDesktop ? 'app-drag' : ''}`}
      style={{
        borderColor: 'var(--border-subtle)',
        backgroundColor: 'var(--bg-surface)',
      }}
    >
      <div className="app-no-drag flex min-w-0 items-center gap-2.5">
        {activeTool ? (
          <>
            <h2 className="truncate text-sm font-semibold">{activeTool.name}</h2>
            <button
              type="button"
              onClick={() => onToggleFavorite(activeTool.id)}
              aria-label={isActiveFav ? '取消收藏当前工具' : '收藏当前工具'}
              className="rounded-md p-1 cursor-pointer"
              style={{
                color: isActiveFav ? 'var(--warning)' : 'var(--text-muted)',
              }}
            >
              <Star className={`h-4 w-4 ${isActiveFav ? 'fill-current' : ''}`} />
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

      <div className="app-no-drag flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenPalette}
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
          onClick={onSmartReadClipboard}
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
          onClick={onToggleTheme}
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

        {hasRightDrawer && (
          <button
            type="button"
            onClick={onToggleRightDrawer}
            aria-expanded={rightDrawerOpen}
            aria-label="切换 AI 助手侧边栏"
            title="AI 助手侧边栏 (⌘⇧A / Ctrl+Shift+A)"
            className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors"
            style={{
              borderColor: rightDrawerOpen
                ? 'var(--accent)'
                : 'var(--border-subtle)',
              backgroundColor: rightDrawerOpen
                ? 'var(--accent-soft)'
                : 'var(--bg-elevated)',
              color: rightDrawerOpen ? 'var(--accent)' : 'var(--text-primary)',
            }}
          >
            <Bot className="h-3.5 w-3.5" />
            <span className="hidden md:inline">AI 助手</span>
            <kbd
              className="hidden lg:inline rounded border px-1 py-0.5 text-[10px] font-mono-code"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              ⇧⌘A
            </kbd>
          </button>
        )}

        {headerRightSlot}
      </div>
    </header>
  );
}
