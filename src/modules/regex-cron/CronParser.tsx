import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { CopyButton, type ToolComponentProps } from '../../core';
import {
  CRON_PRESETS,
  getNextCronRuns,
  parseCron,
} from './cronEngine';

const DEFAULT_CRON = '0 9 * * 1-5';

function formatRunLocal(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())} (${weekdays[date.getDay()]})`;
}

export function CronParser({ initialInput }: ToolComponentProps) {
  const [expression, setExpression] = useState<string>(
    initialInput?.trim() || DEFAULT_CRON,
  );
  const [runCount, setRunCount] = useState<number>(10);

  useEffect(() => {
    if (initialInput !== undefined && initialInput.trim()) {
      setExpression(initialInput.trim());
    }
  }, [initialInput]);

  const parsed = useMemo(
    () => (expression.trim() ? parseCron(expression) : null),
    [expression],
  );

  const schedule = useMemo(() => {
    if (!parsed?.ok) return null;
    return getNextCronRuns(parsed.data, runCount);
  }, [parsed, runCount]);

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-5 md:p-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold tracking-tight">Cron 表达式解析器</h1>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            支持标准 5 段式、含秒 6 段式与常见宏（@daily/@hourly 等），实时输出中文语义与未来触发时间
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="inline-flex items-center gap-1.5 text-xs">
            <span style={{ color: 'var(--text-secondary)' }}>预测次数:</span>
            <select
              aria-label="预测触发次数"
              value={String(runCount)}
              onChange={(e) => setRunCount(Number(e.target.value))}
              className="rounded-lg border px-2.5 py-1.5 text-xs outline-none"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-elevated)',
                color: 'var(--text-primary)',
              }}
            >
              <option value="5">未来 5 次</option>
              <option value="10">未来 10 次</option>
              <option value="20">未来 20 次</option>
            </select>
          </label>

          <button
            type="button"
            onClick={() => setExpression('')}
            aria-label="清空 Cron"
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
            text={expression.trim()}
            label="复制表达式"
            disabled={!expression.trim()}
          />
        </div>
      </div>

      {/* Presets */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span
          className="inline-flex items-center gap-1 text-xs mr-1"
          style={{ color: 'var(--text-muted)' }}
        >
          <Sparkles className="h-3.5 w-3.5" />
          常用预设:
        </span>
        {CRON_PRESETS.map((preset) => (
          <button
            key={preset.expression}
            type="button"
            title={preset.hint}
            onClick={() => setExpression(preset.expression)}
            className="rounded-lg border px-2.5 py-1 text-xs cursor-pointer transition-colors"
            style={{
              borderColor:
                expression.trim() === preset.expression
                  ? 'var(--accent)'
                  : 'var(--border-subtle)',
              backgroundColor:
                expression.trim() === preset.expression
                  ? 'var(--accent-soft)'
                  : 'var(--bg-surface)',
              color:
                expression.trim() === preset.expression
                  ? 'var(--accent)'
                  : 'var(--text-secondary)',
            }}
          >
            {preset.label}
          </button>
        ))}
      </div>

      {/* Expression Input */}
      <div
        className="rounded-xl border p-4 space-y-3"
        style={{
          borderColor:
            parsed && !parsed.ok ? 'var(--danger)' : 'var(--border-subtle)',
          backgroundColor: 'var(--bg-surface)',
        }}
      >
        <label
          htmlFor="df-cron-input"
          className="block text-xs font-medium"
          style={{ color: 'var(--text-secondary)' }}
        >
          Cron 表达式（5 段：分 时 日 月 周 ｜ 6 段：秒 分 时 日 月 周）
        </label>
        <input
          id="df-cron-input"
          type="text"
          value={expression}
          onChange={(e) => setExpression(e.target.value)}
          spellCheck={false}
          placeholder="例如: 0 9 * * 1-5 或 */15 * * * * *"
          className="w-full rounded-xl border px-4 py-3 text-base font-semibold tracking-wider font-mono-code outline-none"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-code)',
            color: 'var(--text-primary)',
          }}
        />

        {/* Semantic description or error */}
        {parsed && (
          <div
            role="status"
            data-testid="cron-semantic-output"
            className="flex items-start gap-2 rounded-lg p-3 text-sm font-medium"
            style={{
              backgroundColor: parsed.ok
                ? 'var(--accent-soft)'
                : 'var(--bg-code)',
              color: parsed.ok ? 'var(--accent)' : 'var(--danger)',
            }}
          >
            {parsed.ok ? (
              <>
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <div>{parsed.data.descriptionZh}</div>
                  <div
                    className="text-xs font-normal font-mono-code"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    模式：{parsed.data.hasSeconds ? '6 段式（含秒）' : '5 段标准式'}
                    {parsed.data.macro
                      ? ` · 宏展开为 ${parsed.data.normalized}`
                      : ''}
                  </div>
                </div>
              </>
            ) : (
              <>
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{parsed.error}</span>
              </>
            )}
          </div>
        )}
      </div>

      {/* Field Breakdown */}
      {parsed?.ok && (
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {parsed.data.fields.map((field) => (
            <div
              key={field.kind}
              className="rounded-xl border p-3 space-y-1.5"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-surface)',
              }}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold" style={{ color: 'var(--text-secondary)' }}>
                  {field.label}
                </span>
                <code
                  className="rounded px-1.5 py-0.5 font-mono-code font-semibold"
                  style={{
                    backgroundColor: 'var(--bg-code)',
                    color: 'var(--accent)',
                  }}
                >
                  {field.raw}
                </code>
              </div>
              <div className="text-xs leading-snug" style={{ color: 'var(--text-primary)' }}>
                {field.descriptionZh}
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Next Runs */}
      {parsed?.ok && schedule && (
        <section
          className="rounded-xl border p-4 space-y-3"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-surface)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="inline-flex items-center gap-1.5 text-xs font-semibold">
              <CalendarClock className="h-4 w-4" style={{ color: 'var(--accent)' }} />
              <span>未来 {runCount} 次预计触发时间（本地时区）</span>
            </h2>
            {schedule.ok && (
              <CopyButton
                text={schedule.runs.map(formatRunLocal).join('\n')}
                label="复制全部时间"
              />
            )}
          </div>

          {schedule.ok ? (
            <ol
              data-testid="cron-next-runs"
              className="divide-y rounded-lg border overflow-hidden"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              {schedule.runs.map((run, idx) => (
                <li
                  key={run.getTime()}
                  className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 text-xs"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor:
                      idx % 2 === 0 ? 'var(--bg-surface)' : 'var(--bg-code)',
                  }}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="inline-flex h-5 w-5 items-center justify-center rounded-full font-mono-code text-[11px]"
                      style={{
                        backgroundColor: 'var(--accent-soft)',
                        color: 'var(--accent)',
                      }}
                    >
                      {idx + 1}
                    </span>
                    <span className="font-mono-code font-medium">
                      {formatRunLocal(run)}
                    </span>
                  </div>
                  <span
                    className="inline-flex items-center gap-1 font-mono-code text-[11px]"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    <Clock className="h-3 w-3" />
                    {run.toISOString()}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <div
              className="flex items-center gap-2 rounded-lg p-3 text-xs font-medium"
              style={{
                backgroundColor: 'var(--bg-code)',
                color: 'var(--danger)',
              }}
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{schedule.error}</span>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
