import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Home,
  Star,
  Wrench,
} from 'lucide-react';
import { isDesktopMac } from '../desktop';
import { TOOL_CATEGORIES, type ToolPlugin } from '../types';

interface SidebarProps {
  tools: readonly ToolPlugin[];
  activeToolId: string | null;
  favorites: readonly string[];
  recents: readonly string[];
  collapsed: boolean;
  onToggleCollapsed: () => void;
  onSelectTool: (toolId: string | null) => void;
  onToggleFavorite: (toolId: string) => void;
}

export function Sidebar({
  tools,
  activeToolId,
  favorites,
  recents,
  collapsed,
  onToggleCollapsed,
  onSelectTool,
  onToggleFavorite,
}: SidebarProps) {
  const macDesktop = isDesktopMac();
  const toolMap = new Map(tools.map((t) => [t.id, t]));
  const favoriteTools = favorites
    .map((id) => toolMap.get(id))
    .filter((t): t is ToolPlugin => Boolean(t));
  const recentTools = recents
    .map((id) => toolMap.get(id))
    .filter((t): t is ToolPlugin => Boolean(t))
    .slice(0, 4);

  const renderToolItem = (tool: ToolPlugin, showStar = true) => {
    const Icon = tool.icon;
    const isActive = activeToolId === tool.id;
    const isFav = favorites.includes(tool.id);

    return (
      <div
        key={tool.id}
        className="group flex items-center gap-1 rounded-lg transition-colors"
        style={{
          backgroundColor: isActive ? 'var(--accent-soft)' : 'transparent',
        }}
      >
        <button
          type="button"
          onClick={() => onSelectTool(tool.id)}
          title={collapsed ? tool.name : undefined}
          className={`flex min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm cursor-pointer ${
            collapsed ? 'justify-center px-0' : ''
          }`}
          style={{
            color: isActive ? 'var(--accent)' : 'var(--text-primary)',
            fontWeight: isActive ? 600 : 400,
          }}
        >
          <Icon className="h-4 w-4 shrink-0" />
          {!collapsed && (
            <span className="truncate">{tool.shortName ?? tool.name}</span>
          )}
        </button>

        {!collapsed && showStar && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(tool.id);
            }}
            aria-label={isFav ? `取消收藏 ${tool.name}` : `收藏 ${tool.name}`}
            className={`mr-1 rounded p-1 transition-opacity cursor-pointer ${
              isFav ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus:opacity-100'
            }`}
            style={{ color: isFav ? 'var(--warning)' : 'var(--text-muted)' }}
          >
            <Star className={`h-3.5 w-3.5 ${isFav ? 'fill-current' : ''}`} />
          </button>
        )}
      </div>
    );
  };

  return (
    <aside
      aria-label="工具导航栏"
      className={`flex h-full shrink-0 flex-col border-r transition-[width] duration-150 ${
        collapsed ? 'w-16' : 'w-64'
      }`}
      style={{
        borderColor: 'var(--border-subtle)',
        backgroundColor: 'var(--bg-surface)',
      }}
    >
      {/* macOS hiddenInset traffic lights safe area */}
      {macDesktop && <div className="app-drag h-7 shrink-0" aria-hidden="true" />}

      {/* Brand header */}
      <div
        className={`flex h-14 items-center justify-between border-b px-3 ${macDesktop ? 'app-drag' : ''}`}
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <button
          type="button"
          onClick={() => onSelectTool(null)}
          aria-label="DevForge 返回工作台首页"
          className="app-no-drag flex min-w-0 items-center gap-2.5 text-left cursor-pointer"
        >
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-bold text-xs shadow-sm"
            style={{
              backgroundColor: 'var(--accent-solid-bg)',
              color: 'var(--accent-solid-fg)',
            }}
          >
            <Wrench className="h-4 w-4" />
          </span>
          {!collapsed && (
            <div className="min-w-0">
              <div className="truncate text-sm font-bold tracking-tight">DevForge</div>
              <div
                className="truncate text-[11px]"
                style={{ color: 'var(--text-muted)' }}
              >
                本地开发者工具箱
              </div>
            </div>
          )}
        </button>

        <button
          type="button"
          onClick={onToggleCollapsed}
          aria-label={collapsed ? '展开侧边栏' : '收起侧边栏'}
          className="app-no-drag rounded-md p-1.5 cursor-pointer"
          style={{ color: 'var(--text-secondary)' }}
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Scrollable nav */}
      <nav className="flex-1 space-y-4 overflow-y-auto p-2.5">
        <div>
          <button
            type="button"
            onClick={() => onSelectTool(null)}
            title={collapsed ? '工作台首页' : undefined}
            className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm cursor-pointer ${
              collapsed ? 'justify-center px-0' : ''
            }`}
            style={{
              backgroundColor:
                activeToolId === null ? 'var(--accent-soft)' : 'transparent',
              color:
                activeToolId === null ? 'var(--accent)' : 'var(--text-primary)',
              fontWeight: activeToolId === null ? 600 : 400,
            }}
          >
            <Home className="h-4 w-4 shrink-0" />
            {!collapsed && <span>工作台首页</span>}
          </button>
        </div>

        {favoriteTools.length > 0 && (
          <section className="space-y-1">
            {!collapsed && (
              <div
                className="flex items-center gap-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--text-muted)' }}
              >
                <Star className="h-3 w-3" />
                <span>收藏夹</span>
              </div>
            )}
            {favoriteTools.map((tool) => renderToolItem(tool, false))}
          </section>
        )}

        {recentTools.length > 0 && !collapsed && (
          <section className="space-y-1">
            <div
              className="flex items-center gap-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider"
              style={{ color: 'var(--text-muted)' }}
            >
              <Clock className="h-3 w-3" />
              <span>最近使用</span>
            </div>
            {recentTools.map((tool) => renderToolItem(tool, false))}
          </section>
        )}

        {TOOL_CATEGORIES.map((category) => {
          const items = tools.filter((t) => t.category === category.id);
          if (items.length === 0) return null;
          return (
            <section key={category.id} className="space-y-1">
              {!collapsed && (
                <div
                  className="px-2.5 text-[11px] font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {category.label}
                </div>
              )}
              {items.map((tool) => renderToolItem(tool))}
            </section>
          );
        })}
      </nav>
    </aside>
  );
}
