import { useState } from 'react';
import { Braces, GitCompare, SearchCode } from 'lucide-react';
import type { ToolComponentProps } from '../../core';
import { DiffTab } from './DiffTab';
import { FormatTab } from './FormatTab';
import { JsonPathTab } from './JsonPathTab';

type JsonTabId = 'format' | 'diff' | 'jsonpath';

const TABS: { id: JsonTabId; label: string; icon: typeof Braces }[] = [
  { id: 'format', label: '格式化 / 校验', icon: Braces },
  { id: 'diff', label: '结构化 Diff', icon: GitCompare },
  { id: 'jsonpath', label: 'JSONPath 查询', icon: SearchCode },
];

export function JsonWorkbenchComponent({ initialInput }: ToolComponentProps) {
  const [activeTab, setActiveTab] = useState<JsonTabId>('format');

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-5 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold tracking-tight">JSON 工作台</h1>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            格式化、压缩、递归键排序、语法错误精确定位、结构化差异对比与 JSONPath 实时查询
          </p>
        </div>

        <div
          role="tablist"
          aria-label="JSON 工具模式"
          className="inline-flex rounded-xl border p-1"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-surface)',
          }}
        >
          {TABS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(id)}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer"
                style={{
                  backgroundColor: active
                    ? 'var(--accent-soft)'
                    : 'transparent',
                  color: active ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {activeTab === 'format' && <FormatTab initialInput={initialInput} />}
      {activeTab === 'diff' && <DiffTab />}
      {activeTab === 'jsonpath' && <JsonPathTab initialInput={initialInput} />}
    </div>
  );
}
