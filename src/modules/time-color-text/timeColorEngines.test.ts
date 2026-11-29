import { describe, expect, it } from 'vitest';
import {
  buildColorRepresentations,
  calculateWcagContrast,
  compositeOver,
  detectColorClipboard,
  getRelativeLuminance,
  hslToRgb,
  parseColor,
  rgbToHsl,
} from './colorEngine';
import {
  detectTimestampClipboard,
  formatRelativeZh,
  parseDateTimePicker,
  parseTimestampInput,
} from './timestampEngine';

describe('timestampEngine', () => {
  const fixedNow = Date.UTC(2026, 0, 1, 0, 0, 0); // 1767225600000

  it('parses 10-digit Unix seconds and 13-digit Unix milliseconds', () => {
    const sec = parseTimestampInput('1700000000', 'auto', fixedNow);
    expect(sec.ok).toBe(true);
    if (sec.ok) {
      expect(sec.data.detectedMode).toBe('seconds');
      expect(sec.data.epochSeconds).toBe(1700000000);
      expect(sec.data.epochMs).toBe(1700000000000);
      expect(sec.data.isoUtc).toBe('2023-11-14T22:13:20.000Z');
      expect(sec.data.timezones.length).toBeGreaterThanOrEqual(6);
      const utcRow = sec.data.timezones.find((t) => t.timeZone === 'UTC');
      expect(utcRow?.formatted).toBe('2023-11-14 22:13:20');
      const shRow = sec.data.timezones.find((t) => t.timeZone === 'Asia/Shanghai');
      expect(shRow?.formatted).toBe('2023-11-15 06:13:20');
    }

    const ms = parseTimestampInput('1700000000123', 'auto', fixedNow);
    expect(ms.ok).toBe(true);
    if (ms.ok) {
      expect(ms.data.detectedMode).toBe('milliseconds');
      expect(ms.data.epochMs).toBe(1700000000123);
      expect(ms.data.epochSeconds).toBe(1700000000);
    }
  });

  it('respects explicit unit overrides', () => {
    const forcedMs = parseTimestampInput('1000', 'milliseconds', fixedNow);
    expect(forcedMs.ok).toBe(true);
    if (forcedMs.ok) {
      expect(forcedMs.data.isoUtc).toBe('1970-01-01T00:00:01.000Z');
    }
  });

  it('parses ISO 8601 and RFC 2822 strings', () => {
    const iso = parseTimestampInput('2024-06-15T12:30:00Z', 'auto', fixedNow);
    expect(iso.ok).toBe(true);
    if (iso.ok) {
      expect(iso.data.detectedMode).toBe('date-string');
      expect(iso.data.epochSeconds).toBe(1718454600);
    }

    const rfc = parseTimestampInput('Sat, 15 Jun 2024 12:30:00 GMT', 'auto', fixedNow);
    expect(rfc.ok).toBe(true);
    if (rfc.ok) {
      expect(rfc.data.epochSeconds).toBe(1718454600);
    }
  });

  it('parses datetime-local picker in UTC mode', () => {
    const res = parseDateTimePicker('2025-03-01T08:15:30', 'utc', fixedNow);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.isoUtc).toBe('2025-03-01T08:15:30.000Z');
    }
  });

  it('formats Chinese relative time accurately', () => {
    expect(formatRelativeZh(fixedNow - 2000, fixedNow)).toBe('刚刚');
    expect(formatRelativeZh(fixedNow - 45_000, fixedNow)).toBe('45 秒前');
    expect(formatRelativeZh(fixedNow + 180_000, fixedNow)).toBe('3 分钟后');
    expect(formatRelativeZh(fixedNow - 7200_000, fixedNow)).toBe('2 小时前');
  });

  it('detects timestamps from clipboard without false positives', () => {
    expect(detectTimestampClipboard('1700000000')?.score).toBeGreaterThanOrEqual(80);
    expect(detectTimestampClipboard('1700000000000')?.score).toBeGreaterThanOrEqual(85);
    expect(detectTimestampClipboard('2024-06-15T12:30:00.000Z')?.score).toBeGreaterThanOrEqual(85);
    expect(detectTimestampClipboard('12345')).toBeNull();
    expect(detectTimestampClipboard('hello world')).toBeNull();
    expect(detectTimestampClipboard('0 9 * * 1-5')).toBeNull();
  });

  it('returns error for invalid input', () => {
    expect(parseTimestampInput('').ok).toBe(false);
    expect(parseTimestampInput('not-a-date').ok).toBe(false);
  });
});

