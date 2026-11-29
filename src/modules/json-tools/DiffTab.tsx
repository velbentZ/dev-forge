import { useMemo, useState } from 'react';
import { AlertCircle, ArrowLeftRight } from 'lucide-react';
import { diffJsonStrings } from './diffEngine';
import type { DiffKind } from './types';

const SAMPLE_LEFT = `{
  "service": "dev-forge",
  "port": 5173,
  "features": ["json", "jwt"],
  "cache": { "enabled": true, "ttl": 60 }
}`;

const SAMPLE_RIGHT = `{
  "service": "dev-forge",
  "port": 3000,
  "features": ["json", "jwt", "cron"],
  "cache": { "enabled": true },
  "offline": true
}`;

function formatVal(value: unknown): string {
  if (value === undefined) return '—';
  return JSON.stringify(value);
}

const BADGE_META: Record<DiffKind, { label: string; colorVar: string }> = {
  added: { label: '新增', colorVar: 'var(--success)' },
  removed: { label: '删除', colorVar: 'var(--danger)' },
  changed: { label: '变更', colorVar: 'var(--warning)' },
  unchanged: { label: '相同', colorVar: 'var(--text-muted)' },
};

export function DiffTab() {
  const [left, setLeft] = useState(SAMPLE_LEFT);
  const [right, setRight] = useState(SAMPLE_RIGHT);
  const [hideUnchanged, setHideUnchanged] = useState(true);

  const diffResult = useMemo(() => {
    if (!left.trim() || !right.trim()) return null;
    return diffJsonStrings(left, right);
  }, [left, right]);

  const visibleEntries = useMemo(() => {
    if (!diffResult || !diffResult.ok) return [];
    return hideUnchanged
      ? diffResult.entries.filter((e) => e.kind !== 'unchanged')
      : diffResult.entries;
  }, [diffResult, hideUnchanged]);

  const handleSwap = () => {
    setLeft(right);
    setRight(left);
  };

  return (
    <div className="flex flex-col gap-4">
      <div
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-2.5 text-xs"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'var(--bg-surface)',
        }}
      >
        <div className="flex items-center gap-3">
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={hideUnchanged}
              onChange={(e) => setHideUnchanged(e.target.checked)}
            />
            <span>仅显示差异项</span>
          </label>
          <button
            type="button"
            onClick={handleSwap}
            className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 cursor-pointer"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-elevated)',
              color: 'var(--text-primary)',
            }}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            <span>交换左右</span>
          </button>
        </div>

        {diffResult?.ok && (
          <div className="flex flex-wrap items-center gap-3 font-mono-code">
            <span style={{ color: 'var(--success)' }}>
              +{diffResult.summary.added} 新增
            </span>
            <span style={{ color: 'var(--danger)' }}>
              -{diffResult.summary.removed} 删除
            </span>
            <span style={{ color: 'var(--warning)' }}>
              ~{diffResult.summary.changed} 变更
            </span>
            <span style={{ color: 'var(--text-muted)' }}>
              ={diffResult.summary.unchanged} 相同
            </span>
          </div>
        )}
      </div>

      {/* Side-by-side inputs */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="df-diff-left"
            className="text-xs font-medium"
            style={{ color: 'var(--text-secondary)' }}
          >
            左侧 JSON（基准）
          </label>
          <textarea
            id="df-diff-left"
            rows={10}
            spellCheck={false}
            value={left}
            onChange={(e) => setLeft(e.target.value)}
            className="w-full rounded-xl border p-3 text-xs font-mono-code outline-none resize-y"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-code)',
              color: 'var(--text-primary)',
            }}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="df-diff-right"
            className="text-xs font-medium"
            style={{ color: 'var(--text-secondary)' }}
          >
            右侧 JSON（目标）
          </label>
          <textarea
            id="df-diff-right"
            rows={10}
            spellCheck={false}
            value={right}
            onChange={(e) => setRight(e.target.value)}
            className="w-full rounded-xl border p-3 text-xs font-mono-code outline-none resize-y"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-code)',
              color: 'var(--text-primary)',
            }}
          />
        </div>
      </div>

      {/* Diff result table */}
      {diffResult && !diffResult.ok && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border p-3 text-xs"
          style={{
            borderColor: 'var(--danger)',
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--danger)',
          }}
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>
            {diffResult.side === 'left' ? '左侧' : '右侧'} JSON 语法错误（第{' '}
            {diffResult.error.line} 行，第 {diffResult.error.column} 列）：
            {diffResult.error.message}
          </span>
        </div>
      )}

      {diffResult?.ok && (
        <div
          className="overflow-x-auto rounded-xl border"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-surface)',
          }}
        >
          {visibleEntries.length === 0 ? (
            <div
              className="p-6 text-center text-xs"
              style={{ color: 'var(--text-secondary)' }}
            >
              两侧 JSON 结构与内容完全一致，无差异项。
            </div>
          ) : (
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr
                  className="border-b"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-elevated)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <th className="px-3 py-2 font-medium">状态</th>
                  <th className="px-3 py-2 font-medium">JSON 路径</th>
                  <th className="px-3 py-2 font-medium">左侧值</th>
                  <th className="px-3 py-2 font-medium">右侧值</th>
                </tr>
              </thead>
              <tbody>
                {visibleEntries.map((entry) => {
                  const badge = BADGE_META[entry.kind];
                  return (
                    <tr
                      key={`${entry.kind}:${entry.path}`}
                      className="border-b last:border-b-0"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <td className="px-3 py-2 whitespace-nowrap font-medium">
                        <span style={{ color: badge.colorVar }}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="px-3 py-2 font-mono-code">{entry.path}</td>
                      <td
                        className="px-3 py-2 font-mono-code break-all"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {formatVal(entry.leftValue)}
                      </td>
                      <td
                        className="px-3 py-2 font-mono-code break-all"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {formatVal(entry.rightValue)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
