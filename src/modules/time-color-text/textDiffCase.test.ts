import { describe, expect, it } from 'vitest'
import { convertAllCases, convertCase, tokenizeIdentifier } from './caseEngine'
import { computeLineDiff, formatUnifiedDiff } from './textDiffEngine'

describe('computeLineDiff', () => {
  it('returns zero lines when both inputs are empty', () => {
    expect(computeLineDiff('', '')).toEqual({
      lines: [],
      stats: { added: 0, removed: 0, unchanged: 0, totalOld: 0, totalNew: 0 },
    })
  })

  it('preserves identical lines including a trailing blank line', () => {
    expect(computeLineDiff('same\n', 'same\n')).toEqual({
      lines: [
        { type: 'unchanged', content: 'same', oldLineNumber: 1, newLineNumber: 1 },
        { type: 'unchanged', content: '', oldLineNumber: 2, newLineNumber: 2 },
      ],
      stats: { added: 0, removed: 0, unchanged: 2, totalOld: 2, totalNew: 2 },
    })
  })

  it.each([
    ['', 'one\ntwo', 'added', [null, 1], [null, 2], 2, 0],
    ['one\ntwo', '', 'removed', [1, null], [2, null], 0, 2],
  ] as const)('handles an empty side when comparing %j with %j',
    (original, modified, type, first, second, added, removed) => {
      expect(computeLineDiff(original, modified)).toEqual({
        lines: [
          { type, content: 'one', oldLineNumber: first[0], newLineNumber: first[1] },
          { type, content: 'two', oldLineNumber: second[0], newLineNumber: second[1] },
        ],
        stats: { added, removed, unchanged: 0, totalOld: removed, totalNew: added },
      })
    })

  it('reports modified, inserted, and deleted lines with their source numbers', () => {
    expect(computeLineDiff(
      'start\nold\nkeep\ndelete\nend',
      'start\nnew\nkeep\nend\ninsert',
    )).toEqual({
      lines: [
        { type: 'unchanged', content: 'start', oldLineNumber: 1, newLineNumber: 1 },
        { type: 'removed', content: 'old', oldLineNumber: 2, newLineNumber: null },
        { type: 'added', content: 'new', oldLineNumber: null, newLineNumber: 2 },
        { type: 'unchanged', content: 'keep', oldLineNumber: 3, newLineNumber: 3 },
        { type: 'removed', content: 'delete', oldLineNumber: 4, newLineNumber: null },
        { type: 'unchanged', content: 'end', oldLineNumber: 5, newLineNumber: 4 },
        { type: 'added', content: 'insert', oldLineNumber: null, newLineNumber: 5 },
      ],
      stats: { added: 2, removed: 2, unchanged: 3, totalOld: 5, totalNew: 5 },
    })
  })

  it('keeps the longest match when a repeated line could match farther ahead', () => {
    const result = computeLineDiff('a\nb\na\nc', 'b\na\nc\na')
    expect(result.lines.filter(line => line.type === 'unchanged').map(line => line.content))
      .toEqual(['b', 'a', 'c'])
  })

  it('compares CRLF, CR, and LF as equivalent line endings', () => {
    const result = computeLineDiff('one\r\ntwo\rthree\r\n', 'one\ntwo\nthree\n')
    expect(result.stats).toEqual({ added: 0, removed: 0, unchanged: 4, totalOld: 4, totalNew: 4 })
  })

  it('ignores outer and repeated internal whitespace while retaining source content', () => {
    const result = computeLineDiff('  one\t two  \n old ', 'one two\n new ', {
      ignoreWhitespace: true,
    })
    expect(result.lines.map(line => [line.type, line.content])).toEqual([
      ['unchanged', '  one\t two  '], ['removed', ' old '], ['added', ' new '],
    ])
    expect(computeLineDiff('a b', 'ab', { ignoreWhitespace: true }).stats.unchanged).toBe(0)
  })

  it('supports ignoring case alone or in combination with whitespace', () => {
    expect(computeLineDiff('Alpha', 'alpha').stats.unchanged).toBe(0)
    expect(computeLineDiff('Alpha', 'alpha', { ignoreCase: true }).stats.unchanged).toBe(1)
    expect(computeLineDiff('  Alpha\tBeta ', 'alpha beta', { ignoreCase: true }).stats.unchanged).toBe(0)
    expect(computeLineDiff('  Alpha\tBeta ', 'alpha beta', {
      ignoreCase: true,
      ignoreWhitespace: true,
    }).stats.unchanged).toBe(1)
  })

  it('matches shared regions around a small change in a large input', () => {
    const original = Array.from({ length: 6_000 }, (_, index) => `line ${index}`)
    const modified = original.slice()
    modified.splice(3_000, 1, 'replacement', 'inserted')
    const result = computeLineDiff(original.join('\n'), modified.join('\n'))
    expect(result.stats).toEqual({
      added: 2, removed: 1, unchanged: 5_999, totalOld: 6_000, totalNew: 6_001,
    })
    expect(result.lines[3_003]).toEqual({
      type: 'unchanged', content: 'line 3001', oldLineNumber: 3_002, newLineNumber: 3_003,
    })
  })

  it('preserves both line sequences when the unmatched region exceeds the DP budget', () => {
    const shared = Array.from({ length: 1_500 }, (_, index) => `shared ${index % 5}`)
    const original = ['old start', ...shared, 'old end']
    const modified = ['new start', ...shared, 'new end']
    const result = computeLineDiff(original.join('\n'), modified.join('\n'))
    expect(result.stats).toEqual({
      added: 2, removed: 2, unchanged: 1_500, totalOld: 1_502, totalNew: 1_502,
    })
    for (const [source, key] of [[original, 'oldLineNumber'], [modified, 'newLineNumber']] as const) {
      const relevant = result.lines.filter(line => line[key] !== null)
      expect(relevant.map(line => line.content)).toEqual(source)
      expect(relevant.map(line => line[key])).toEqual(source.map((_, index) => index + 1))
    }
  })
})

