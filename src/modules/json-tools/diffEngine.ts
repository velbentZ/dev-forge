import { parseJsonWithLocation } from './engine';
import type { JsonDiffEntry, JsonDiffError, JsonDiffResult, JsonDiffSummary } from './types';

function childPath(path: string, key: string | number): string {
  if (typeof key === 'number') return path + '[' + key + ']';
  return /^[$_\p{ID_Start}][$_\u200c\u200d\p{ID_Continue}]*$/u.test(key)
    ? path + '.' + key
    : path + '[' + JSON.stringify(key) + ']';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function diffJsonValues(left: unknown, right: unknown): { entries: JsonDiffEntry[]; summary: JsonDiffSummary } {
  const entries: JsonDiffEntry[] = [];
  const summary: JsonDiffSummary = { added: 0, removed: 0, changed: 0, unchanged: 0 };

  function add(entry: JsonDiffEntry): void {
    entries.push(entry);
    summary[entry.kind]++;
  }

  function walk(a: unknown, b: unknown, path: string): void {
    if (Array.isArray(a) && Array.isArray(b)) {
      if (a.length === 0 && b.length === 0) {
        add({ path, kind: 'unchanged', leftValue: a, rightValue: b });
      }
      for (let index = 0; index < Math.max(a.length, b.length); index++) {
        const next = childPath(path, index);
        if (index >= a.length) add({ path: next, kind: 'added', rightValue: b[index] });
        else if (index >= b.length) add({ path: next, kind: 'removed', leftValue: a[index] });
        else walk(a[index], b[index], next);
      }
    } else if (isRecord(a) && isRecord(b)) {
      const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort();
      if (!keys.length) add({ path, kind: 'unchanged', leftValue: a, rightValue: b });
      for (const key of keys) {
        const next = childPath(path, key);
        if (!Object.hasOwn(a, key)) add({ path: next, kind: 'added', rightValue: b[key] });
        else if (!Object.hasOwn(b, key)) add({ path: next, kind: 'removed', leftValue: a[key] });
        else walk(a[key], b[key], next);
      }
    } else {
      add({ path, kind: a === b ? 'unchanged' : 'changed', leftValue: a, rightValue: b });
    }
  }

  walk(left, right, '$');
  return { entries, summary };
}

const MAX_DIFF_DEPTH = 500;

export function diffJsonStrings(leftInput: string, rightInput: string): JsonDiffResult | JsonDiffError {
  const left = parseJsonWithLocation(leftInput);
  if (!left.ok) return { ok: false, side: 'left', error: left.error };
  if (left.stats.maxDepth > MAX_DIFF_DEPTH) {
    return {
      ok: false,
      side: 'left',
      error: {
        message: `左侧 JSON 嵌套层级过深（${left.stats.maxDepth} 层，超出安全上限 ${MAX_DIFF_DEPTH} 层）`,
        line: 1,
        column: 1,
        offset: 0,
        snippet: '',
      },
    };
  }
  const right = parseJsonWithLocation(rightInput);
  if (!right.ok) return { ok: false, side: 'right', error: right.error };
  if (right.stats.maxDepth > MAX_DIFF_DEPTH) {
    return {
      ok: false,
      side: 'right',
      error: {
        message: `右侧 JSON 嵌套层级过深（${right.stats.maxDepth} 层，超出安全上限 ${MAX_DIFF_DEPTH} 层）`,
        line: 1,
        column: 1,
        offset: 0,
        snippet: '',
      },
    };
  }
  return { ok: true, ...diffJsonValues(left.value, right.value) };
}
