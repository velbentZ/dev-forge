import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Minimize2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { CopyButton } from '../../core';
import { formatJson, minifyJson } from './engine';
import type { JsonIndent, JsonKeySort, JsonTransformResult } from './types';

interface FormatTabProps {
  initialInput?: string;
}

const SAMPLE_JSON = `{
  "project": "DevForge",
  "version": "1.0.0",
  "offline": true,
  "modules": [
    { "id": "json", "name": "JSON Workbench", "ready": true },
    { "id": "jwt", "name": "JWT Inspector", "ready": true }
  ],
  "meta": {
    "license": "MIT",
    "author": "velbentZ"
  }
}`;

export function FormatTab({ initialInput }: FormatTabProps) {
  const [input, setInput] = useState(initialInput ?? SAMPLE_JSON);
  const [indent, setIndent] = useState<JsonIndent>(2);
  const [sortKeys, setSortKeys] = useState<JsonKeySort>('none');
  const [mode, setMode] = useState<'format' | 'minify'>('format');

  useEffect(() => {
    if (initialInput !== undefined) {
      setInput(initialInput);
    }
  }, [initialInput]);

  const result: JsonTransformResult | null = input.trim()
    ? mode === 'minify'
      ? minifyJson(input, { sortKeys })
      : formatJson(input, { indent, sortKeys })
    : null;

  return (
    <div className="flex flex-col gap-4">
      {/* Toolbar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-2.5"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'var(--bg-surface)',
        }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMode('format')}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer"
            style={{
              borderColor:
                mode === 'format' ? 'var(--accent)' : 'var(--border-subtle)',
              backgroundColor:
                mode === 'format' ? 'var(--accent-soft)' : 'var(--bg-elevated)',
              color:
                mode === 'format' ? 'var(--accent)' : 'var(--text-primary)',
            }}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>格式化</span>
          </button>

          <button
            type="button"
            onClick={() => setMode('minify')}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer"
            style={{
              borderColor:
                mode === 'minify' ? 'var(--accent)' : 'var(--border-subtle)',
              backgroundColor:
                mode === 'minify' ? 'var(--accent-soft)' : 'var(--bg-elevated)',
              color:
                mode === 'minify' ? 'var(--accent)' : 'var(--text-primary)',
            }}
          >
            <Minimize2 className="h-3.5 w-3.5" />
            <span>压缩</span>
          </button>

          <label className="inline-flex items-center gap-1.5 text-xs">
            <span style={{ color: 'var(--text-secondary)' }}>缩进:</span>
            <select
              aria-label="缩进格式"
              value={String(indent)}
              disabled={mode === 'minify'}
              onChange={(e) => {
                const v = e.target.value;
                setIndent(v === 'tab' ? 'tab' : (Number(v) as 2 | 4));
              }}
              className="rounded-lg border px-2 py-1 text-xs outline-none disabled:opacity-50"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-elevated)',
                color: 'var(--text-primary)',
              }}
            >
              <option value="2">2 空格</option>
              <option value="4">4 空格</option>
              <option value="tab">Tab</option>
            </select>
          </label>

          <label className="inline-flex items-center gap-1.5 text-xs">
            <span style={{ color: 'var(--text-secondary)' }}>键排序:</span>
            <select
              aria-label="键排序"
              value={sortKeys}
              onChange={(e) => setSortKeys(e.target.value as JsonKeySort)}
              className="rounded-lg border px-2 py-1 text-xs outline-none"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-elevated)',
                color: 'var(--text-primary)',
              }}
            >
              <option value="none">保持原序</option>
              <option value="asc">A → Z 升序</option>
              <option value="desc">Z → A 降序</option>
            </select>
          </label>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setInput(SAMPLE_JSON)}
            className="rounded-lg border px-2.5 py-1.5 text-xs cursor-pointer"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-elevated)',
              color: 'var(--text-secondary)',
            }}
          >
            示例数据
          </button>
          <button
            type="button"
            onClick={() => setInput('')}
            aria-label="清空输入"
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
            text={result?.ok ? result.output : ''}
            label="复制结果"
            disabled={!result?.ok}
          />
        </div>
      </div>

      {/* Status bar */}
      {result && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs"
          style={{
            borderColor: result.ok ? 'var(--border-subtle)' : 'var(--danger)',
            backgroundColor: 'var(--bg-surface)',
          }}
        >
          {result.ok ? (
            <>
              <span
                className="inline-flex items-center gap-1.5 font-medium"
                style={{ color: 'var(--success)' }}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>JSON 语法有效</span>
              </span>
              <div
                className="flex flex-wrap items-center gap-3 font-mono-code"
                style={{ color: 'var(--text-secondary)' }}
              >
                <span>类型: {result.stats.rootType}</span>
                <span>键数量: {result.stats.keys}</span>
                <span>最大深度: {result.stats.maxDepth}</span>
                <span>大小: {result.stats.bytes} B</span>
              </div>
            </>
          ) : (
            <div className="w-full space-y-1.5">
              <div
                className="flex items-center gap-1.5 font-medium"
                style={{ color: 'var(--danger)' }}
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>
                  语法错误（第 {result.error.line} 行，第 {result.error.column}{' '}
                  列）：{result.error.message}
                </span>
              </div>
              {result.error.snippet && (
                <pre
                  className="overflow-x-auto rounded-lg p-2.5 text-xs font-mono-code"
                  style={{
                    backgroundColor: 'var(--bg-code)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {result.error.snippet}
                </pre>
              )}
            </div>
          )}
        </div>
      )}

      {/* Dual Pane */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="df-json-input"
            className="text-xs font-medium"
            style={{ color: 'var(--text-secondary)' }}
          >
            输入 JSON
          </label>
          <textarea
            id="df-json-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            spellCheck={false}
            rows={18}
            placeholder="在此粘贴或输入 JSON..."
            className="w-full rounded-xl border p-3.5 text-xs leading-relaxed font-mono-code outline-none resize-y"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-code)',
              color: 'var(--text-primary)',
            }}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="df-json-output"
            className="text-xs font-medium"
            style={{ color: 'var(--text-secondary)' }}
          >
            输出结果
          </label>
          <textarea
            id="df-json-output"
            readOnly
            value={result?.ok ? result.output : ''}
            spellCheck={false}
            rows={18}
            placeholder="格式化或压缩后的结果将实时显示在此..."
            className="w-full rounded-xl border p-3.5 text-xs leading-relaxed font-mono-code outline-none resize-y"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-primary)',
            }}
          />
        </div>
      </div>
    </div>
  );
}