describe('formatUnifiedDiff', () => {
  it('formats each kind of diff line without adding a final newline', () => {
    expect(formatUnifiedDiff(computeLineDiff('same\nold', 'same\nnew'))).toBe('  same\n- old\n+ new')
    expect(formatUnifiedDiff(computeLineDiff('', ''))).toBe('')
  })
})

describe('tokenizeIdentifier', () => {
  it.each([
    ['userProfileId', ['user', 'Profile', 'Id']],
    ['UserProfileId', ['User', 'Profile', 'Id']],
    ['XMLHttpRequest', ['XML', 'Http', 'Request']],
    ['parseHTMLString', ['parse', 'HTML', 'String']],
    ['getHTTPResponseCode', ['get', 'HTTP', 'Response', 'Code']],
    ['SNAKE_case/kebab-case.dot\t word', ['SNAKE', 'case', 'kebab', 'case', 'dot', 'word']],
    ['v2ApiKey', ['v', '2', 'Api', 'Key']],
    ['user24Id', ['user', '24', 'Id']],
    ['HTTP2XML', ['HTTP', '2', 'XML']],
    ['überGröße', ['über', 'Größe']],
    ['', []],
    [' \t\n', []],
    ['_.!/-', []],
  ])('tokenizes %j', (input, expected) => {
    expect(tokenizeIdentifier(input)).toEqual(expected)
  })
})

describe('case conversion', () => {
  it('returns all seven cases and their labels in display order', () => {
    expect(convertAllCases('parseHTMLString')).toEqual([
      { id: 'camel', label: 'camelCase', value: 'parseHtmlString' },
      { id: 'pascal', label: 'PascalCase', value: 'ParseHtmlString' },
      { id: 'snake', label: 'snake_case', value: 'parse_html_string' },
      { id: 'screamingSnake', label: 'SCREAMING_SNAKE_CASE', value: 'PARSE_HTML_STRING' },
      { id: 'kebab', label: 'kebab-case', value: 'parse-html-string' },
      { id: 'dot', label: 'dot.case', value: 'parse.html.string' },
      { id: 'title', label: 'Title Case', value: 'Parse Html String' },
    ])
  })

  it('preserves each newline and converts lines independently', () => {
    expect(convertCase('HTTPStatus\r\n\r\nuser2Id\r  \nlastWord\n', 'snake'))
      .toBe('http_status\r\n\r\nuser_2_id\r\nlast_word\n')
  })

  it('returns empty conversions when there are no identifier tokens', () => {
    expect(convertAllCases('').map(item => item.value)).toEqual(Array(7).fill(''))
    expect(convertCase(' !/ ', 'title')).toBe('')
  })
})
