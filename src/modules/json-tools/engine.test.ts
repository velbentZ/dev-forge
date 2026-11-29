import { describe, expect, it, vi } from 'vitest';
import { detectJsonClipboard, formatJson, minifyJson, parseJsonWithLocation, sortJsonValue } from './engine';
import { diffJsonStrings, diffJsonValues } from './diffEngine';
import { evaluateJsonPath, queryJsonString } from './jsonPathEngine';

describe('JSON parsing and transforms', () => {
  it('reports input bytes, recursive object key count, and container depth', () => {
    const input = ' {"é":[{"x":null}],"n":0} ';
    expect(parseJsonWithLocation(input)).toEqual({
      ok: true,
      value: { é: [{ x: null }], n: 0 },
      stats: { bytes: 27, keys: 3, maxDepth: 3, rootType: 'object' },
    });
    expect(parseJsonWithLocation('[[]]')).toMatchObject({
      ok: true, stats: { keys: 0, maxDepth: 2, rootType: 'array' },
    });
    expect(parseJsonWithLocation('null')).toMatchObject({
      ok: true, stats: { keys: 0, maxDepth: 0, rootType: 'primitive' },
    });
  });

  it('formats with the default indent, four spaces, or tabs', () => {
    expect(formatJson('{"a":[0]}')).toMatchObject({
      ok: true, output: '{\n  "a": [\n    0\n  ]\n}',
    });
    expect(formatJson('{"a":0}', { indent: 4 })).toMatchObject({
      ok: true, output: '{\n    "a": 0\n}',
    });
    expect(formatJson('{"a":0}', { indent: 'tab' })).toMatchObject({
      ok: true, output: '{\n\t"a": 0\n}',
    });
  });

  it('sorts recursively in both directions while preserving array order and the input', () => {
    const value = { z: [{ b: 1, a: 2 }, 4], a: { y: 2, x: 1 } };
    expect(JSON.stringify(sortJsonValue(value, 'asc'))).toBe('{"a":{"x":1,"y":2},"z":[{"a":2,"b":1},4]}');
    expect(JSON.stringify(sortJsonValue(value, 'desc'))).toBe('{"z":[{"b":1,"a":2},4],"a":{"y":2,"x":1}}');
    expect(Object.keys(value.z[0] as object)).toEqual(['b', 'a']);
    expect(formatJson('{"z":1,"a":2}', { sortKeys: 'asc' })).toMatchObject({
      ok: true, output: '{\n  "a": 2,\n  "z": 1\n}',
    });
  });

  it('minifies while keeping input statistics and can sort numeric property names', () => {
    const input = ' { "b": 0, "a": "a b" } ';
    expect(minifyJson(input)).toMatchObject({
      ok: true, output: '{"b":0,"a":"a b"}', stats: { bytes: input.length, keys: 2 },
    });
    expect(minifyJson('{"1":{"2":0,"10":1},"2":2,"__proto__":3}', { sortKeys: 'desc' }))
      .toMatchObject({ ok: true, output: '{"__proto__":3,"2":2,"1":{"2":0,"10":1}}' });
    expect(minifyJson('{"2":0,"10":1}', { sortKeys: 'asc' }))
      .toMatchObject({ ok: true, output: '{"10":1,"2":0}' });
  });

  it.each([
    ['{\r\n\t"a": 1,\r\n}', 3, 1, 13, '}\n^'],
    ['[1,\n  truX]', 2, 6, 9, '  truX]\n     ^'],
    ['[\n  1,', 2, 5, 6, '  1,\n    ^'],
    ['"unterminated', 1, 14, 13, '"unterminated\n             ^'],
  ])('locates a syntax error in %j', (input, line, column, offset, snippet) => {
    const parsed = parseJsonWithLocation(input);
    expect(parsed).toMatchObject({ ok: false, error: { line, column, offset, snippet } });
    expect(formatJson(input)).toEqual(parsed);
    expect(minifyJson(input)).toEqual(parsed);
  });

  it('converts native line and column when there is no position', () => {
    const parse = vi.spyOn(JSON, 'parse').mockImplementationOnce(() => {
      throw new SyntaxError('Expected property name at line 2 column 3');
    });
    try {
      expect(parseJsonWithLocation('{\r\n  invalid}')).toMatchObject({
        ok: false, error: { line: 2, column: 3, offset: 5, snippet: '  invalid}\n  ^' },
      });
    } finally {
      parse.mockRestore();
    }
  });

  it.each([
    ['[1,]', 3],
    ['{"x": 1,}', 8],
    ['{"a" 1}', 5],
    ['[ true nope ]', 7],
    ['[1e+]', 4],
    ['"bad\\u002x"', 9],
    ['{"a": [1,', 9],
  ])('finds the first syntax error in %j when the runtime gives no position', (input, offset) => {
    const parse = vi.spyOn(JSON, 'parse').mockImplementationOnce(() => {
      throw new SyntaxError('Invalid JSON');
    });
    try {
      expect(parseJsonWithLocation(input)).toMatchObject({ ok: false, error: { offset } });
    } finally {
      parse.mockRestore();
    }
  });

  it.each([
    ['  {"a":1} ', { score: 94, reason: '有效 JSON 对象' }],
    ['[1, 2]', { score: 94, reason: '有效 JSON 数组' }],
    [' {"a":1,} ', { score: 50, reason: '疑似 JSON 片段（含语法错误）' }],
    ['["a",]', { score: 50, reason: '疑似 JSON 片段（含语法错误）' }],
    ['{} trailing text', null],
    ['[notes]', null],
    ['42', null],
    ['"string"', null],
  ])('detects clipboard text %j', (input, expected) => {
    expect(detectJsonClipboard(input)).toEqual(expected);
  });
});

