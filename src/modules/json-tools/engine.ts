import type { JsonErrorLocation, JsonIndent, JsonKeySort, JsonParseResult, JsonStats, JsonTransformResult } from './types';

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function getStats(input: string, value: unknown): JsonStats {
  const rootType = Array.isArray(value) ? 'array' : isRecord(value) ? 'object' : 'primitive';
  let keys = 0;
  let maxDepth = 0;
  const pending = [{ value, depth: 1 }];
  while (pending.length) {
    const { value: node, depth } = pending.pop()!;
    let children: unknown[];
    if (Array.isArray(node)) {
      children = node;
    } else if (isRecord(node)) {
      children = Object.values(node);
      keys += children.length;
    } else {
      continue;
    }
    maxDepth = Math.max(maxDepth, depth);
    for (const child of children) {
      if (child !== null && typeof child === 'object') pending.push({ value: child, depth: depth + 1 });
    }
  }
  return { bytes: new TextEncoder().encode(input).length, keys, maxDepth, rootType };
}

type ScanState = 'value' | 'objectStart' | 'arrayStart' | 'key' | 'colon' | 'arrayEnd' | 'objectEnd' | 'end';

// Native error wording varies by runtime. Walk the JSON grammar when it gives no location.
function scanErrorOffset(input: string): number {
  let offset = 0;
  const states: ScanState[] = ['end', 'value'];

  function scanString(): boolean {
    offset++;
    while (offset < input.length) {
      const char = input[offset++];
      if (char === '"') return true;
      if (char.charCodeAt(0) < 0x20) {
        offset--;
        return false;
      }
      if (char !== '\\') continue;
      if (input[offset] === 'u') {
        offset++;
        for (let digit = 0; digit < 4; digit++) {
          if (!/[0-9a-f]/i.test(input[offset] ?? '')) return false;
          offset++;
        }
      } else {
        if (!/["\\/bfnrt]/.test(input[offset] ?? '')) return false;
        offset++;
      }
    }
    return false;
  }

  function scanNumber(): boolean {
    if (input[offset] === '-') offset++;
    if (input[offset] === '0') {
      offset++;
    } else {
      if (!/[1-9]/.test(input[offset] ?? '')) return false;
      while (/\d/.test(input[offset] ?? '')) offset++;
    }
    if (input[offset] === '.') {
      offset++;
      if (!/\d/.test(input[offset] ?? '')) return false;
      while (/\d/.test(input[offset] ?? '')) offset++;
    }
    if (/[eE]/.test(input[offset] ?? '')) {
      offset++;
      if (/[+-]/.test(input[offset] ?? '')) offset++;
      if (!/\d/.test(input[offset] ?? '')) return false;
      while (/\d/.test(input[offset] ?? '')) offset++;
    }
    return true;
  }

  while (states.length) {
    while (/[ \t\r\n]/.test(input[offset] ?? '')) offset++;
    const token = input[offset];
    switch (states.pop()) {
      case 'value': {
        if (token === '{' || token === '[') {
          offset++;
          states.push(token === '{' ? 'objectStart' : 'arrayStart');
        } else if (token === '"') {
          if (!scanString()) return offset;
        } else if (token === '-' || /\d/.test(token ?? '')) {
          if (!scanNumber()) return offset;
        } else {
          const literal = token === 't' ? 'true' : token === 'f' ? 'false' : token === 'n' ? 'null' : undefined;
          if (!literal) return offset;
          for (const expected of literal) {
            if (input[offset] !== expected) return offset;
            offset++;
          }
        }
        break;
      }
      case 'objectStart':
        if (token === '}') offset++;
        else states.push('objectEnd', 'key');
        break;
      case 'arrayStart':
        if (token === ']') offset++;
        else states.push('arrayEnd', 'value');
        break;
      case 'key':
        if (token !== '"' || !scanString()) return offset;
        states.push('value', 'colon');
        break;
      case 'colon':
        if (token !== ':') return offset;
        offset++;
        break;
      case 'objectEnd':
        if (token === ',') states.push('objectEnd', 'key');
        else if (token !== '}') return offset;
        offset++;
        break;
      case 'arrayEnd':
        if (token === ',') states.push('arrayEnd', 'value');
        else if (token !== ']') return offset;
        offset++;
        break;
      case 'end':
        return offset;
    }
  }
  return offset;
}

function locateJsonError(input: string, message: string): JsonErrorLocation {
  const lines = Array.from(input.matchAll(/[^\r\n]*(?:\r\n|\r|\n|$)/g));
  // The regex also matches an empty string after a nonempty final line.
  if (input && !/[\r\n]$/.test(input)) lines.pop();
  const position = message.match(/\bat position (\d+)(?:\s+\(line \d+ column \d+\))?$/i);
  const coordinates = message.match(/\bline (\d+)\s*,?\s*column (\d+)(?:\b[^"\n]*)$/i);
  let offset = position ? Number(position[1]) : undefined;
  if (offset === undefined && coordinates) {
    const line = lines[Number(coordinates[1]) - 1];
    const column = Number(coordinates[2]);
    if (line && column >= 1 && column <= line[0].replace(/[\r\n]+$/, '').length + 1) {
      offset = line.index + column - 1;
    }
  }
  if (offset === undefined || offset > input.length) offset = scanErrorOffset(input);

  let lineIndex = lines.length - 1;
  while (lines[lineIndex].index > offset) lineIndex--;
  const current = lines[lineIndex];
  const source = current[0].replace(/[\r\n]+$/, '');
  const column = Math.min(offset - current.index, source.length) + 1;
  const padding = source.slice(0, column - 1).replace(/[^\t]/g, ' ');
  return { message, line: lineIndex + 1, column, offset, snippet: source + '\n' + padding + '^' };
}

export function parseJsonWithLocation(input: string): JsonParseResult {
  let value: unknown;
  try {
    value = JSON.parse(input);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, error: locateJsonError(input, message) };
  }
  return { ok: true, value, stats: getStats(input, value) };
}

export function sortJsonValue(value: unknown, direction: Exclude<JsonKeySort, 'none'>): unknown {
  if (Array.isArray(value)) return value.map((item: unknown) => sortJsonValue(item, direction));
  if (!isRecord(value)) return value;

  const keys = Object.keys(value).sort();
  if (direction === 'desc') keys.reverse();
  const sorted = Object.fromEntries(keys.map((key) => [key, sortJsonValue(value[key], direction)]));
  // Plain objects enumerate integer-like keys in numeric order regardless of insertion.
  return Object.keys(sorted).every((key, index) => key === keys[index])
    ? sorted
    : new Proxy(sorted, { ownKeys: (target) => {
      const ownKeys = Reflect.ownKeys(target);
      const existing = new Set(ownKeys);
      const known = new Set(keys);
      return [...keys.filter((key) => existing.has(key)), ...ownKeys.filter((key) => typeof key !== 'string' || !known.has(key))];
    } });
}

const MAX_SAFE_JSON_DEPTH = 500;

function findLossyJsonNumber(input: string): string | null {
  const tokenRe =
    /"(?:\\.|[^"\\])*"|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/g;
  let m: RegExpExecArray | null;
  while ((m = tokenRe.exec(input)) !== null) {
    const token = m[0];
    if (token.startsWith('"')) continue;
    const num = Number(token);
    if (!Number.isFinite(num)) {
      return token;
    }
    if (/^-?\d+$/.test(token)) {
      try {
        const big = BigInt(token);
        if (
          big > BigInt(Number.MAX_SAFE_INTEGER) ||
          big < BigInt(Number.MIN_SAFE_INTEGER)
        ) {
          return token;
        }
      } catch {
        return token;
      }
    }
  }
  return null;
}

function transform(input: string, sortKeys: JsonKeySort, indent?: string | number): JsonTransformResult {
  const parsed = parseJsonWithLocation(input);
  if (!parsed.ok) return parsed;
  if (parsed.stats.maxDepth > MAX_SAFE_JSON_DEPTH) {
    return {
      ok: false,
      error: {
        message: `JSON 嵌套层级过深（${parsed.stats.maxDepth} 层，超出安全上限 ${MAX_SAFE_JSON_DEPTH} 层）`,
        line: 1,
        column: 1,
        offset: 0,
        snippet: '',
      },
    };
  }
  const lossyToken = findLossyJsonNumber(input);
  if (lossyToken) {
    return {
      ok: false,
      error: {
        message: `检测到超出 IEEE-754 安全精度或溢出的数字字面量 (${lossyToken})，已阻止有损转换以保护原始数据`,
        line: 1,
        column: 1,
        offset: 0,
        snippet: lossyToken,
      },
    };
  }
  const value = sortKeys === 'none' ? parsed.value : sortJsonValue(parsed.value, sortKeys);
  return { ok: true, output: JSON.stringify(value, null, indent), stats: parsed.stats };
}

export function formatJson(
  input: string, { indent = 2, sortKeys = 'none' }: { indent?: JsonIndent; sortKeys?: JsonKeySort } = {},
): JsonTransformResult {
  return transform(input, sortKeys, indent === 'tab' ? '\t' : indent);
}

export function minifyJson(input: string, { sortKeys = 'none' }: { sortKeys?: JsonKeySort } = {}): JsonTransformResult {
  return transform(input, sortKeys);
}

export function detectJsonClipboard(text: string): { score: number; reason: string } | null {
  const input = text.trim();
  if (!/^[\[{]/.test(input) || !/[\]}]$/.test(input)) return null;
  try {
    const value: unknown = JSON.parse(input);
    return { score: 94, reason: Array.isArray(value) ? '有效 JSON 数组' : '有效 JSON 对象' };
  } catch {
    return /[":]/.test(input) ? { score: 50, reason: '疑似 JSON 片段（含语法错误）' } : null;
  }
}
