import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { CopyButton, type ToolComponentProps } from '../../core';
import {
  ALL_REGEX_FLAGS,
  buildFlagsString,
  executeRegex,
  type RegexFlag,
} from './regexEngine';
import { RegexMatchesTable } from './RegexMatchesTable';
import { REGEX_CHEAT_SHEET, REGEX_PRESETS } from './regexPresets';

const DEFAULT_PRESET = REGEX_PRESETS[0];

function normalizeIncomingPattern(raw: string): string {
  const trimmed = raw.trim();
  const literal = trimmed.match(/^\/(.+)\/[gimsuy]*$/s);
  return literal ? literal[1] : trimmed;
}

export function RegexTester({ initialInput }: ToolComponentProps) {
  const [pattern, setPattern] = useState<string>(() =>
    initialInput?.trim()
      ? normalizeIncomingPattern(initialInput)
      : DEFAULT_PRESET.pattern,
  );
  const [flags, setFlags] = useState<RegexFlag[]>([...DEFAULT_PRESET.flags]);
  const [testText, setTestText] = useState<string>(DEFAULT_PRESET.sampleText);
  const [showCheatSheet, setShowCheatSheet] = useState<boolean>(false);

  useEffect(() => {
    if (initialInput !== undefined && initialInput.trim()) {
      setPattern(normalizeIncomingPattern(initialInput));
    }
  }, [initialInput]);

  const toggleFlag = (flag: RegexFlag) => {
    setFlags((prev) =>
      prev.includes(flag) ? prev.filter((f) => f !== flag) : [...prev, flag],
    );
  };

  const result = useMemo(
    () => executeRegex(pattern, flags, testText),
    [pattern, flags, testText],
  );

  const flagString = buildFlagsString(flags);
  const literalText = pattern ? `/${pattern}/${flagString}` : '';

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-5 md:p-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold tracking-tight">正则表达式测试器</h1>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            实时匹配高亮、数字与命名捕获组表格、标志位切换与常用正则速查预设
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCheatSheet((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer"
            style={{
              borderColor: showCheatSheet
                ? 'var(--accent)'
                : 'var(--border-subtle)',
              backgroundColor: showCheatSheet
                ? 'var(--accent-soft)'
                : 'var(--bg-elevated)',
              color: showCheatSheet ? 'var(--accent)' : 'var(--text-primary)',
            }}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>{showCheatSheet ? '收起速查表' : '正则速查表'}</span>
          </button>
          <CopyButton text={literalText} label="复制字面量" disabled={!pattern} />
        </div>
      </div>

      {/* Presets bar */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span
          className="inline-flex items-center gap-1 text-xs mr-1"
          style={{ color: 'var(--text-muted)' }}
        >
          <Sparkles className="h-3.5 w-3.5" />
          常用预设:
        </span>
        {REGEX_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => {
              setPattern(preset.pattern);
              setFlags([...preset.flags]);
              setTestText(preset.sampleText);
            }}
            className="rounded-lg border px-2.5 py-1 text-xs cursor-pointer transition-colors"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-secondary)',
            }}
          >
            {preset.label}
          </button>
        ))}
      </div>

      {/* Pattern & flags input */}
      <div
        className="rounded-xl border p-3.5 space-y-3"
        style={{
          borderColor: !result.ok ? 'var(--danger)' : 'var(--border-subtle)',
          backgroundColor: 'var(--bg-surface)',
        }}
      >
        <div className="flex flex-col gap-2 md:flex-row md:items-center">
          <div
            className="flex flex-1 items-center rounded-lg border px-3 py-2 font-mono-code text-xs"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-code)',
            }}
          >
            <span style={{ color: 'var(--text-muted)' }}>/</span>
            <input
              aria-label="正则表达式"
              type="text"
              value={pattern}
              onChange={(e) => setPattern(e.target.value)}
              spellCheck={false}
              placeholder="输入正则表达式，例如 (?<year>\\d{4})-(\\d{2})"
              className="flex-1 bg-transparent px-1.5 outline-none"
              style={{ color: 'var(--text-primary)' }}
            />
            <span style={{ color: 'var(--text-muted)' }}>/{flagString}</span>
          </div>

          <div
            className="flex items-center gap-1.5"
            role="group"
            aria-label="正则标志位"
          >
            {ALL_REGEX_FLAGS.map(({ flag, label, description }) => {
              const active = flags.includes(flag);
              return (
                <button
                  key={flag}
                  type="button"
                  aria-pressed={active}
                  title={description}
                  onClick={() => toggleFlag(flag)}
                  className="h-8 w-8 rounded-lg border font-mono-code text-xs font-semibold cursor-pointer"
                  style={{
                    borderColor: active
                      ? 'var(--accent)'
                      : 'var(--border-subtle)',
                    backgroundColor: active
                      ? 'var(--accent-soft)'
                      : 'var(--bg-elevated)',
                    color: active ? 'var(--accent)' : 'var(--text-secondary)',
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Status */}
        <div role="status" className="flex flex-wrap items-center justify-between gap-2 text-xs">
          {result.ok ? (
            <span
              className="inline-flex items-center gap-1.5 font-medium"
              style={{
                color:
                  result.matches.length > 0
                    ? 'var(--success)'
                    : 'var(--text-secondary)',
              }}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>
                匹配到 {result.matches.length} 项
                {result.truncated ? '（已截断前 500 项）' : ''}
              </span>
            </span>
          ) : (
            <span
              className="inline-flex items-center gap-1.5 font-medium"
              style={{ color: 'var(--danger)' }}
            >
              <AlertCircle className="h-3.5 w-3.5" />
              <span>语法错误：{result.error}</span>
            </span>
          )}
          {result.ok && (
            <span className="font-mono-code text-[11px]" style={{ color: 'var(--text-muted)' }}>
              耗时 {result.elapsedMs} ms
            </span>
          )}
        </div>
      </div>

      {/* Collapsible Cheat Sheet */}
      {showCheatSheet && (
        <section
          className="rounded-xl border p-4 space-y-2.5"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-surface)',
          }}
        >
          <h2 className="text-xs font-semibold">常用正则语法速查</h2>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 text-xs">
            {REGEX_CHEAT_SHEET.map((item) => (
              <div
                key={item.token}
                className="flex items-start gap-2 rounded-lg p-2"
                style={{ backgroundColor: 'var(--bg-code)' }}
              >
                <code
                  className="font-mono-code font-semibold shrink-0"
                  style={{ color: 'var(--accent)' }}
                >
                  {item.token}
                </code>
                <span style={{ color: 'var(--text-secondary)' }}>
                  {item.meaning}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Test text & Highlight preview */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="df-regex-text"
              className="text-xs font-medium"
              style={{ color: 'var(--text-secondary)' }}
            >
              测试文本
            </label>
            <button
              type="button"
              onClick={() => setTestText('')}
              className="inline-flex items-center gap-1 text-[11px] cursor-pointer"
              style={{ color: 'var(--text-muted)' }}
            >
              <Trash2 className="h-3 w-3" />
              清空
            </button>
          </div>
          <textarea
            id="df-regex-text"
            value={testText}
            onChange={(e) => setTestText(e.target.value)}
            rows={10}
            spellCheck={false}
            placeholder="输入待匹配的测试文本..."
            className="w-full rounded-xl border p-3.5 text-xs leading-relaxed font-mono-code outline-none resize-y"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-code)',
              color: 'var(--text-primary)',
            }}
          />
        </div>

        <div className="space-y-1.5">
          <div className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            实时匹配高亮预览
          </div>
          <div
            data-testid="regex-highlight-preview"
            className="min-h-[212px] max-h-[320px] overflow-auto whitespace-pre-wrap break-all rounded-xl border p-3.5 text-xs leading-relaxed font-mono-code"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-primary)',
            }}
          >
            {result.ok && result.segments.length > 0 ? (
              result.segments.map((seg, idx) =>
                seg.isMatch ? (
                  <mark
                    key={idx}
                    className="rounded px-0.5 font-medium"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent)',
                    }}
                  >
                    {seg.text}
                  </mark>
                ) : (
                  <span key={idx}>{seg.text}</span>
                ),
              )
            ) : (
              <span style={{ color: 'var(--text-muted)' }}>
                匹配结果高亮将显示在此...
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Matches & Capture groups table */}
      {result.ok && <RegexMatchesTable matches={result.matches} />}
    </div>
  );
}
