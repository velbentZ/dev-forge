import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Clock,
  Globe,
  Pause,
  Play,
  RefreshCw,
} from 'lucide-react';
import { CopyButton, type ToolComponentProps } from '../../core';
import {
  parseDateTimePicker,
  parseTimestampInput,
  type TimestampUnit,
} from './timestampEngine';

export function TimestampConverter({ initialInput }: ToolComponentProps) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [clockRunning, setClockRunning] = useState(true);
  const [input, setInput] = useState<string>(
    () => initialInput?.trim() || String(Math.floor(Date.now() / 1000)),
  );
  const [unit, setUnit] = useState<TimestampUnit>('auto');
  const [pickerMode, setPickerMode] = useState<'local' | 'utc'>('local');

  useEffect(() => {
    if (initialInput !== undefined && initialInput.trim()) {
      setInput(initialInput.trim());
    }
  }, [initialInput]);

  useEffect(() => {
    if (!clockRunning) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [clockRunning]);

  const parsed = useMemo(
    () => parseTimestampInput(input, unit, nowMs),
    [input, unit, nowMs],
  );

  const liveSeconds = Math.floor(nowMs / 1000);
  const liveIso = new Date(nowMs).toISOString();

  const handleUseCurrent = () => {
    const current = Date.now();
    setNowMs(current);
    setInput(
      unit === 'milliseconds'
        ? String(current)
        : String(Math.floor(current / 1000)),
    );
  };

  const handlePickerChange = (value: string) => {
    const result = parseDateTimePicker(value, pickerMode, nowMs);
    if (result.ok) {
      setInput(
        unit === 'milliseconds'
          ? String(result.data.epochMs)
          : String(result.data.epochSeconds),
      );
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-5 md:p-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold tracking-tight">时间戳与多时区转换器</h1>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Unix 秒/毫秒时间戳 ↔ ISO 8601 / RFC 2822 / 多时区双向实时转换
          </p>
        </div>

        <button
          type="button"
          onClick={handleUseCurrent}
          className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer"
          style={{
            borderColor: 'var(--accent)',
            backgroundColor: 'var(--accent-soft)',
            color: 'var(--accent)',
          }}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>抓取当前时间戳</span>
        </button>
      </div>

      {/* Live Clock Bar */}
      <section
        aria-label="实时时钟"
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'var(--bg-surface)',
        }}
      >
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4" style={{ color: 'var(--accent)' }} />
            <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              当前实时时间
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 font-mono-code text-sm">
            <span className="font-bold" data-testid="live-unix-seconds">
              {liveSeconds}
            </span>
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
              (ms: {nowMs})
            </span>
            <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              {liveIso}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <CopyButton text={String(liveSeconds)} label="复制秒" />
          <CopyButton text={String(nowMs)} label="复制毫秒" />
          <button
            type="button"
            onClick={() => setClockRunning((prev) => !prev)}
            aria-label={clockRunning ? '暂停实时时钟' : '继续实时时钟'}
            className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-elevated)',
              color: 'var(--text-primary)',
            }}
          >
            {clockRunning ? (
              <>
                <Pause className="h-3.5 w-3.5" />
                <span>暂停</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                <span>继续</span>
              </>
            )}
          </button>
        </div>
      </section>

      {/* Bidirectional Input Panel */}
      <section
        className="grid gap-4 rounded-xl border p-4 md:grid-cols-2"
        style={{
          borderColor: !parsed.ok ? 'var(--danger)' : 'var(--border-subtle)',
          backgroundColor: 'var(--bg-surface)',
        }}
      >
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="df-ts-input"
              className="text-xs font-semibold"
              style={{ color: 'var(--text-secondary)' }}
            >
              时间戳或日期字符串（支持 Unix s/ms、ISO 8601、RFC 2822）
            </label>
            <select
              aria-label="时间戳单位"
              value={unit}
              onChange={(e) => setUnit(e.target.value as TimestampUnit)}
              className="rounded-md border px-2 py-1 text-xs outline-none"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-elevated)',
                color: 'var(--text-primary)',
              }}
            >
              <option value="auto">自动识别单位</option>
              <option value="seconds">按秒（s）</option>
              <option value="milliseconds">按毫秒（ms）</option>
            </select>
          </div>
          <input
            id="df-ts-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            spellCheck={false}
            placeholder="例如 1700000000 或 2024-06-15T12:30:00Z"
            className="w-full rounded-lg border px-3 py-2.5 text-sm font-mono-code outline-none"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-code)',
              color: 'var(--text-primary)',
            }}
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="df-ts-picker"
              className="text-xs font-semibold"
              style={{ color: 'var(--text-secondary)' }}
            >
              日期选择器（反向生成时间戳）
            </label>
            <div className="inline-flex rounded-md border overflow-hidden text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
              {(['local', 'utc'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPickerMode(m)}
                  className="px-2 py-1 cursor-pointer"
                  style={{
                    backgroundColor:
                      pickerMode === m ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                    color: pickerMode === m ? 'var(--accent)' : 'var(--text-secondary)',
                  }}
                >
                  {m === 'local' ? '本地' : 'UTC'}
                </button>
              ))}
            </div>
          </div>
          <input
            id="df-ts-picker"
            type="datetime-local"
            step={1}
            value={
              parsed.ok
                ? pickerMode === 'utc'
                  ? parsed.data.utcDateTimeInput
                  : parsed.data.localDateTimeInput
                : ''
            }
            onChange={(e) => handlePickerChange(e.target.value)}
            className="w-full rounded-lg border px-3 py-2.5 text-sm font-mono-code outline-none"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-code)',
              color: 'var(--text-primary)',
            }}
          />
        </div>

        {!parsed.ok && (
          <div
            role="status"
            className="md:col-span-2 flex items-center gap-2 rounded-lg p-3 text-xs font-medium"
            style={{
              backgroundColor: 'var(--bg-code)',
              color: 'var(--danger)',
            }}
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{parsed.error}</span>
          </div>
        )}
      </section>

      {/* Standard Formats */}
      {parsed.ok && (
        <>
          <section
            data-testid="timestamp-results"
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
          >
            {[
              { label: 'Unix 秒（10 位）', value: String(parsed.data.epochSeconds) },
              { label: 'Unix 毫秒（13 位）', value: String(parsed.data.epochMs) },
              { label: 'ISO 8601 (UTC)', value: parsed.data.isoUtc },
              { label: 'RFC 2822', value: parsed.data.rfc2822 },
              { label: '相对时间', value: parsed.data.relativeZh },
              {
                label: '识别模式',
                value:
                  parsed.data.detectedMode === 'seconds'
                    ? 'Unix 秒'
                    : parsed.data.detectedMode === 'milliseconds'
                      ? 'Unix 毫秒'
                      : '日期字符串',
              },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between gap-2 rounded-xl border p-3.5"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface)',
                }}
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                    {item.label}
                  </div>
                  <div className="truncate font-mono-code text-sm font-semibold mt-0.5">
                    {item.value}
                  </div>
                </div>
                <CopyButton text={item.value} label="复制" />
              </div>
            ))}
          </section>

          {/* Multi-Timezone Table */}
          <section
            className="rounded-xl border p-4 space-y-3"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-surface)',
            }}
          >
            <h2 className="inline-flex items-center gap-1.5 text-xs font-semibold">
              <Globe className="h-4 w-4" style={{ color: 'var(--accent)' }} />
              <span>常用时区对照</span>
            </h2>

            <div
              className="divide-y rounded-lg border overflow-hidden"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              {parsed.data.timezones.map((tz, idx) => (
                <div
                  key={tz.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor:
                      idx % 2 === 0 ? 'var(--bg-surface)' : 'var(--bg-code)',
                  }}
                >
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{tz.label}</span>
                    <span
                      className="rounded px-1.5 py-0.5 font-mono-code text-[11px]"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      {tz.offset}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono-code font-semibold">{tz.formatted}</span>
                    <CopyButton text={tz.formatted} label="复制" />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
