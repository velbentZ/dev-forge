import { useEffect, useMemo, useState } from 'react';
import { Sparkles, Trash2 } from 'lucide-react';
import { CopyButton } from '../../core';
import { convertAllCases, tokenizeIdentifier } from './caseEngine';

const CASE_SAMPLES = [
  'userProfileImageUrl',
  'XMLHttpRequestHandler',
  'order_item_total_price',
  'dev-forge-v2-api-key',
];

interface CaseConverterTabProps {
  initialText?: string;
}

export function CaseConverterTab({ initialText }: CaseConverterTabProps) {
  const [input, setInput] = useState(
    () => initialText?.trim() || 'userProfileImageUrl',
  );

  useEffect(() => {
    if (initialText !== undefined && initialText.trim()) {
      setInput(initialText.trim());
    }
  }, [initialText]);

  const items = useMemo(() => convertAllCases(input), [input]);
  const firstLineTokens = useMemo(() => {
    const firstLine = input.split(/\r?\n/)[0] ?? '';
    return tokenizeIdentifier(firstLine);
  }, [input]);

  return (
    <div className="space-y-4">
      {/* Sample Chips */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className="inline-flex items-center gap-1 text-xs mr-1"
            style={{ color: 'var(--text-muted)' }}
          >
            <Sparkles className="h-3.5 w-3.5" />
            示例:
          </span>
          {CASE_SAMPLES.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => setInput(sample)}
              className="rounded-lg border px-2.5 py-1 text-xs font-mono-code cursor-pointer"
              style={{
                borderColor:
                  input.trim() === sample ? 'var(--accent)' : 'var(--border-subtle)',
                backgroundColor:
                  input.trim() === sample ? 'var(--accent-soft)' : 'var(--bg-surface)',
                color:
                  input.trim() === sample ? 'var(--accent)' : 'var(--text-secondary)',
              }}
            >
              {sample}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setInput('')}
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
      </div>

      {/* Input */}
      <div
        className="rounded-xl border p-4 space-y-2.5"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'var(--bg-surface)',
        }}
      >
        <label
          htmlFor="df-case-input"
          className="block text-xs font-medium"
          style={{ color: 'var(--text-secondary)' }}
        >
          源标识符或文本（支持多行批量转换）
        </label>
        <textarea
          id="df-case-input"
          rows={3}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          spellCheck={false}
          placeholder="输入任意变量名、常量名或短语，例如 XMLHttpRequest 或 order_total_amount"
          className="w-full rounded-lg border p-3 text-sm font-mono-code outline-none resize-y"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-code)',
            color: 'var(--text-primary)',
          }}
        />
        {firstLineTokens.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span style={{ color: 'var(--text-muted)' }}>首行分词预览：</span>
            {firstLineTokens.map((tok, i) => (
              <span
                key={`${tok}-${i}`}
                className="rounded px-1.5 py-0.5 font-mono-code"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  color: 'var(--text-secondary)',
                }}
              >
                {tok}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* 7 Naming Style Results */}
      <div
        data-testid="case-conversion-grid"
        className="grid gap-3 sm:grid-cols-2"
      >
        {items.map((item) => (
          <div
            key={item.id}
            data-testid={`case-item-${item.id}`}
            className="flex items-start justify-between gap-3 rounded-xl border p-3.5"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-surface)',
            }}
          >
            <div className="min-w-0 flex-1 space-y-1">
              <div
                className="text-[11px] font-semibold"
                style={{ color: 'var(--text-muted)' }}
              >
                {item.label}
              </div>
              <pre
                className="overflow-x-auto whitespace-pre-wrap break-all font-mono-code text-sm font-medium m-0"
                style={{ color: 'var(--text-primary)' }}
              >
                {item.value || '—'}
              </pre>
            </div>
            <CopyButton
              text={item.value}
              label="复制"
              disabled={!item.value}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