describe('structural diff', () => {
  it('counts each entry once and walks sorted keys and nested array indices', () => {
    const left = { removed: { a: 1 }, arr: [1, { a: true }, []], 'a.b': 3 };
    const right = { arr: [1, { a: false }, [], 9], 'a.b': [3], added: null };
    expect(diffJsonValues(left, right)).toEqual({
      entries: [
        { path: '$["a.b"]', kind: 'changed', leftValue: 3, rightValue: [3] },
        { path: '$.added', kind: 'added', rightValue: null },
        { path: '$.arr[0]', kind: 'unchanged', leftValue: 1, rightValue: 1 },
        { path: '$.arr[1].a', kind: 'changed', leftValue: true, rightValue: false },
        { path: '$.arr[2]', kind: 'unchanged', leftValue: [], rightValue: [] },
        { path: '$.arr[3]', kind: 'added', rightValue: 9 },
        { path: '$.removed', kind: 'removed', leftValue: { a: 1 } },
      ],
      summary: { added: 2, removed: 1, changed: 2, unchanged: 2 },
    });
  });

  it('handles root differences, array removals, and own keys named like inherited properties', () => {
    expect(diffJsonStrings('null', '{}')).toMatchObject({
      ok: true, entries: [{ path: '$', kind: 'changed', leftValue: null, rightValue: {} }],
    });
    expect(diffJsonStrings('[1]', '[]')).toMatchObject({
      ok: true, entries: [{ path: '$[0]', kind: 'removed', leftValue: 1 }],
    });
    expect(diffJsonStrings('{}', '{"constructor":1,"__proto__":{}}')).toMatchObject({
      ok: true, summary: { added: 2, removed: 0, changed: 0, unchanged: 0 },
    });
  });

  it('reports which input was invalid, checking the left input first', () => {
    expect(diffJsonStrings('{', ']')).toMatchObject({ ok: false, side: 'left', error: { offset: 1 } });
    expect(diffJsonStrings('{}', ']')).toMatchObject({ ok: false, side: 'right', error: { offset: 0 } });
  });
});

