import { useState } from 'react';
import { CaseSensitive, FileDiff } from 'lucide-react';
import type { ToolComponentProps } from '../../core';
import { CaseConverterTab } from './CaseConverterTab';
import { TextDiffTab } from './TextDiffTab';

type SubTab = 'diff' | 'case';

export function TextDiffCase({ initialInput }: ToolComponentProps) {
  const [activeTab, setActiveTab] = useState<SubTab>('diff');

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-5 md:p-6">
      {/* Header + Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold tracking-tight">文本 Diff 与命名风格转换</h1>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            纯前端 LCS 行级差异高亮对比，以及 7 种常用编程命名风格一键批量互转
          </p>
        </div>

        <div
          role="tablist"
          aria-label="文本工具模式"
          className="inline-flex rounded-xl border p-1"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-elevated)',
          }}
        >
          {[
            { id: 'diff' as const, label: '行级文本 Diff', icon: FileDiff },
            { id: 'case' as const, label: '命名风格转换', icon: CaseSensitive },
          ].map((tab) => {
            const Icon = tab.icon;
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveTab(tab.id)}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors"
                style={{
                  backgroundColor: isSelected ? 'var(--bg-surface)' : 'transparent',
                  color: isSelected ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {activeTab === 'diff' ? (
        <TextDiffTab initialLeft={initialInput} />
      ) : (
        <CaseConverterTab initialText={initialInput} />
      )}
    </div>
  );
}