describe('colorEngine', () => {
  it('parses 3/6/8-digit HEX, RGB/RGBA, and HSL/HSLA bidirectionally', () => {
    const hex3 = parseColor('#f80');
    expect(hex3.ok).toBe(true);
    if (hex3.ok) {
      expect(hex3.data.hex6).toBe('#ff8800');
      expect(hex3.data.rgbCss).toBe('rgb(255, 136, 0)');
    }

    const hex6 = parseColor('#ea580c');
    expect(hex6.ok).toBe(true);
    if (hex6.ok) {
      expect(hex6.data.rgba).toEqual({ r: 234, g: 88, b: 12, a: 1 });
      expect(hex6.data.hex8).toBe('#ea580cff');
    }

    const hex8 = parseColor('#ea580c80');
    expect(hex8.ok).toBe(true);
    if (hex8.ok) {
      expect(hex8.data.rgba.a).toBeCloseTo(0.502, 2);
      expect(hex8.data.rgbCss).toContain('rgba(234, 88, 12,');
    }

    const rgb = parseColor('rgb(234, 88, 12)');
    expect(rgb.ok).toBe(true);
    if (rgb.ok) {
      expect(rgb.data.hex6).toBe('#ea580c');
    }

    const hsl = parseColor('hsl(21, 90%, 48%)');
    expect(hsl.ok).toBe(true);
    if (hsl.ok) {
      expect(hsl.data.rgba.r).toBeGreaterThan(225);
      expect(hsl.data.rgba.b).toBeLessThan(20);
    }
  });

  it('round-trips RGB <-> HSL accurately for primary and gray colors', () => {
    const red = { r: 255, g: 0, b: 0, a: 1 };
    expect(hslToRgb(rgbToHsl(red))).toEqual(red);

    const gray = { r: 128, g: 128, b: 128, a: 1 };
    expect(rgbToHsl(gray)).toEqual({ h: 0, s: 0, l: 50, a: 1 });
  });

  it('computes WCAG 2.1 luminance and AA/AAA contrast ratios accurately', () => {
    const black = { r: 0, g: 0, b: 0, a: 1 };
    const white = { r: 255, g: 255, b: 255, a: 1 };

    expect(getRelativeLuminance(black)).toBe(0);
    expect(getRelativeLuminance(white)).toBe(1);

    const bw = calculateWcagContrast(black, white);
    expect(bw.ratio).toBe(21);
    expect(bw.aaNormal).toBe(true);
    expect(bw.aaaNormal).toBe(true);
    expect(bw.grade).toBe('AAA');

    const same = calculateWcagContrast(white, white);
    expect(same.ratio).toBe(1);
    expect(same.aaLarge).toBe(false);
    expect(same.grade).toBe('不达标');

    // Alpha compositing check
    const halfBlack = compositeOver({ r: 0, g: 0, b: 0, a: 0.5 }, white);
    expect(halfBlack.r).toBe(128);
    expect(buildColorRepresentations(halfBlack).hex6).toBe('#808080');
  });

  it('detects color clipboard strings without colliding with hashes', () => {
    expect(detectColorClipboard('#ea580c')?.score).toBe(90);
    expect(detectColorClipboard('#fff')?.score).toBe(90);
    expect(detectColorClipboard('rgb(15, 23, 42)')?.score).toBe(88);
    expect(detectColorClipboard('hsl(210, 40%, 50%)')?.score).toBe(88);
    // Hex without '#' should NOT trigger clipboard auto-detect (avoids hash collision)
    expect(detectColorClipboard('ea580c')).toBeNull();
    expect(detectColorClipboard('e3b0c44298fc1c149afbf4c8996fb924')).toBeNull();
  });

  it('rejects malformed color values', () => {
    expect(parseColor('rgb(300, 0, 0)').ok).toBe(false);
    expect(parseColor('hsl(10, 120%, 50%)').ok).toBe(false);
    expect(parseColor('not-a-color').ok).toBe(false);
  });
});
