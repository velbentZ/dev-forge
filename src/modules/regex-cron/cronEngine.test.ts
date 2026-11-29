// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { CRON_PRESETS, detectCronClipboard, getNextCronRuns, parseCron } from './cronEngine';

function parsed(expression: string) {
  const result = parseCron(expression);
  if (!result.ok) throw new Error(result.error);
  return result.data;
}

function runs(expression: Parameters<typeof getNextCronRuns>[0], count: number | undefined, from: Date) {
  const result = getNextCronRuns(expression, count, from);
  if (!result.ok) throw new Error(result.error);
  return result.runs;
}

describe('parseCron', () => {
  it('normalizes whitespace and exposes the ordered field breakdown', () => {
    const data = parsed('  00\t9   * * 1-5  ');
    expect(data).toMatchObject({ normalized: '00 9 * * 1-5', hasSeconds: false });
    expect(data.fields.map(({ kind }) => kind)).toEqual(['minute', 'hour', 'dayOfMonth', 'month', 'dayOfWeek']);
    expect(data.fields[0]).toMatchObject({ label: '分钟', raw: '00', values: [0], isWildcard: false });
    expect(data.fields[2]).toMatchObject({ label: '日期', raw: '*', isWildcard: true });
  });

  it('expands steps, lists and aliases in a six-field expression', () => {
    const data = parsed('*/20 45/5 8,4-8/2 ? JaN-MaR,nOv Fri-7,sUN');
    expect(data.hasSeconds).toBe(true);
    expect(data.fields.map(({ values }) => values)).toEqual([
      [0, 20, 40], [45, 50, 55], [4, 6, 8],
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31],
      [1, 2, 3, 11], [0, 5, 6],
    ]);
    expect(data.fields[3].isWildcard).toBe(true);
  });

  it.each([
    ['@yearly', '0 0 1 1 *'],
    ['@annually', '0 0 1 1 *'],
    ['@monthly', '0 0 1 * *'],
    ['@weekly', '0 0 * * 0'],
    ['@daily', '0 0 * * *'],
    ['@midnight', '0 0 * * *'],
    ['@hourly', '0 * * * *'],
  ])('expands %s to %s', (macro, normalized) => {
    expect(parsed(macro)).toMatchObject({ macro, normalized, hasSeconds: false });
    expect(parsed(macro).fields).toHaveLength(5);
  });

  it.each([
    ['60 * * * *', 'minute', /范围/],
    ['60 * * * * *', 'second', /范围/],
    ['0 24 * * *', 'hour', /范围/],
    ['0 0 0 * *', 'dayOfMonth', /范围/],
    ['0 0 * 13 *', 'month', /范围/],
    ['0 0 * * 8', 'dayOfWeek', /范围/],
    ['*/0 * * * *', 'minute', /步长/],
    ['*/-2 * * * *', 'minute', /步长/],
    ['*/2/3 * * * *', 'minute', /语法/],
    ['8-3 * * * *', 'minute', /大于/],
    ['0 0 * * FRI-MON', 'dayOfWeek', /大于/],
    ['0,,1 * * * *', 'minute', /语法/],
    ['? * * * *', 'minute', /语法/],
    ['0 0 ?/2 * *', 'dayOfMonth', /语法/],
    ['0 0 * MON *', 'month', /语法/],
    ['0 0 * * JAN', 'dayOfWeek', /语法/],
    ['0 0 * * 9007199254740993', 'dayOfWeek', /范围/],
  ])('rejects %s and identifies its invalid field', (expression, field, error) => {
    expect(parseCron(expression)).toMatchObject({ ok: false, field, error: expect.stringMatching(error) });
  });

  it.each(['', '* * * *', '* * * * * * *', '@reboot', '@daily *'])(
    'rejects %j with an expression-level error', (expression) => {
      const result = parseCron(expression);
      expect(result).toMatchObject({ ok: false, error: expect.stringMatching(/字段|宏/) });
      expect(result).not.toHaveProperty('field');
    },
  );

  it.each([
    ['0 9 * * 1-5', '每周一至周五 09:00 执行'],
    ['*/5 * * * *', '每 5 分钟执行一次'],
    ['0 0 * * *', '每天 00:00 执行'],
    ['0 0 1 * *', '每月 1 日 00:00 执行'],
    ['*/10 * * * * *', '每 10 秒执行一次'],
    ['30 8,20 * * *', '每天 08:30、20:30 执行'],
    ['5 30 8 * * SUN', '每周日 08:30:05 执行'],
  ])('describes %s naturally in Chinese', (expression, expected) => {
    expect(parsed(expression).descriptionZh).toBe(expected);
  });

  it('distinguishes either calendar condition inside selected months', () => {
    const { descriptionZh } = parsed('0 6 1,15 JAN,MAR MON');
    expect(descriptionZh).toContain('1、3 月');
    expect(descriptionZh).toContain('1、15 日或周一');
    expect(descriptionZh).toContain('06:00');
  });

  it('shows a stepped minute sequence resetting each hour when the interval does not divide 60', () => {
    expect(parsed('*/22 * * * *').descriptionZh).toContain('每小时第 00、22、44 分钟');
  });

  it('keeps consecutive minute and second ranges readable', () => {
    const { descriptionZh } = parsed('15-45 10-35 8 * * *');
    expect(descriptionZh).toContain('第 10至35 分钟');
    expect(descriptionZh).toContain('第 15至45 秒');
  });

  it('provides valid, labeled presets', () => {
    expect(CRON_PRESETS.length).toBeGreaterThan(0);
    for (const preset of CRON_PRESETS) {
      expect(preset.label.trim()).not.toBe('');
      expect(preset.hint.trim()).not.toBe('');
      expect(parseCron(preset.expression).ok).toBe(true);
    }
  });
});

