import { describe, expect, it } from 'vitest';
import { buildFlagsString, executeRegex } from './regexEngine';

describe('regexEngine', () => {
  it('matches globally with numbered and named capture groups and highlight segments', () => {
    const res = executeRegex(
      '(?<key>[a-z]+)=(\\d+)',
      ['g', 'i'],
      'foo=12 bar=345 baz',
    );
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.matches).toHaveLength(2);
    expect(res.matches[0]).toMatchObject({
      fullMatch: 'foo=12',
      start: 0,
      end: 6,
      namedGroups: { key: 'foo' },
    });
    expect(res.matches[0].groups.map((g) => g.value)).toEqual(['foo', '12']);
    expect(res.matches[1].namedGroups).toEqual({ key: 'bar' });

    const highlighted = res.segments.filter((s) => s.isMatch).map((s) => s.text);
    expect(highlighted).toEqual(['foo=12', 'bar=345']);
  });

  it('respects non-global mode and multiline/dotAll/unicode flags', () => {
    const single = executeRegex('\\d+', [], 'a1 b2 c3');
    expect(single.ok && single.matches).toHaveLength(1);

    const multiline = executeRegex('^item', ['g', 'm'], 'item 1\nother\nitem 2');
    expect(multiline.ok && multiline.matches).toHaveLength(2);

    const dotAll = executeRegex('a.b', ['s'], 'a\nb');
    expect(dotAll.ok && dotAll.matches).toHaveLength(1);

    const unicode = executeRegex('\\p{Script=Han}+', ['g', 'u'], 'hello 世界 测试');
    expect(unicode.ok && unicode.matches.map((m) => m.fullMatch)).toEqual([
      '世界',
      '测试',
    ]);
  });

  it('handles zero-length matches without infinite loops and reports syntax errors', () => {
    const zeroLen = executeRegex('a*', ['g'], 'aba');
    expect(zeroLen.ok).toBe(true);
    if (zeroLen.ok) {
      expect(zeroLen.matches.length).toBeGreaterThan(0);
      expect(zeroLen.matches.length).toBeLessThan(10);
    }

    const invalid = executeRegex('([a-z', ['g'], 'abc');
    expect(invalid.ok).toBe(false);
    expect(buildFlagsString(['u', 'g', 'i', 'g'])).toBe('giu');
  });
});
