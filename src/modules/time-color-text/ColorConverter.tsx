import { useEffect, useState } from 'react';
import { AlertCircle, Palette } from 'lucide-react';
import { CopyButton, type ToolComponentProps } from '../../core';
import {
  buildColorRepresentations,
  hslToRgb,
  parseColor,
  PRESET_SWATCHES,
  type ColorRepresentations,
} from './colorEngine';
import { WcagContrastPanel } from './WcagContrastPanel';

const DEFAULT_COLOR = buildColorRepresentations({ r: 234, g: 88, b: 12, a: 1 });

export function ColorConverter({ initialInput }: ToolComponentProps) {
  const [color, setColor] = useState<ColorRepresentations>(() => {
    if (initialInput?.trim()) {
      const parsed = parseColor(initialInput.trim());
      if (parsed.ok) return parsed.data;
    }
    return DEFAULT_COLOR;
  });

  const [hexDraft, setHexDraft] = useState(color.hex6);
  const [rgbDraft, setRgbDraft] = useState(color.rgbCss);
  const [hslDraft, setHslDraft] = useState(color.hslCss);
  const [error, setError] = useState<string | null>(null);

  const syncAllFrom = (next: ColorRepresentations) => {
    setColor(next);
    setHexDraft(next.rgba.a < 1 ? next.hex8 : next.hex6);
    setRgbDraft(next.rgbCss);
    setHslDraft(next.hslCss);
    setError(null);
  };

  useEffect(() => {
    if (initialInput !== undefined && initialInput.trim()) {
      const parsed = parseColor(initialInput.trim());
      if (parsed.ok) {
        syncAllFrom(parsed.data);
      }
    }
  }, [initialInput]);

  const handleTextEdit = (
    raw: string,
    field: 'hex' | 'rgb' | 'hsl',
  ) => {
    if (field === 'hex') setHexDraft(raw);
    if (field === 'rgb') setRgbDraft(raw);
    if (field === 'hsl') setHslDraft(raw);

    const parsed = parseColor(raw);
    if (parsed.ok) {
      setColor(parsed.data);
      if (field !== 'hex') {
        setHexDraft(parsed.data.rgba.a < 1 ? parsed.data.hex8 : parsed.data.hex6);
      }
      if (field !== 'rgb') setRgbDraft(parsed.data.rgbCss);
      if (field !== 'hsl') setHslDraft(parsed.data.hslCss);
      setError(null);
    } else {
      setError(parsed.error);
    }
  };

  const handleAlphaChange = (nextAlpha: number) => {
    syncAllFrom(
      buildColorRepresentations({ ...color.rgba, a: nextAlpha }),
    );
  };

  const handleHslSlider = (key: 'h' | 's' | 'l', value: number) => {
    const nextHsl = { ...color.hsla, [key]: value };
    syncAllFrom(buildColorRepresentations(hslToRgb(nextHsl)));
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-5 md:p-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold tracking-tight">颜色转换与 WCAG 对比度</h1>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            HEX（3/6/8 位）↔ RGB ↔ HSL 双向同步转换，内置 WCAG 2.1 AA / AAA 无障碍对比度校验
          </p>
        </div>
      </div>

      {/* Swatch + Presets + Inputs */}
      <section
        className="grid gap-5 rounded-xl border p-4 lg:grid-cols-12"
        style={{
          borderColor: error ? 'var(--danger)' : 'var(--border-subtle)',
          backgroundColor: 'var(--bg-surface)',
        }}
      >
        {/* Swatch Preview */}
        <div className="space-y-3 lg:col-span-4">
          <div
            data-testid="color-swatch-preview"
            className="flex h-36 flex-col items-end justify-between rounded-xl border p-3"
            style={{
              borderColor: 'var(--border-strong)',
              backgroundColor: color.rgbCss,
            }}
          >
            <label
              className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-primary)',
              }}
            >
              <Palette className="h-3.5 w-3.5" />
              <span>取色器</span>
              <input
                type="color"
                aria-label="主色取色器"
                value={color.hex6}
                onChange={(e) => {
                  const parsed = parseColor(e.target.value);
                  if (parsed.ok) {
                    syncAllFrom(
                      buildColorRepresentations({
                        ...parsed.data.rgba,
                        a: color.rgba.a,
                      }),
                    );
                  }
                }}
                className="sr-only"
              />
            </label>
            <span
              className="rounded-md px-2 py-0.5 font-mono-code text-xs font-semibold"
              style={{
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-primary)',
              }}
            >
              {color.rgba.a < 1 ? color.hex8 : color.hex6}
            </span>
          </div>

          {/* Preset Swatches */}
          <div className="flex flex-wrap gap-1.5">
            {PRESET_SWATCHES.map((preset) => (
              <button
                key={preset.hex}
                type="button"
                title={`${preset.name} (${preset.hex})`}
                aria-label={`选择预设色 ${preset.name}`}
                onClick={() => {
                  const parsed = parseColor(preset.hex);
                  if (parsed.ok) syncAllFrom(parsed.data);
                }}
                className="h-6 w-6 rounded-md border cursor-pointer transition-transform hover:scale-110"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: preset.hex,
                }}
              />
            ))}
          </div>
        </div>

        {/* Bidirectional Fields & Sliders */}
        <div className="space-y-3 lg:col-span-8">
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { id: 'df-color-hex', label: 'HEX (3/6/8位)', value: hexDraft, copy: color.rgba.a < 1 ? color.hex8 : color.hex6, field: 'hex' as const },
              { id: 'df-color-rgb', label: 'RGB / RGBA', value: rgbDraft, copy: color.rgbCss, field: 'rgb' as const },
              { id: 'df-color-hsl', label: 'HSL / HSLA', value: hslDraft, copy: color.hslCss, field: 'hsl' as const },
            ].map((item) => (
              <div key={item.id} className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor={item.id}
                    className="text-xs font-medium"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {item.label}
                  </label>
                  <CopyButton text={item.copy} label="复制" />
                </div>
                <input
                  id={item.id}
                  type="text"
                  value={item.value}
                  onChange={(e) => handleTextEdit(e.target.value, item.field)}
                  spellCheck={false}
                  className="w-full rounded-lg border px-3 py-2 text-xs font-mono-code outline-none"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-code)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>
            ))}
          </div>

          {/* HSL + Alpha Sliders */}
          <div className="grid gap-3 pt-1 sm:grid-cols-2">
            {[
              { label: `色相 H (${color.hsla.h}°)`, min: 0, max: 359, step: 1, val: color.hsla.h, onChange: (v: number) => handleHslSlider('h', v) },
              { label: `饱和度 S (${color.hsla.s}%)`, min: 0, max: 100, step: 1, val: color.hsla.s, onChange: (v: number) => handleHslSlider('s', v) },
              { label: `亮度 L (${color.hsla.l}%)`, min: 0, max: 100, step: 1, val: color.hsla.l, onChange: (v: number) => handleHslSlider('l', v) },
              { label: `不透明度 A (${Math.round(color.rgba.a * 100)}%)`, min: 0, max: 1, step: 0.01, val: color.rgba.a, onChange: handleAlphaChange },
            ].map((slider) => (
              <label key={slider.label} className="space-y-1 text-xs">
                <span style={{ color: 'var(--text-secondary)' }}>{slider.label}</span>
                <input
                  type="range"
                  min={slider.min}
                  max={slider.max}
                  step={slider.step}
                  value={slider.val}
                  onChange={(e) => slider.onChange(Number(e.target.value))}
                  className="w-full cursor-pointer"
                />
              </label>
            ))}
          </div>

          {error && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-lg p-2.5 text-xs font-medium"
              style={{
                backgroundColor: 'var(--bg-code)',
                color: 'var(--danger)',
              }}
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>
      </section>

      {/* WCAG Contrast Checker */}
      <WcagContrastPanel currentColor={color} />
    </div>
  );
}
