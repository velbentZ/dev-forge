import { useMemo, useState } from 'react';
import { ArrowLeftRight, CheckCircle2, XCircle } from 'lucide-react';
import {
  calculateWcagContrast,
  parseColor,
  type ColorRepresentations,
} from './colorEngine';

interface WcagContrastPanelProps {
  currentColor: ColorRepresentations;
}

export function WcagContrastPanel({ currentColor }: WcagContrastPanelProps) {
  const [fgInput, setFgInput] = useState('#0f172a');
  const [bgInput, setBgInput] = useState('#ffffff');

  const fgParsed = useMemo(() => parseColor(fgInput), [fgInput]);
  const bgParsed = useMemo(() => parseColor(bgInput), [bgInput]);

  const contrast = useMemo(() => {
    if (!fgParsed.ok || !bgParsed.ok) return null;
    return calculateWcagContrast(fgParsed.data.rgba, bgParsed.data.rgba);
  }, [fgParsed, bgParsed]);

  const handleSwap = () => {
    setFgInput(bgInput);
    setBgInput(fgInput);
  };

  const fgCss = fgParsed.ok ? fgParsed.data.rgbCss : '#0f172a';
  const bgCss = bgParsed.ok ? bgParsed.data.rgbCss : '#ffffff';

  return (
    <section
      aria-label="WCAG 2.1 对比度检查器"
      className="rounded-xl border p-4 space-y-4"
      style={{
        borderColor: 'var(--border-subtle)',
        backgroundColor: 'var(--bg-surface)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">WCAG 2.1 对比度检查器（AA / AAA）</h2>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            校验前景色与背景色在正文（≥4.5 / ≥7.0）和大字（≥3.0 / ≥4.5）下的可读性达标状态
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFgInput(currentColor.hex6)}
            className="rounded-lg border px-2.5 py-1.5 text-xs cursor-pointer"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-elevated)',
              color: 'var(--text-primary)',
            }}
          >
            主色 → 前景
          </button>
          <button
            type="button"
            onClick={() => setBgInput(currentColor.hex6)}
            className="rounded-lg border px-2.5 py-1.5 text-xs cursor-pointer"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-elevated)',
              color: 'var(--text-primary)',
            }}
          >
            主色 → 背景
          </button>
          <button
            type="button"
            onClick={handleSwap}
            aria-label="互换前景色与背景色"
            className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer"
            style={{
              borderColor: 'var(--accent)',
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent)',
            }}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            <span>互换颜色</span>
          </button>
        </div>
      </div>

      {/* Foreground & Background Inputs */}
      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="df-wcag-fg"
            className="block text-xs font-medium"
            style={{ color: 'var(--text-secondary)' }}
          >
            前景色（文字）
          </label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              aria-label="选择前景色"
              value={fgParsed.ok ? fgParsed.data.hex6 : '#0f172a'}
              onChange={(e) => setFgInput(e.target.value)}
              className="h-9 w-11 shrink-0 cursor-pointer rounded-lg border p-0.5"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-code)',
              }}
            />
            <input
              id="df-wcag-fg"
              type="text"
              value={fgInput}
              onChange={(e) => setFgInput(e.target.value)}
              spellCheck={false}
              className="w-full rounded-lg border px-3 py-2 text-xs font-mono-code outline-none"
              style={{
                borderColor: !fgParsed.ok ? 'var(--danger)' : 'var(--border-subtle)',
                backgroundColor: 'var(--bg-code)',
                color: 'var(--text-primary)',
              }}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="df-wcag-bg"
            className="block text-xs font-medium"
            style={{ color: 'var(--text-secondary)' }}
          >
            背景色
          </label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              aria-label="选择背景色"
              value={bgParsed.ok ? bgParsed.data.hex6 : '#ffffff'}
              onChange={(e) => setBgInput(e.target.value)}
              className="h-9 w-11 shrink-0 cursor-pointer rounded-lg border p-0.5"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-code)',
              }}
            />
            <input
              id="df-wcag-bg"
              type="text"
              value={bgInput}
              onChange={(e) => setBgInput(e.target.value)}
              spellCheck={false}
              className="w-full rounded-lg border px-3 py-2 text-xs font-mono-code outline-none"
              style={{
                borderColor: !bgParsed.ok ? 'var(--danger)' : 'var(--border-subtle)',
                backgroundColor: 'var(--bg-code)',
                color: 'var(--text-primary)',
              }}
            />
          </div>
        </div>
      </div>

      {/* Preview + Ratio + Badges */}
      {contrast && (
        <div className="grid gap-4 md:grid-cols-2">
          <div
            data-testid="wcag-live-preview"
            className="flex flex-col justify-center rounded-xl border p-4 space-y-1.5"
            style={{
              borderColor: 'var(--border-strong)',
              backgroundColor: bgCss,
              color: fgCss,
            }}
          >
            <div className="text-lg font-bold">大字预览 18px Bold · DevForge</div>
            <div className="text-sm">
              正文示例 14px Regular：快速验证文字与背景的真实无障碍可读性。
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-baseline justify-between">
              <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                对比度比率
              </span>
              <div className="flex items-center gap-2">
                <span
                  data-testid="wcag-ratio"
                  className="font-mono-code text-xl font-bold"
                >
                  {contrast.ratioFormatted}
                </span>
                <span
                  className="rounded-md px-2 py-0.5 text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    color:
                      contrast.grade === 'AAA' || contrast.grade === 'AA'
                        ? 'var(--success)'
                        : contrast.grade === 'AA 大字'
                          ? 'var(--warning)'
                          : 'var(--danger)',
                  }}
                >
                  {contrast.grade}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              {[
                { label: 'AA 正文 (≥4.5)', pass: contrast.aaNormal },
                { label: 'AA 大字 (≥3.0)', pass: contrast.aaLarge },
                { label: 'AAA 正文 (≥7.0)', pass: contrast.aaaNormal },
                { label: 'AAA 大字 (≥4.5)', pass: contrast.aaaLarge },
              ].map((badge) => (
                <div
                  key={badge.label}
                  className="flex items-center justify-between rounded-lg border px-2.5 py-2"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-code)',
                  }}
                >
                  <span>{badge.label}</span>
                  <span
                    className="inline-flex items-center gap-1 font-semibold"
                    style={{
                      color: badge.pass ? 'var(--success)' : 'var(--danger)',
                    }}
                  >
                    {badge.pass ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        通过
                      </>
                    ) : (
                      <>
                        <XCircle className="h-3.5 w-3.5" />
                        未通过
                      </>
                    )}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
