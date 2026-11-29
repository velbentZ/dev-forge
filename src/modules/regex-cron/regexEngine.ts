export type RegexFlag = 'g' | 'i' | 'm' | 's' | 'u';

export const ALL_REGEX_FLAGS: readonly {
  flag: RegexFlag;
  label: string;
  description: string;
}[] = [
  { flag: 'g', label: 'g', description: '全局匹配（查找所有匹配项）' },
  { flag: 'i', label: 'i', description: '忽略大小写' },
  { flag: 'm', label: 'm', description: '多行模式（^ 和 $ 匹配每行起止）' },
  { flag: 's', label: 's', description: 'dotAll 模式（. 可匹配换行符）' },
  { flag: 'u', label: 'u', description: 'Unicode 模式（支持码点与 \\p{...}）' },
] as const;

export interface RegexGroupEntry {
  index: number;
  name?: string;
  value: string | undefined;
}

export interface RegexMatchItem {
  matchIndex: number;
  fullMatch: string;
  start: number;
  end: number;
  groups: RegexGroupEntry[];
  namedGroups: Record<string, string | undefined>;
}

export interface HighlightSegment {
  text: string;
  isMatch: boolean;
  matchIndex?: number;
}

export type RegexExecResult =
  | {
      ok: true;
      matches: RegexMatchItem[];
      segments: HighlightSegment[];
      truncated: boolean;
      elapsedMs: number;
    }
  | { ok: false; error: string };

const MAX_MATCHES = 500;

export function buildFlagsString(flags: readonly RegexFlag[]): string {
  const order: RegexFlag[] = ['g', 'i', 'm', 's', 'u'];
  const set = new Set(flags);
  return order.filter((f) => set.has(f)).join('');
}

export function executeRegex(
  pattern: string,
  flags: readonly RegexFlag[],
  testText: string,
): RegexExecResult {
  if (!pattern) {
    return {
      ok: true,
      matches: [],
      segments: testText ? [{ text: testText, isMatch: false }] : [],
      truncated: false,
      elapsedMs: 0,
    };
  }

  const flagStr = buildFlagsString(flags);
  let regex: RegExp;
  try {
    regex = new RegExp(pattern, flagStr);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : '正则表达式语法错误',
    };
  }

  const startTime = performance.now();
  const matches: RegexMatchItem[] = [];
  let truncated = false;

  if (regex.global) {
    let m: RegExpExecArray | null;
    while ((m = regex.exec(testText)) !== null) {
      if (matches.length >= MAX_MATCHES) {
        truncated = true;
        break;
      }

      const fullMatch = m[0];
      const start = m.index;
      const end = start + fullMatch.length;
      const namedGroups = m.groups ? { ...m.groups } : {};
      const groups: RegexGroupEntry[] = [];
      for (let i = 1; i < m.length; i += 1) {
        groups.push({ index: i, value: m[i] });
      }

      matches.push({
        matchIndex: matches.length,
        fullMatch,
        start,
        end,
        groups,
        namedGroups,
      });

      // Prevent infinite loop on zero-length matches (advance by full code point in Unicode mode)
      if (fullMatch.length === 0) {
        if (regex.lastIndex >= testText.length) break;
        const cp = regex.unicode ? testText.codePointAt(regex.lastIndex) : undefined;
        regex.lastIndex += cp !== undefined && cp > 0xffff ? 2 : 1;
      }
    }
  } else {
    const m = regex.exec(testText);
    if (m) {
      const fullMatch = m[0];
      const start = m.index;
      const end = start + fullMatch.length;
      const namedGroups = m.groups ? { ...m.groups } : {};
      const groups: RegexGroupEntry[] = [];
      for (let i = 1; i < m.length; i += 1) {
        groups.push({ index: i, value: m[i] });
      }
      matches.push({
        matchIndex: 0,
        fullMatch,
        start,
        end,
        groups,
        namedGroups,
      });
    }
  }

  const elapsedMs = Math.max(0, Number((performance.now() - startTime).toFixed(2)));
  const segments = buildHighlightSegments(testText, matches);

  return {
    ok: true,
    matches,
    segments,
    truncated,
    elapsedMs,
  };
}

export function buildHighlightSegments(
  text: string,
  matches: readonly RegexMatchItem[],
): HighlightSegment[] {
  if (!text) return [];
  if (matches.length === 0) {
    return [{ text, isMatch: false }];
  }

  const segments: HighlightSegment[] = [];
  let cursor = 0;

  for (const match of matches) {
    if (match.start < cursor) continue;
    if (match.start > cursor) {
      segments.push({
        text: text.slice(cursor, match.start),
        isMatch: false,
      });
    }
    if (match.end > match.start) {
      segments.push({
        text: text.slice(match.start, match.end),
        isMatch: true,
        matchIndex: match.matchIndex,
      });
    }
    cursor = Math.max(cursor, match.end);
  }

  if (cursor < text.length) {
    segments.push({
      text: text.slice(cursor),
      isMatch: false,
    });
  }

  return segments;
}
