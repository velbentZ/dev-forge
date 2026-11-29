import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, Star, X, CornerDownLeft } from 'lucide-react';
import { searchTools } from '../registry';
import { TOOL_CATEGORIES, type ToolPlugin } from '../types';

interface CommandPaletteProps {
  open: boolean;
  tools: readonly ToolPlugin[];
  favorites: readonly string[];
  onClose: () => void;
  onSelectTool: (toolId: string) => void;
}

export function CommandPalette({
  open,
  tools,
  favorites,
  onClose,
  onSelectTool,
}: CommandPaletteProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const results = useMemo(() => searchTools(tools, query), [tools, query]);

  const categoryLabels = useMemo(
    () => new Map(TOOL_CATEGORIES.map((c) => [c.id, c.label])),
    [],
  );

  // Sync open prop with native top-layer showModal() / close()
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    let rafId: number | null = null;
    if (open) {
      setQuery('');
      setActiveIndex(0);
      if (!dialog.open) {
        dialog.showModal();
      }
      rafId = requestAnimationFrame(() => inputRef.current?.focus());
    } else if (dialog.open) {
      dialog.close();
    }

    return () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
    };
  }, [open]);

  // Listen to native close/cancel and attach Safari fallback when closedby is unsupported
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      onClose();
    };
    dialog.addEventListener('close', handleClose);

    const supportsClosedBy =
      typeof HTMLDialogElement !== 'undefined' &&
      'closedBy' in HTMLDialogElement.prototype;

    const handleBackdropClick = (event: MouseEvent) => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) {
        dialog.close();
      }
    };

    if (!supportsClosedBy) {
      dialog.addEventListener('click', handleBackdropClick);
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      if (!supportsClosedBy) {
        dialog.removeEventListener('click', handleBackdropClick);
      }
    };
  }, [onClose]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (results.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const target = results[activeIndex];
      if (target) {
        onSelectTool(target.id);
        dialogRef.current?.close();
      }
    }
  };

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-label="全局命令搜索面板"
      className="df-dialog"
    >
      <div
        className="flex items-center gap-2.5 border-b px-4 py-3"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <Search className="h-4 w-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls="df-palette-listbox"
          aria-autocomplete="list"
          aria-activedescendant={
            results[activeIndex] ? `df-palette-opt-${results[activeIndex].id}` : undefined
          }
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="搜索工具名称、关键词（如 json、jwt、cron、diff）..."
          aria-label="搜索工具"
          className="w-full bg-transparent text-sm outline-none"
          style={{ color: 'var(--text-primary)' }}
        />
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="关闭搜索面板"
          className="rounded-md p-1 transition-colors cursor-pointer"
          style={{ color: 'var(--text-secondary)' }}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div
        id="df-palette-listbox"
        className="max-h-80 overflow-y-auto p-2"
        role="listbox"
        aria-label="匹配的工具"
      >
        {results.length === 0 ? (
          <div
            className="py-10 text-center text-sm"
            style={{ color: 'var(--text-secondary)' }}
          >
            未找到匹配 “{query}” 的工具
          </div>
        ) : (
          results.map((tool, index) => {
            const Icon = tool.icon;
            const isActive = index === activeIndex;
            const isFav = favorites.includes(tool.id);
            return (
              <button
                key={tool.id}
                id={`df-palette-opt-${tool.id}`}
                type="button"
                role="option"
                aria-selected={isActive}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => {
                  onSelectTool(tool.id);
                  dialogRef.current?.close();
                }}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors cursor-pointer"
                style={{
                  backgroundColor: isActive ? 'var(--accent-soft)' : 'transparent',
                  color: 'var(--text-primary)',
                }}
              >
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-elevated)',
                    color: isActive ? 'var(--accent)' : 'var(--text-secondary)',
                  }}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium">{tool.name}</span>
                    {isFav && (
                      <Star
                        className="h-3.5 w-3.5 shrink-0 fill-current"
                        style={{ color: 'var(--warning)' }}
                      />
                    )}
                    <span
                      className="rounded px-1.5 py-0.5 text-[11px]"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      {categoryLabels.get(tool.category) ?? tool.category}
                    </span>
                  </div>
                  <p
                    className="truncate text-xs"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {tool.description}
                  </p>
                </div>
                {isActive && (
                  <CornerDownLeft
                    className="h-3.5 w-3.5 shrink-0"
                    style={{ color: 'var(--accent)' }}
                  />
                )}
              </button>
            );
          })
        )}
      </div>

      <div
        className="flex items-center justify-between border-t px-4 py-2 text-[11px]"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'var(--bg-elevated)',
          color: 'var(--text-secondary)',
        }}
      >
        <span>↑↓ 选择 · Enter 打开 · Esc 关闭</span>
        <span>{results.length} 个工具</span>
      </div>
    </dialog>
  );
}
