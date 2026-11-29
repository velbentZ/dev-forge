import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Search } from 'lucide-react';
import { CopyButton } from '../../core';
import { queryJsonString } from './jsonPathEngine';

const SAMPLE_DATA = `{
  "store": {
    "books": [
      { "title": "Clean Architecture", "price": 42, "inStock": true },
      { "title": "Designing Data-Intensive Applications", "price": 58, "inStock": true },
      { "title": "Refactoring", "price": 35, "inStock": false }
    ],
    "owner": "DevForge"
  }
}`;

const PRESET_QUERIES = [
  '$.store.books[*].title',
  '$.store.books[?(@.price > 40)].title',
  '$.store.books[-1]',
  '$..price',
];

export function JsonPathTab({ initialInput }: { initialInput?: string }) {
  const [jsonText, setJsonText] = useState(initialInput ?? SAMPLE_DATA);
  const [expression, setExpression] = useState('$.store.books[*].title');

  useEffect(() => {
    if (initialInput !== undefined) {
      setJsonText(initialInput);
    }
  }, [initialInput]);

  const queryResult = useMemo(() => {
    if (!jsonText.trim() || !expression.trim()) return null;
    return queryJsonString(jsonText, expression);
  }, [jsonText, expression]);

  return (
    <div className="flex flex-col gap-4">
      {/* Query bar */}
      <div
        className="space-y-2.5 rounded-xl border p-3"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'var(--bg-surface)',
        }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex min-w-60 flex-1 items-center gap-2 rounded-lg border px-3 py-1.5"
            style={{
              borderColor: 'var(--border-strong)',
              backgroundColor: 'var(--bg-code)',
            }}
          >
            <Search
              className="h-3.5 w-3.5 shrink-0"
              style={{ color: 'var(--accent)' }}
            />
            <input
              type="text"
              aria-label="JSONPath 表达式"
              value={expression}
              onChange={(e) => setExpression(e.target.value)}
              placeholder="例如: $.store.books[?(@.price > 40)].title"
              className="w-full bg-transparent text-xs font-mono-code outline-none"
              style={{ color: 'var(--text-primary)' }}
            />
          </div>
          <CopyButton
            text={queryResult?.ok ? queryResult.formatted : ''}
            label="复制匹配结果"
            disabled={!queryResult?.ok}
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span style={{ color: 'var(--text-secondary)' }}>常用示例:</span>
          {PRESET_QUERIES.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setExpression(preset)}
              className="rounded-md border px-2 py-0.5 font-mono-code cursor-pointer"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-elevated)',
                color: 'var(--text-primary)',
              }}
            >
              {preset}
            </button>
          ))}
        </div>
      </div>

      {/* Source & Results */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="df-jp-source"
            className="text-xs font-medium"
            style={{ color: 'var(--text-secondary)' }}
          >
            源 JSON 数据
          </label>
          <textarea
            id="df-jp-source"
            rows={16}
            spellCheck={false}
            value={jsonText}
            onChange={(e) => setJsonText(e.target.value)}
            className="w-full rounded-xl border p-3 text-xs font-mono-code outline-none resize-y"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-code)',
              color: 'var(--text-primary)',
            }}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs">
            <span
              className="font-medium"
              style={{ color: 'var(--text-secondary)' }}
            >
              查询结果
            </span>
            {queryResult?.ok && (
              <span
                className="font-mono-code"
                style={{ color: 'var(--success)' }}
              >
                命中 {queryResult.matches.length} 项
              </span>
            )}
          </div>

          {queryResult && !queryResult.ok ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border p-3.5 text-xs"
              style={{
                borderColor: 'var(--danger)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--danger)',
              }}
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{queryResult.error}</span>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <pre
                data-testid="jsonpath-output"
                className="min-h-48 max-h-72 overflow-auto rounded-xl border p-3.5 text-xs font-mono-code"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                }}
              >
                {queryResult?.ok ? queryResult.formatted : '[]'}
              </pre>

              {queryResult?.ok && queryResult.matches.length > 0 && (
                <div
                  className="max-h-44 overflow-auto rounded-xl border p-2.5 text-xs"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-surface)',
                  }}
                >
                  <div
                    className="mb-1.5 text-[11px] font-medium"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    命中路径清单
                  </div>
                  <ul className="space-y-1 font-mono-code">
                    {queryResult.matches.map((m, idx) => (
                      <li
                        key={`${m.path}:${idx}`}
                        className="flex items-baseline justify-between gap-2 rounded px-2 py-1"
                        style={{ backgroundColor: 'var(--bg-elevated)' }}
                      >
                        <span style={{ color: 'var(--accent)' }}>{m.path}</span>
                        <span
                          className="truncate max-w-[60%]"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {JSON.stringify(m.value)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
