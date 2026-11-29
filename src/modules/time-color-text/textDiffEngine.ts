export type DiffLineType = 'unchanged' | 'added' | 'removed'

export interface DiffLine {
  type: DiffLineType
  content: string
  oldLineNumber: number | null
  newLineNumber: number | null
}

export interface DiffStats {
  added: number
  removed: number
  unchanged: number
  totalOld: number
  totalNew: number
}

export interface LineDiffOptions {
  ignoreWhitespace?: boolean
  ignoreCase?: boolean
}

export interface LineDiffResult {
  lines: DiffLine[]
  stats: DiffStats
}

type MatchLine = (oldIndex: number, newIndex: number) => void

const MAX_DP_CELLS = 2_000_000

function splitLines(text: string): string[] {
  return text === '' ? [] : text.replace(/\r\n?/g, '\n').split('\n')
}

function comparisonKey(line: string, options: LineDiffOptions): string {
  const spaced = options.ignoreWhitespace ? line.trim().replace(/\s+/g, ' ') : line
  return options.ignoreCase ? spaced.toLowerCase() : spaced
}

function matchLcs(
  oldKeys: string[], newKeys: string[], start: number, oldEnd: number, newEnd: number,
  match: MatchLine,
): void {
  const oldCount = oldEnd - start
  const newCount = newEnd - start
  const width = newCount + 1
  const lengths = new Uint32Array((oldCount + 1) * width)

  // Each cell stores the LCS length from this pair of positions to the end.
  for (let i = oldCount - 1; i >= 0; i--) {
    for (let j = newCount - 1; j >= 0; j--) {
      const cell = i * width + j
      lengths[cell] = oldKeys[start + i] === newKeys[start + j]
        ? 1 + lengths[cell + width + 1]
        : Math.max(lengths[cell + width], lengths[cell + 1])
    }
  }

  let i = 0
  let j = 0
  while (i < oldCount && j < newCount) {
    const cell = i * width + j
    if (oldKeys[start + i] === newKeys[start + j]) {
      match(start + i++, start + j++)
    } else if (lengths[cell + width] >= lengths[cell + 1]) {
      i++
    } else {
      j++
    }
  }
}

function matchGreedily(
  oldKeys: string[], newKeys: string[], start: number, oldEnd: number, newEnd: number,
  match: MatchLine,
): void {
  const byKey = new Map<string, { positions: number[]; cursor: number }>()
  for (let j = start; j < newEnd; j++) {
    const key = newKeys[j]
    const entry = byKey.get(key)
    if (entry) {
      entry.positions.push(j)
    } else {
      byKey.set(key, { positions: [j], cursor: 0 })
    }
  }

  // Each indexed position is visited at most once, even for repeated lines.
  let nextNew = start
  for (let i = start; i < oldEnd && nextNew < newEnd; i++) {
    const entry = byKey.get(oldKeys[i])
    if (!entry) continue

    const { positions } = entry
    while (entry.cursor < positions.length && positions[entry.cursor] < nextNew) {
      entry.cursor++
    }
    if (entry.cursor < positions.length) {
      const j = positions[entry.cursor++]
      match(i, j)
      nextNew = j + 1
    }
  }
}

export function computeLineDiff(
  original: string, modified: string, options: LineDiffOptions = {},
): LineDiffResult {
  const oldLines = splitLines(original)
  const newLines = splitLines(modified)
  const oldKeys = oldLines.map(line => comparisonKey(line, options))
  const newKeys = newLines.map(line => comparisonKey(line, options))
  const lines: DiffLine[] = []
  const stats: DiffStats = {
    added: 0, removed: 0, unchanged: 0, totalOld: oldLines.length, totalNew: newLines.length,
  }
  let oldIndex = 0
  let newIndex = 0

  function emitGap(oldEnd: number, newEnd: number): void {
    while (oldIndex < oldEnd) {
      lines.push({ type: 'removed', content: oldLines[oldIndex], oldLineNumber: ++oldIndex, newLineNumber: null })
      stats.removed++
    }
    while (newIndex < newEnd) {
      lines.push({ type: 'added', content: newLines[newIndex], oldLineNumber: null, newLineNumber: ++newIndex })
      stats.added++
    }
  }

  function emitMatch(oldMatch: number, newMatch: number): void {
    emitGap(oldMatch, newMatch)
    lines.push({
      type: 'unchanged',
      content: oldLines[oldIndex],
      oldLineNumber: ++oldIndex,
      newLineNumber: ++newIndex,
    })
    stats.unchanged++
  }

  while (oldIndex < oldKeys.length && newIndex < newKeys.length && oldKeys[oldIndex] === newKeys[newIndex]) {
    emitMatch(oldIndex, newIndex)
  }
  const start = oldIndex
  let oldEnd = oldKeys.length
  let newEnd = newKeys.length
  while (oldEnd > start && newEnd > start && oldKeys[oldEnd - 1] === newKeys[newEnd - 1]) {
    oldEnd--
    newEnd--
  }

  if (oldEnd > start && newEnd > start) {
    const cells = (oldEnd - start + 1) * (newEnd - start + 1)
    const matchMiddle = cells <= MAX_DP_CELLS ? matchLcs : matchGreedily
    matchMiddle(oldKeys, newKeys, start, oldEnd, newEnd, emitMatch)
  }

  while (oldEnd < oldKeys.length) {
    emitMatch(oldEnd++, newEnd++)
  }
  emitGap(oldKeys.length, newKeys.length)
  return { lines, stats }
}

const DIFF_PREFIX: Record<DiffLineType, string> = {
  unchanged: '  ',
  added: '+ ',
  removed: '- ',
}

export function formatUnifiedDiff(result: LineDiffResult): string {
  return result.lines.map(line => DIFF_PREFIX[line.type] + line.content).join('\n')
}