describe('getNextCronRuns', () => {
  it('starts strictly after the supplied instant and leaves the input date unchanged', () => {
    const from = new Date(2026, 10, 29, 8, 30, 0, 0);
    expect(runs('* * * * *', 2, from)).toEqual([
      new Date(2026, 10, 29, 8, 31), new Date(2026, 10, 29, 8, 32),
    ]);
    expect(from).toEqual(new Date(2026, 10, 29, 8, 30));
  });

  it('accepts parsed input and rounds up to whole seconds', () => {
    expect(runs(parsed('*/10 * * * * *'), 3, new Date(2026, 10, 29, 8, 30, 50, 999))).toEqual([
      new Date(2026, 10, 29, 8, 31, 0),
      new Date(2026, 10, 29, 8, 31, 10),
      new Date(2026, 10, 29, 8, 31, 20),
    ]);
  });

  it.each([[undefined, 10], [0, 1], [2.9, 2], [99, 50]])('clamps requested count %s to %s', (count, expected) => {
    expect(runs('@daily', count, new Date(2026, 10, 29)).length).toBe(expected);
  });

  it('uses either restricted calendar field, without bypassing the month field', () => {
    expect(runs('0 9 13 FEB MON', 3, new Date(2026, 0, 26))).toEqual([
      new Date(2026, 1, 2, 9), new Date(2026, 1, 9, 9), new Date(2026, 1, 13, 9),
    ]);
  });

  it('requires the weekday when day-of-month is ? and matches Sunday 7', () => {
    expect(runs('0 0 ? * 7', 2, new Date(2026, 10, 28))).toEqual([
      new Date(2026, 10, 29), new Date(2026, 11, 6),
    ]);
  });

  it('requires the date when day-of-week is ? and skips months without it', () => {
    expect(runs('0 0 31 * ?', 2, new Date(2026, 10, 1))).toEqual([
      new Date(2026, 11, 31), new Date(2027, 0, 31),
    ]);
  });

  it('applies OR when a stepped day-of-month restricts the days', () => {
    expect(runs('0 0 */2 * MON', 2, new Date(2026, 11, 12))).toEqual([
      new Date(2026, 11, 13), new Date(2026, 11, 14),
    ]);
  });

  it('jumps across leap years and the 2100 non-leap century', () => {
    const result = runs('0 0 29 FEB *', 10, new Date(2092, 1, 29));
    expect(result.map((date) => date.getFullYear())).toEqual([
      2096, 2104, 2108, 2112, 2116, 2120, 2124, 2128, 2132, 2136,
    ]);
    expect(result.every((date) => date.getMonth() === 1 && date.getDate() === 29)).toBe(true);
  });

  it('skips missing local times when clocks spring forward', () => {
    vi.stubEnv('TZ', 'America/New_York');
    try {
      expect(runs('30 2 * * *', 2, new Date('2026-03-08T05:00:00Z')).map((date) => date.toISOString()))
        .toEqual(['2026-03-09T06:30:00.000Z', '2026-03-10T06:30:00.000Z']);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('returns both occurrences of a repeated local time in order', () => {
    vi.stubEnv('TZ', 'America/New_York');
    try {
      expect(runs('30 1 * * *', 2, new Date('2026-11-01T05:00:00Z')).map((date) => date.toISOString()))
        .toEqual(['2026-11-01T05:30:00.000Z', '2026-11-01T06:30:00.000Z']);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('bounds search for impossible dates', () => {
    expect(getNextCronRuns('0 0 31 2 *', 10, new Date(2026, 0, 1))).toMatchObject({
      ok: false, error: expect.stringMatching(/找不到/),
    });
  });

  it('surfaces parse failures and rejects invalid dates', () => {
    expect(getNextCronRuns('60 * * * *')).toMatchObject({ ok: false, error: expect.stringMatching(/分钟/) });
    expect(getNextCronRuns('@daily', 1, new Date(NaN))).toMatchObject({
      ok: false, error: expect.stringMatching(/日期/),
    });
  });
});

describe('detectCronClipboard', () => {
  it.each(['@daily', '@hourly', '0 9 * * MON-FRI', ' */10 * * * * * ', '30 8 ? jan Mon'])(
    'recognizes %j with a useful confidence score', (expression) => {
      const match = detectCronClipboard(expression);
      expect(match?.score).toBeGreaterThanOrEqual(84);
      expect(match?.score).toBeLessThanOrEqual(92);
      expect(match?.reason).toContain('Cron');
    },
  );

  it.each(['this has five normal words', '这些 文字 并非 有效 定时 表达式', '0 60 * * *', '@reboot'])(
    'rejects %j', (text) => {
      expect(detectCronClipboard(text)).toBeNull();
    },
  );
});
