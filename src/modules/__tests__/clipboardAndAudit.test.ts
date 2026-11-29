import { describe, expect, it } from 'vitest';
import { createAppRegistry } from '../index';
import { decodeJwt } from '../encoding-security/jwtEngine';
import { diffJsonStrings } from '../json-tools/diffEngine';
import { formatJson } from '../json-tools/engine';
import { executeRegex } from '../regex-cron/regexEngine';
import { calculateWcagContrast, parseColor } from '../time-color-text/colorEngine';
import { parseDateTimePicker, parseTimestampInput } from '../time-color-text/timestampEngine';

describe('Registry clipboard auto-detection matrix (all 11 plugins)', () => {
  const registry = createAppRegistry();

  const cases: Array<{ label: string; sample: string; expectedTopId: string; forbiddenIds?: string[] }> = [
    {
      label: 'JSON object',
      sample: '{"hello":"world","count":42}',
      expectedTopId: 'json-workbench',
    },
    {
      label: 'JSON containing percent-encoded URL should NOT trigger base64-url',
      sample: '{"url":"https://example.com/?q=%20"}',
      expectedTopId: 'json-workbench',
      forbiddenIds: ['base64-url'],
    },
    {
      label: 'JWT token',
      sample:
        'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkRldkZvcmdlIn0.signature123',
      expectedTopId: 'jwt-inspector',
    },
    {
      label: 'Short padded Base64',
      sample: 'SGVsbG8=',
      expectedTopId: 'base64-url',
    },
    {
      label: 'Standard padded Base64',
      sample: 'SGVsbG8gV29ybGQ=',
      expectedTopId: 'base64-url',
    },
    {
      label: 'URL with query parameters',
      sample: 'https://example.com/search?q=devforge&page=2',
      expectedTopId: 'base64-url',
    },
    {
      label: 'SHA-256 hex digest',
      sample: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      expectedTopId: 'hash-generator',
      forbiddenIds: ['base64-url', 'color-converter'],
    },
    {
      label: 'UUID v4',
      sample: '550e8400-e29b-41d4-a716-446655440000',
      expectedTopId: 'id-generator',
    },
    {
      label: '5-field Cron',
      sample: '0 9 * * 1-5',
      expectedTopId: 'cron-parser',
    },
    {
      label: 'Cron macro @daily',
      sample: '@daily',
      expectedTopId: 'cron-parser',
    },
    {
      label: '10-digit Unix seconds',
      sample: '1700000000',
      expectedTopId: 'timestamp-converter',
    },
    {
      label: '13-digit Unix ms',
      sample: '1700000000000',
      expectedTopId: 'timestamp-converter',
    },
    {
      label: 'ISO 8601 datetime',
      sample: '2024-06-15T12:30:00Z',
      expectedTopId: 'timestamp-converter',
    },
    {
      label: 'ISO 8601 date-only',
      sample: '2024-06-01',
      expectedTopId: 'timestamp-converter',
    },
    {
      label: 'HEX color',
      sample: '#ea580c',
      expectedTopId: 'color-converter',
    },
    {
      label: 'RGB color',
      sample: 'rgb(234, 88, 12)',
      expectedTopId: 'color-converter',
    },
  ];

  for (const c of cases) {
    it(`routes ${c.label} to ${c.expectedTopId}`, () => {
      const suggestions = registry.detectClipboard(c.sample);
      expect(suggestions.length).toBeGreaterThan(0);
      expect(suggestions[0].tool.id).toBe(c.expectedTopId);
      if (c.forbiddenIds) {
        const ids = suggestions.map((s) => s.tool.id);
        for (const forbidden of c.forbiddenIds) {
          expect(ids).not.toContain(forbidden);
        }
      }
    });
  }

  it('rejects impossible calendar dates and fragment-only URL query lookalikes', () => {
    expect(registry.detectClipboard('2024-02-31T12:00:00Z')).toHaveLength(0);
    expect(registry.detectClipboard('https://example.com/#foo=bar')).toHaveLength(0);
  });
});

describe('M7 audit P1 engine regression guards', () => {
  it('grades WCAG AA/AAA on exact unrounded contrast ratio (#006ffb on #ffffff = 4.49989)', () => {
    const fg = parseColor('#006ffb');
    const bg = parseColor('#ffffff');
    expect(fg.ok && bg.ok).toBe(true);
    if (fg.ok && bg.ok) {
      const result = calculateWcagContrast(fg.data.rgba, bg.data.rgba);
      expect(result.aaNormal).toBe(false);
      expect(result.aaLarge).toBe(true);
    }
  });

  it('advances by full Unicode code point on zero-width regex matches against surrogate pairs', () => {
    const res = executeRegex('(?:)', ['g', 'u'], '😀x');
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.truncated).toBe(false);
      // Positions: 0 (before 😀), 2 (after 😀 / before x), 3 (after x)
      expect(res.matches.map((m) => m.start)).toEqual([0, 2, 3]);
    }
  });

  it('does not crash on out-of-range JWT exp timestamps', () => {
    const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).replace(/=+$/, '');
    const payload = btoa(JSON.stringify({ exp: 8650000000000 })).replace(/=+$/, '');
    const decoded = decodeJwt(`${header}.${payload}.sig`);
    expect(decoded.ok).toBe(true);
    if (decoded.ok) {
      expect(decoded.data.timeClaims[0].iso).toBe('超出日期范围');
      expect(decoded.data.timeClaims[0].isWarning).toBe(true);
    }
  });

  it('prevents lossy JSON number transforms and excessive nesting crashes', () => {
    const unsafeInt = formatJson('{"id":9007199254740993}');
    expect(unsafeInt.ok).toBe(false);
    if (!unsafeInt.ok) {
      expect(unsafeInt.error.message).toContain('9007199254740993');
    }

    const overflow = formatJson('{"n":1e400}');
    expect(overflow.ok).toBe(false);

    const deepJson = '['.repeat(600) + ']'.repeat(600);
    const deepFmt = formatJson(deepJson);
    expect(deepFmt.ok).toBe(false);
    const deepDiff = diffJsonStrings(deepJson, deepJson);
    expect(deepDiff.ok).toBe(false);
  });

  it('rejects impossible dates and preserves literal years < 100 in timestamp picker', () => {
    expect(parseTimestampInput('2024-02-31T12:00:00Z').ok).toBe(false);
    const year99 = parseDateTimePicker('0099-05-10T12:00:00', 'utc');
    expect(year99.ok).toBe(true);
    if (year99.ok) {
      expect(year99.data.isoUtc.startsWith('0099-05-10')).toBe(true);
    }
  });
});
