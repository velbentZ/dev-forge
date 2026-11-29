import { useEffect, useMemo, useState } from 'react';
import { Fingerprint, RefreshCw } from 'lucide-react';
import { CopyButton, type ToolComponentProps } from '../../core';
import {
  generateIdBatch,
  inspectId,
  type IdFormatType,
} from './idEngine';

const TYPE_OPTIONS: { id: IdFormatType; label: string; hint: string }[] = [
  { id: 'uuid-v7', label: 'UUID v7', hint: '时间戳单调递增（推荐主键）' },
  { id: 'uuid-v4', label: 'UUID v4', hint: '随机 RFC 4122 标识符' },
  { id: 'ulid', label: 'ULID', hint: '26 位 Crockford Base32 排序 ID' },
];

export function IdGenerator({ initialInput }: ToolComponentProps) {
  const [idType, setIdType] = useState<IdFormatType>('uuid-v7');
  const [count, setCount] = useState<number>(10);
  const [uppercase, setUppercase] = useState<boolean>(false);
  const [hyphens, setHyphens] = useState<boolean>(true);
  const [seedTick, setSeedTick] = useState<number>(0);
  const [inspectInput, setInspectInput] = useState<string>(
    () => initialInput?.trim() ?? '',
  );

  useEffect(() => {
    if (initialInput !== undefined && initialInput.trim()) {
      setInspectInput(initialInput.trim());
    }
  }, [initialInput]);

  const ids = useMemo(
    () =>
      generateIdBatch({
        type: idType,
        count,
        uppercase,
        hyphens,
      }),
    // seedTick intentionally triggers regeneration
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [idType, count, uppercase, hyphens, seedTick],
  );

  const joinedOutput = ids.join('\n');
  const inspectedInfo = inspectInput.trim() ? inspectId(inspectInput) : null;
  const sampleInfo = ids[0] ? inspectId(ids[0]) : null;

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-5 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold tracking-tight">UUID / ULID 批量生成器</h1>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            支持 UUID v4、RFC 9562 单调递增 UUID v7 与 26 位 ULID，一次可生成 1–100 条
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSeedTick((t) => t + 1)}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer"
            style={{
              borderColor: 'var(--accent)',
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent)',
            }}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>重新生成</span>
          </button>
          <CopyButton text={joinedOutput} label="复制全部" />
        </div>
      </div>

      {/* Controls */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'var(--bg-surface)',
        }}
      >
        <div className="flex flex-wrap items-center gap-2">
          {TYPE_OPTIONS.map((opt) => {
            const active = idType === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setIdType(opt.id);
                  setUppercase(opt.id === 'ulid');
                }}
                className="rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer"
                style={{
                  borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                  color: active ? 'var(--accent)' : 'var(--text-primary)',
                }}
                title={opt.hint}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          <label className="inline-flex items-center gap-1.5">
            <span style={{ color: 'var(--text-secondary)' }}>数量 (1–100):</span>
            <input
              aria-label="生成数量"
              type="number"
              min={1}
              max={100}
              value={count}
              onChange={(e) => {
                const parsed = Number.parseInt(e.target.value, 10);
                setCount(Number.isNaN(parsed) ? 1 : Math.min(100, Math.max(1, parsed)));
              }}
              className="w-20 rounded-lg border px-2 py-1 text-xs font-mono-code outline-none"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-elevated)',
                color: 'var(--text-primary)',
              }}
            />
          </label>

          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={uppercase}
              onChange={(e) => setUppercase(e.target.checked)}
            />
            <span>大写</span>
          </label>

          {idType !== 'ulid' && (
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={hyphens}
                onChange={(e) => setHyphens(e.target.checked)}
              />
              <span>包含连字符 (-)</span>
            </label>
          )}
        </div>
      </div>

      {/* Info strip */}
      {/* Optional ID Inspector (populated via clipboard detection or manual paste) */}
      <section
        className="rounded-xl border p-3.5 space-y-2 text-xs"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'var(--bg-surface)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="df-id-inspect"
            className="font-semibold"
            style={{ color: 'var(--text-secondary)' }}
          >
            UUID / ULID 解析检视
          </label>
          {inspectedInfo && (
            <span
              data-testid="inspected-id-summary"
              className="font-mono-code font-medium"
              style={{ color: 'var(--accent)' }}
            >
              {inspectedInfo.type}
              {inspectedInfo.timestampIso ? ` · ${inspectedInfo.timestampIso}` : ''}
            </span>
          )}
        </div>
        <input
          id="df-id-inspect"
          type="text"
          value={inspectInput}
          onChange={(e) => setInspectInput(e.target.value)}
          spellCheck={false}
          placeholder="粘贴任意 UUID v4 / UUID v7 / ULID 以解析版本与内嵌时间戳..."
          className="w-full rounded-lg border px-3 py-2 font-mono-code text-xs outline-none"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-code)',
            color: 'var(--text-primary)',
          }}
        />
      </section>

      {sampleInfo && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--text-secondary)',
          }}
        >
          <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: 'var(--text-primary)' }}>
            <Fingerprint className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
            <span>
              当前类型：{sampleInfo.type} · 共 {ids.length} 条
            </span>
          </span>
          {sampleInfo.timestampIso && (
            <span className="font-mono-code text-[11px]">
              首条内嵌时间戳：{sampleInfo.timestampIso}
            </span>
          )}
        </div>
      )}

      {/* Results list */}
      <div
        className="rounded-xl border divide-y overflow-hidden"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'var(--bg-surface)',
        }}
      >
        {ids.map((id, idx) => (
          <div
            key={`${id}-${idx}`}
            className="flex items-center justify-between gap-3 px-4 py-2 text-xs"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="w-7 text-right font-mono-code text-[11px] shrink-0"
                style={{ color: 'var(--text-muted)' }}
              >
                {idx + 1}.
              </span>
              <span
                data-testid="generated-id-item"
                className="font-mono-code truncate select-all"
                style={{ color: 'var(--text-primary)' }}
              >
                {id}
              </span>
            </div>
            <CopyButton text={id} label="复制" />
          </div>
        ))}
      </div>
    </div>
  );
}
