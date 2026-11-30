import type { ClipboardMatch } from '../../core/types';

export interface RgbaColor {
  r: number; // 0..255 integer
  g: number; // 0..255 integer
  b: number; // 0..255 integer
  a: number; // 0..1
}

export interface HslaColor {
  h: number; // 0..360
  s: number; // 0..100
  l: number; // 0..100
  a: number; // 0..1
}

export interface ColorRepresentations {
  rgba: RgbaColor;
  hsla: HslaColor;
  hex6: string;
  hex8: string;
  rgbCss: string;
  hslCss: string;
}

export type ParseColorOutcome =
  | { ok: true; data: ColorRepresentations }
  | { ok: false; error: string };

export interface WcagContrastResult {
  ratio: number;
  ratioFormatted: string;
  aaNormal: boolean; // >= 4.5
  aaLarge: boolean; // >= 3.0
  aaaNormal: boolean; // >= 7.0
  aaaLarge: boolean; // >= 4.5
  grade: 'AAA' | 'AA' | 'AA 大字' | '不达标';
}

export const PRESET_SWATCHES: readonly { name: string; hex: string }[] = [
  { name: 'DevForge 橙', hex: '#ea580c' },
  { name: '亮琥珀', hex: '#fb923c' },
  { name: '深空蓝黑', hex: '#0f172a' },
  { name: '纯白表面', hex: '#ffffff' },
  { name: '翠绿成功', hex: '#15803d' },
  { name: '靛蓝焦点', hex: '#4f46e5' },
  { name: '玫瑰警示', hex: '#e11d48' },
  { name: '青碧强调', hex: '#0891b2' },
] as const;

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function roundTo(val: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(val * factor) / factor;
}

function toHexByte(n: number): string {
  return clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
}

export function rgbToHsl(rgba: RgbaColor): HslaColor {
  const r = clamp(rgba.r, 0, 255) / 255;
  const g = clamp(rgba.g, 0, 255) / 255;
  const b = clamp(rgba.b, 0, 255) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;

  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (delta !== 0) {
    s = delta / (1 - Math.abs(2 * l - 1));
    switch (max) {
      case r:
        h = ((g - b) / delta) % 6;
        break;
      case g:
        h = (b - r) / delta + 2;
        break;
      default:
        h = (r - g) / delta + 4;
        break;
    }
    h *= 60;
    if (h < 0) h += 360;
  }

  return {
    h: Math.round(h) % 360,
    s: Math.round(s * 100),
    l: Math.round(l * 100),
    a: roundTo(clamp(rgba.a, 0, 1), 3),
  };
}

export function hslToRgb(hsla: HslaColor): RgbaColor {
  const h = ((hsla.h % 360) + 360) % 360;
  const s = clamp(hsla.s, 0, 100) / 100;
  const l = clamp(hsla.l, 0, 100) / 100;

  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;

  let r1 = 0;
  let g1 = 0;
  let b1 = 0;

  if (h < 60) {
    [r1, g1, b1] = [c, x, 0];
  } else if (h < 120) {
    [r1, g1, b1] = [x, c, 0];
  } else if (h < 180) {
    [r1, g1, b1] = [0, c, x];
  } else if (h < 240) {
    [r1, g1, b1] = [0, x, c];
  } else if (h < 300) {
    [r1, g1, b1] = [x, 0, c];
  } else {
    [r1, g1, b1] = [c, 0, x];
  }

  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255),
    a: roundTo(clamp(hsla.a, 0, 1), 3),
  };
}

export function buildColorRepresentations(rgbaInput: RgbaColor): ColorRepresentations {
  const rgba: RgbaColor = {
    r: clamp(Math.round(rgbaInput.r), 0, 255),
    g: clamp(Math.round(rgbaInput.g), 0, 255),
    b: clamp(Math.round(rgbaInput.b), 0, 255),
    a: roundTo(clamp(rgbaInput.a, 0, 1), 3),
  };
  const hsla = rgbToHsl(rgba);
  const hex6 = `#${toHexByte(rgba.r)}${toHexByte(rgba.g)}${toHexByte(rgba.b)}`;
  const hex8 = `${hex6}${toHexByte(rgba.a * 255)}`;
  const rgbCss =
    rgba.a < 1
      ? `rgba(${rgba.r}, ${rgba.g}, ${rgba.b}, ${rgba.a})`
      : `rgb(${rgba.r}, ${rgba.g}, ${rgba.b})`;
  const hslCss =
    hsla.a < 1
      ? `hsla(${hsla.h}, ${hsla.s}%, ${hsla.l}%, ${hsla.a})`
      : `hsl(${hsla.h}, ${hsla.s}%, ${hsla.l}%)`;

  return { rgba, hsla, hex6, hex8, rgbCss, hslCss };
}

function parseAlpha(raw?: string): number | null {
  if (raw === undefined) return 1;
  const trimmed = raw.trim();
  if (trimmed.endsWith('%')) {
    const pct = Number(trimmed.slice(0, -1));
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) return null;
    return pct / 100;
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0 || num > 1) return null;
  return num;
}

