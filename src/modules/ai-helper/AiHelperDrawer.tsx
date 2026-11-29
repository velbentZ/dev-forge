import { useEffect } from 'react';
import { Bot, X } from 'lucide-react';
import { AiHelperView } from './AiHelperView';

export interface AiHelperDrawerProps {
  open: boolean;
  onClose: () => void;
  onNavigateTool: (toolId: string, payload?: string) => void;
}

export function AiHelperDrawer({
  open,
  onClose,
  onNavigateTool,
}: AiHelperDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <aside
      aria-label="AI 助手侧边栏"
      data-testid="ai-helper-drawer"
      className="flex h-full w-full max-w-sm shrink-0 flex-col border-l shadow-lg sm:w-96"
      style={{
        borderColor: 'var(--border-subtle)',
        backgroundColor: 'var(--bg-surface)',
      }}
    >
      <div
        className="flex h-14 shrink-0 items-center justify-between border-b px-4"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center gap-2">
          <Bot className="h-4 w-4" style={{ color: 'var(--accent)' }} />
          <span className="text-sm font-semibold">AI 助手</span>
          <kbd
            className="rounded border px-1.5 py-0.5 text-[10px] font-mono-code"
            style={{
              borderColor: 'var(--border-strong)',
              color: 'var(--text-muted)',
            }}
          >
            ⇧⌘A
          </kbd>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="关闭 AI 助手侧边栏"
          className="rounded-md p-1.5 cursor-pointer"
          style={{ color: 'var(--text-secondary)' }}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <AiHelperView compact onNavigateTool={onNavigateTool} />
      </div>
    </aside>
  );
}