describe('JSONPath', () => {
  const data = {
    group: [
      { name: 'Ada', meta: { rank: 1 }, active: false },
      { name: 'Bo', meta: { rank: 2 }, active: true },
      { name: 'Cy', meta: { rank: 3 }, active: null },
      { name: 'Dee', meta: {} },
    ],
    'sp ace': { 'a"b': 'quote', "a'b": 'apostrophe' },
    name: 'root',
  };

  it.each([
    ['$', [data]],
    ['$.group[0].name', ['Ada']],
    ['$.group[-1]["name"]', ['Dee']],
    ["$['sp ace']['a\\'b']", ['apostrophe']],
    ['$["sp ace"]["a\\"b"]', ['quote']],
    ['$["sp ace"]["a\\u0022b"]', ['quote']],
    ['$.group[2,0,-1].name', ['Cy', 'Ada', 'Dee']],
    ["$['name','sp ace']", ['root', data['sp ace']]],
    ['$.group[0:3].name', ['Ada', 'Bo', 'Cy']],
    ['$.group[:2].name', ['Ada', 'Bo']],
    ['$.group[2:].name', ['Cy', 'Dee']],
    ['$.group[-3:-1].name', ['Bo', 'Cy']],
    ['$.group[-10:10].name', ['Ada', 'Bo', 'Cy', 'Dee']],
    ['$["sp ace"].*', ['quote', 'apostrophe']],
    ['$.group[*].name', ['Ada', 'Bo', 'Cy', 'Dee']],
    ['$..name', ['root', 'Ada', 'Bo', 'Cy', 'Dee']],
    ["$..['a\"b']", ['quote']],
    ['$.group[?(@.active)].name', ['Ada', 'Bo', 'Cy']],
    ['$.group[?(@.active == false)].name', ['Ada']],
    ['$.group[?(@.active == null)].name', ['Cy']],
    ['$.group[?(@.active != true)].name', ['Ada', 'Cy']],
    ['$.group[?(@.meta.rank > 2)].name', ['Cy']],
    ['$.group[?(@.meta.rank >= 2)].name', ['Bo', 'Cy']],
    ['$.group[?(@.meta.rank < 2)].name', ['Ada']],
    ['$.group[?(@.meta.rank <= 2)].name', ['Ada', 'Bo']],
    ['$.group[?(@.meta.rank == 2e0)].name', ['Bo']],
    ['$.group[?(@.name == "Bo")].name', ['Bo']],
    ["$.group[?(@.name >= 'Cy')].name", ['Cy', 'Dee']],
    ['$.group[?(@.meta.rank > "1")].name', []],
    ['$.constructor', []],
    ['$.group[-9]', []],
  ])('evaluates %s', (expression, values) => {
    expect(evaluateJsonPath(data, expression)).toMatchObject({
      ok: true, formatted: JSON.stringify(values, null, 2),
    });
  });

  it('returns concrete paths for wildcards, negative indices, and escaped property names', () => {
    expect(evaluateJsonPath(data, '$.group[-1]')).toMatchObject({
      ok: true, matches: [{ path: '$.group[3]', value: data.group[3] }],
    });
    expect(evaluateJsonPath({ a: [1], 'a"b': 2 }, '$..*')).toMatchObject({
      ok: true,
      matches: [
        { path: '$.a', value: [1] },
        { path: '$["a\\"b"]', value: 2 },
        { path: '$.a[0]', value: 1 },
      ],
    });
    expect(queryJsonString('{"a":1}', '$.a')).toMatchObject({
      ok: true, matches: [{ path: '$.a', value: 1 }],
    });
  });

  it.each([
    '', 'group', '$.', '$[0', '$[0,]', '$[+1]', '$[1.2]', '$[1:3:2]', '$.group[?(@.a = 1)]',
    '$.group[?(@.a && @.b)]', '$.group[?(@.a == bare)]', '$.group[?(@.a == nullx)]',
    '$["bad\\q"]', '$["unterminated]', '$.a garbage',
  ])('rejects unsupported or incomplete expression %j', (expression) => {
    expect(evaluateJsonPath(data, expression)).toMatchObject({ ok: false, error: expect.stringMatching(/\S/) });
  });

  it('reports invalid JSON before interpreting the expression', () => {
    expect(queryJsonString('{\n x}', 'invalid path')).toMatchObject({
      ok: false, error: expect.stringContaining('line 2, column 2'),
    });
  });
});
