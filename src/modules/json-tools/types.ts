export type JsonIndent = 2 | 4 | 'tab';
export type JsonKeySort = 'none' | 'asc' | 'desc';

export interface JsonErrorLocation {
  message: string;
  line: number;
  column: number;
  offset: number;
  snippet: string;
}

export interface JsonStats {
  bytes: number;
  keys: number;
  maxDepth: number;
  rootType: 'object' | 'array' | 'primitive';
}

export type JsonParseResult =
  | { ok: true; value: unknown; stats: JsonStats }
  | { ok: false; error: JsonErrorLocation };

export type JsonTransformResult =
  | { ok: true; output: string; stats: JsonStats }
  | { ok: false; error: JsonErrorLocation };

export type DiffKind = 'added' | 'removed' | 'changed' | 'unchanged';

export interface JsonDiffEntry {
  path: string;
  kind: DiffKind;
  leftValue?: unknown;
  rightValue?: unknown;
}

export interface JsonDiffSummary {
  added: number;
  removed: number;
  changed: number;
  unchanged: number;
}

export interface JsonDiffResult {
  ok: true;
  entries: JsonDiffEntry[];
  summary: JsonDiffSummary;
}

export interface JsonDiffError {
  ok: false;
  side: 'left' | 'right';
  error: JsonErrorLocation;
}

export interface JsonPathMatch {
  path: string;
  value: unknown;
}

export type JsonPathResult =
  | { ok: true; matches: JsonPathMatch[]; formatted: string }
  | { ok: false; error: string };
