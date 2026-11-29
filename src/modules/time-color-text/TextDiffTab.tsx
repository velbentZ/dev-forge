import { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Sparkles, Trash2 } from 'lucide-react';
import { CopyButton } from '../../core';
import { computeLineDiff, formatUnifiedDiff } from './textDiffEngine';

const SAMPLE_LEFT = `name: dev-forge
version: 0.9.0
theme: light
features:
  - json-workbench
  - jwt-inspector
  - regex-tester`;

const SAMPLE_RIGHT = `name: dev-forge
version: 1.0.0
theme: system
features:
  - json-workbench
  - jwt-inspector
  - regex-tester
  - text-diff-case
  - ai-helper`;

interface TextDiffTabProps {
  initialLeft?: string;
}

export function TextDiffTab({ initialLeft }: TextDiffTabProps) {
  const [original, setOriginal] = useState(
    () => (initialLeft !== undefined ? initialLeft : SAMPLE_LEFT),
  );
  const [modified, setModified] = useState(
    () => (initialLeft !== undefined ? '' : SAMPLE_RIGHT),
  );
  const [ignoreWhitespace, setIgnoreWhitespace] = useState(false);
  const [ignoreCase, setIgnoreCase] = useState(false);

  useEffect(() => {
    if (initialLeft !== undefined) {
      setOriginal(initialLeft);
      setModified('');
    }
  }, [initialLeft]);

  const result = useMemo(
    () => computeLineDiff(original, modified, { ignoreWhitespace, ignoreCase }),
    [original, modified, ignoreWhitespace, ignoreCase],
  );

  const unifiedText = useMemo(() => formatUnifiedDiff(result), [result]);

  const handleSwap = () => {
    setOriginal(modified);
    setModified(original);
  };

  const handleLoadSample = () => {
    setOriginal(SAMPLE_LEFT);
    setModified(SAMPLE_RIGHT);
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={ignoreWhitespace}
              onChange={(e) => setIgnoreWhitespace(e.target.checked)}
            />
            <span>忽略空白差异</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={ignoreCase}
              onChange={(e) => setIgnoreCase(e.target.checked)}
            />
            <span>忽略大小写</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleLoadSample}
            className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs cursor-pointer"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-elevated)',
              color: 'var(--text-primary)',
            }}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>填充示例</span>
          </button>
          <button
            type="button"
            onClick={handleSwap}
            className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs cursor-pointer"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-elevated)',
              color: 'var(--text-primary)',
            }}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            <span>互换左右</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setOriginal('');
              setModified('');
            }}
            className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs cursor-pointer"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-elevated)',
              color: 'var(--text-secondary)',
            }}
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>清空</span>
          </button>
          <CopyButton
            text={unifiedText}
            label="复制 Diff"
            disabled={result.lines.length === 0}
          />
        </div>
      </div>

      {/* Inputs */}
      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="df-diff-left"
            className="block text-xs font-medium"
            style={{ color: 'var(--text-secondary)' }}
          >
            原始文本（旧版本 · {result.stats.totalOld} 行）
          </label>
          <textarea
            id="df-diff-left"
            rows={8}
            value={original}
            onChange={(e) => setOriginal(e.target.value)}
            spellCheck={false}
            placeholder="在此输入原始文本..."
            className="w-full rounded-xl border p-3 text-xs font-mono-code outline-none resize-y"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-code)',
              color: 'var(--text-primary)',
            }}
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="df-diff-right"
            className="block text-xs font-medium"
            style={{ color: 'var(--text-secondary)' }}
          >
            对比文本（新版本 · {result.stats.totalNew} 行）
          </label>
          <textarea
            id="df-diff-right"
            rows={8}
            value={modified}
            onChange={(e) => setModified(e.target.value)}
            spellCheck={false}
            placeholder="在此输入修改后的文本..."
            className="w-full rounded-xl border p-3 text-xs font-mono-code outline-none resize-y"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-code)',
              color: 'var(--text-primary)',
            }}
          />
        </div>
      </div>

      {/* Stats */}
      <div
        data-testid="text-diff-stats"
        role="status"
        className="flex flex-wrap items-center gap-3 rounded-xl border px-4 py-2.5 text-xs font-medium"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'var(--bg-surface)',
        }}
      >
        <span style={{ color: 'var(--success)' }}>
          +{result.stats.added} 新增行
        </span>
        <span style={{ color: 'var(--danger)' }}>
          -{result.stats.removed} 删除行
        </span>
        <span style={{ color: 'var(--text-secondary)' }}>
          ={result.stats.unchanged} 未变更行
        </span>
      </div>

      {/* Line Diff Viewer */}
      <div
        data-testid="text-diff-output"
        className="overflow-x-auto rounded-xl border font-mono-code text-xs"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'var(--bg-surface)',
        }}
      >
        {result.lines.length === 0 ? (
          <div
            className="p-6 text-center"
            style={{ color: 'var(--text-muted)' }}
          >
            两侧均为空文本
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {result.lines.map((line, index) => {
              const marker =
                line.type === 'added' ? '+' : line.type === 'removed' ? '-' : ' ';
              const rowBg =
                line.type === 'added'
                  ? 'color-mix(in srgb, var(--success) 14%, transparent)'
                  : line.type === 'removed'
                    ? 'color-mix(in srgb, var(--danger) 14%, transparent)'
                    : 'transparent';
              const accentColor =
                line.type === 'added'
                  ? 'var(--success)'
                  : line.type === 'removed'
                    ? 'var(--danger)'
                    : 'var(--text-muted)';

              return (
                <div
                  key={`${index}-${line.type}`}
                  className="flex items-stretch leading-6"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: rowBg,
                  }}
                >
                  <span
                    className="w-10 shrink-0 select-none border-r px-2 text-right"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-muted)',
                    }}
                  >
                    {line.oldLineNumber ?? ''}
                  </span>
                  <span
                    className="w-10 shrink-0 select-none border-r px-2 text-right"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-muted)',
                    }}
                  >
                    {line.newLineNumber ?? ''}
                  </span>
                  <span
                    className="w-6 shrink-0 select-none text-center font-bold"
                    style={{ color: accentColor }}
                  >
                    {marker}
                  </span>
                  <span className="flex-1 whitespace-pre px-2">
                    {line.content || ' '}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