export function parseColor(input: string): ParseColorOutcome {
  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false, error: '请输入颜色值（HEX / RGB / HSL）' };
  }

  // HEX: 3, 4, 6, 8 hex digits with optional leading #
  const hexMatch = trimmed.match(/^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/);
  if (hexMatch) {
    const digits = hexMatch[1];
    if (digits.length === 3 || digits.length === 4) {
      const r = parseInt(digits[0] + digits[0], 16);
      const g = parseInt(digits[1] + digits[1], 16);
      const b = parseInt(digits[2] + digits[2], 16);
      const a = digits.length === 4 ? parseInt(digits[3] + digits[3], 16) / 255 : 1;
      return { ok: true, data: buildColorRepresentations({ r, g, b, a }) };
    }
    const r = parseInt(digits.slice(0, 2), 16);
    const g = parseInt(digits.slice(2, 4), 16);
    const b = parseInt(digits.slice(4, 6), 16);
    const a = digits.length === 8 ? parseInt(digits.slice(6, 8), 16) / 255 : 1;
    return { ok: true, data: buildColorRepresentations({ r, g, b, a }) };
  }

  // RGB / RGBA (comma or CSS Color 4 space/slash syntax)
  const rgbMatch = trimmed.match(
    /^rgba?\(\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})(?:\s*[,/]\s*([0-9.]+%?))?\s*\)$/i,
  );
  if (rgbMatch) {
    const r = Number(rgbMatch[1]);
    const g = Number(rgbMatch[2]);
    const b = Number(rgbMatch[3]);
    const a = parseAlpha(rgbMatch[4]);
    if (r > 255 || g > 255 || b > 255 || a === null) {
      return { ok: false, error: 'RGB 通道范围应为 0–255，透明度为 0–1' };
    }
    return { ok: true, data: buildColorRepresentations({ r, g, b, a }) };
  }

  // HSL / HSLA
  const hslMatch = trimmed.match(
    /^hsla?\(\s*(-?\d+(?:\.\d+)?)(?:deg)?\s*[,\s]\s*(\d+(?:\.\d+)?)%\s*[,\s]\s*(\d+(?:\.\d+)?)%(?:\s*[,/]\s*([0-9.]+%?))?\s*\)$/i,
  );
  if (hslMatch) {
    const h = Number(hslMatch[1]);
    const s = Number(hslMatch[2]);
    const l = Number(hslMatch[3]);
    const a = parseAlpha(hslMatch[4]);
    if (s < 0 || s > 100 || l < 0 || l > 100 || a === null) {
      return { ok: false, error: 'HSL 饱和度与亮度应为 0%–100%，透明度为 0–1' };
    }
    return { ok: true, data: buildColorRepresentations(hslToRgb({ h, s, l, a })) };
  }

  return {
    ok: false,
    error: '无法识别颜色格式。支持 #RGB/#RRGGBB/#RRGGBBAA、rgb(...)、hsl(...)。',
  };
}

function linearizeChannel(channel255: number): number {
  const srgb = clamp(channel255, 0, 255) / 255;
  return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

export function getRelativeLuminance(rgb: Pick<RgbaColor, 'r' | 'g' | 'b'>): number {
  return (
    0.2126 * linearizeChannel(rgb.r) +
    0.7152 * linearizeChannel(rgb.g) +
    0.0722 * linearizeChannel(rgb.b)
  );
}

export function compositeOver(fg: RgbaColor, bg: RgbaColor): RgbaColor {
  const alpha = clamp(fg.a, 0, 1);
  if (alpha >= 1) return { ...fg, a: 1 };
  return {
    r: Math.round(fg.r * alpha + bg.r * (1 - alpha)),
    g: Math.round(fg.g * alpha + bg.g * (1 - alpha)),
    b: Math.round(fg.b * alpha + bg.b * (1 - alpha)),
    a: 1,
  };
}

export function calculateWcagContrast(
  foreground: RgbaColor,
  background: RgbaColor,
): WcagContrastResult {
  const effectiveFg = compositeOver(foreground, background);
  const l1 = getRelativeLuminance(effectiveFg);
  const l2 = getRelativeLuminance(background);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  const rawRatio = (lighter + 0.05) / (darker + 0.05);
  const ratio = roundTo(rawRatio, 2);

  // Grade against exact unrounded WCAG contrast ratio so 4.49989 does not false-pass AA
  const aaNormal = rawRatio >= 4.5;
  const aaLarge = rawRatio >= 3.0;
  const aaaNormal = rawRatio >= 7.0;
  const aaaLarge = rawRatio >= 4.5;

  let grade: WcagContrastResult['grade'] = '不达标';
  if (aaaNormal) grade = 'AAA';
  else if (aaNormal) grade = 'AA';
  else if (aaLarge) grade = 'AA 大字';

  return {
    ratio,
    ratioFormatted: `${ratio.toFixed(2)} : 1`,
    aaNormal,
    aaLarge,
    aaaNormal,
    aaaLarge,
    grade,
  };
}

export function detectColorClipboard(text: string): ClipboardMatch | null {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > 48 || trimmed.includes('\n')) return null;

  // Require leading '#' for HEX in clipboard auto-detect so hashes/numbers never trigger false positives
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(trimmed)) {
    return { score: 90, reason: 'HEX 颜色值' };
  }

  if (/^rgba?\(/i.test(trimmed) && parseColor(trimmed).ok) {
    return { score: 88, reason: 'RGB 颜色值' };
  }

  if (/^hsla?\(/i.test(trimmed) && parseColor(trimmed).ok) {
    return { score: 88, reason: 'HSL 颜色值' };
  }

  return null;
}
