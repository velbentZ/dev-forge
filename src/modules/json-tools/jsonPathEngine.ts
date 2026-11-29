import { parseJsonWithLocation } from './engine';
import type { JsonPathMatch, JsonPathResult } from './types';

type Key = string | number;
type Literal = string | number | boolean | null;
type Operator = '==' | '!=' | '>' | '>=' | '<' | '<=';
type Comparison = { operator: Operator; literal: Literal };
type Selector =
  | { kind: 'keys'; keys: Key[] }
  | { kind: 'wildcard' }
  | { kind: 'slice'; start?: number; end?: number }
  | { kind: 'filter'; path: string[]; comparison?: Comparison };
type Step = { recursive: boolean; selector: Selector };

const identifier = /^[$_\p{ID_Start}][$_\u200c\u200d\p{ID_Continue}]*/u;
const escapes: Record<string, string> = {
  '\\': '\\', '/': '/', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t',
};

class PathParser {
  private offset = 0;

  constructor(private readonly source: string) {}

  parse(): Step[] {
    this.expect('$');
    const steps: Step[] = [];
    while (this.peek() !== undefined) {
      const recursive = this.take('..');
      const dot = recursive || this.take('.');
      const selector = (recursive || !dot) && this.take('[')
        ? this.readBracket()
        : dot ? this.readDot() : this.fail('Expected a dot or bracket selector');
      steps.push({ recursive, selector });
    }
    return steps;
  }

  private peek(): string | undefined {
    return this.source[this.offset];
  }

  private take(text: string): boolean {
    if (!this.source.startsWith(text, this.offset)) return false;
    this.offset += text.length;
    return true;
  }

  private expect(text: string): void {
    if (!this.take(text)) this.fail('Expected ' + JSON.stringify(text));
  }

  private spaces(): void {
    while (/\s/.test(this.peek() ?? '')) this.offset++;
  }

  private match(pattern: RegExp): string | undefined {
    const match = pattern.exec(this.source.slice(this.offset))?.[0];
    if (match !== undefined) this.offset += match.length;
    return match;
  }

  private fail(message: string): never {
    throw new Error(message + ' at JSONPath column ' + (this.offset + 1));
  }

  private readName(): string {
    return this.match(identifier) ?? this.fail('Expected a property name');
  }

  private readDot(): Selector {
    return this.take('*') ? { kind: 'wildcard' } : { kind: 'keys', keys: [this.readName()] };
  }

  private readBracket(): Selector {
    this.spaces();
    let selector: Selector;
    if (this.take('*')) {
      selector = { kind: 'wildcard' };
    } else if (this.take('?')) {
      selector = this.readFilter();
    } else {
      const first = this.peek() === ':' ? undefined : this.readKey();
      this.spaces();
      if (this.take(':')) {
        if (typeof first === 'string') this.fail('Expected an integer slice bound');
        this.spaces();
        const end = this.peek() === ']' ? undefined : this.readIndex();
        selector = { kind: 'slice', start: first, end };
      } else {
        if (first === undefined) this.fail('Expected a property name or array index');
        const keys = [first];
        while (this.take(',')) {
          this.spaces();
          keys.push(this.readKey());
          this.spaces();
        }
        selector = { kind: 'keys', keys };
      }
    }
    this.spaces();
    this.expect(']');
    return selector;
  }

  private readIndex(): number {
    const raw = this.match(/^-?(?:0|[1-9]\d*)/);
    if (raw === undefined || !Number.isSafeInteger(Number(raw))) this.fail('Expected a safe integer index');
    return Number(raw);
  }

  private readKey(): Key {
    return this.peek() === '"' || this.peek() === "'" ? this.readString() : this.readIndex();
  }

  private readString(): string {
    const quote = this.peek();
    this.offset++;
    let result = '';
    while (this.peek() !== undefined) {
      if (quote && this.take(quote)) return result;
      const char = this.source[this.offset++];
      if (char === '\\') {
        const escape = this.peek();
        if (escape === 'u') {
          this.offset++;
          const hex = this.match(/^[\da-f]{4}/i) ?? this.fail('Invalid Unicode escape');
          result += String.fromCharCode(parseInt(hex, 16));
        } else if (escape && (escape === '"' || escape === "'" || Object.hasOwn(escapes, escape))) {
          result += escape === '"' || escape === "'" ? escape : escapes[escape];
          this.offset++;
        } else {
          this.fail('Invalid string escape');
        }
      } else {
        if (char.charCodeAt(0) < 0x20) this.fail('Unescaped control character');
        result += char;
      }
    }
    return this.fail('Unterminated quoted string');
  }

  private readFilter(): Selector {
    this.spaces();
    this.expect('(');
    this.spaces();
    this.expect('@');
    const path: string[] = [];
    while (this.take('.')) path.push(this.readName());
    if (!path.length) this.fail('Expected a filter property after @');
    this.spaces();
    if (this.take(')')) return { kind: 'filter', path };

    const operator = this.match(/^(?:==|!=|>=|<=|>|<)/) as Operator | undefined;
    if (!operator) this.fail('Expected a comparison operator or ")"');
    this.spaces();
    const literal = this.readLiteral();
    this.spaces();
    this.expect(')');
    return { kind: 'filter', path, comparison: { operator, literal } };
  }

  private readLiteral(): Literal {
    if (this.peek() === '"' || this.peek() === "'") return this.readString();
    if (this.take('true')) return true;
    if (this.take('false')) return false;
    if (this.take('null')) return null;
    const raw = this.match(/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/);
    if (raw !== undefined) return Number(raw);
    return this.fail('Expected a string, number, boolean, or null');
  }
}

function ownKey(value: unknown, key: string): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    && Object.hasOwn(value, key) && Object.prototype.propertyIsEnumerable.call(value, key);
}

function child(node: JsonPathMatch, key: Key): JsonPathMatch | undefined {
  if (typeof key === 'number') {
    if (!Array.isArray(node.value)) return undefined;
    const index = key < 0 ? node.value.length + key : key;
    if (index < 0 || index >= node.value.length || !Object.hasOwn(node.value, index)) return undefined;
    return { path: node.path + '[' + index + ']', value: node.value[index] };
  }
  if (!ownKey(node.value, key)) return undefined;
  const suffix = key && key.match(identifier)?.[0] === key ? '.' + key : '[' + JSON.stringify(key) + ']';
  return { path: node.path + suffix, value: node.value[key] };
}

function children(node: JsonPathMatch): JsonPathMatch[] {
  if (Array.isArray(node.value)) return node.value.flatMap((_, index) => child(node, index) ?? []);
  if (node.value !== null && typeof node.value === 'object') {
    return Object.keys(node.value).flatMap((key) => child(node, key) ?? []);
  }
  return [];
}

function matchesFilter(value: unknown, path: string[], comparison?: Comparison): boolean {
  for (const key of path) {
    if (!ownKey(value, key)) return false;
    value = value[key];
  }
  if (!comparison) return true;
  const { operator, literal } = comparison;
  if (operator === '==') return value === literal;
  if (operator === '!=') return value !== literal;

  let order: number;
  if (typeof value === 'number' && typeof literal === 'number') {
    order = value === literal ? 0 : value - literal;
  } else if (typeof value === 'string' && typeof literal === 'string') {
    order = value === literal ? 0 : value < literal ? -1 : 1;
  } else {
    return false;
  }
  switch (operator) {
    case '>': return order > 0;
    case '>=': return order >= 0;
    case '<': return order < 0;
    case '<=': return order <= 0;
  }
}

function select(node: JsonPathMatch, selector: Selector): JsonPathMatch[] {
  switch (selector.kind) {
    case 'keys':
      return selector.keys.flatMap((key) => child(node, key) ?? []);
    case 'wildcard':
      return children(node);
    case 'slice': {
      if (!Array.isArray(node.value)) return [];
      const length = node.value.length;
      const bound = (index: number) => index < 0 ? Math.max(0, length + index) : Math.min(index, length);
      const end = bound(selector.end ?? length);
      const results: JsonPathMatch[] = [];
      for (let index = bound(selector.start ?? 0); index < end; index++) {
        const match = child(node, index);
        if (match) results.push(match);
      }
      return results;
    }
    case 'filter':
      return children(node).filter((match) => matchesFilter(match.value, selector.path, selector.comparison));
  }
}

function* descendants(node: JsonPathMatch): Generator<JsonPathMatch> {
  const pending = [node];
  while (pending.length) {
    const next = pending.pop()!;
    yield next;
    const nested = children(next);
    for (let index = nested.length - 1; index >= 0; index--) pending.push(nested[index]);
  }
}

export function evaluateJsonPath(data: unknown, expression: string): JsonPathResult {
  try {
    const steps = new PathParser(expression.trim()).parse();
    let matches: JsonPathMatch[] = [{ path: '$', value: data }];
    for (const { recursive, selector } of steps) {
      const next: JsonPathMatch[] = [];
      for (const match of matches) {
        for (const candidate of recursive ? descendants(match) : [match]) {
          for (const selected of select(candidate, selector)) next.push(selected);
        }
      }
      matches = next;
    }
    return { ok: true, matches, formatted: JSON.stringify(matches.map((match) => match.value), null, 2) };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

export function queryJsonString(input: string, expression: string): JsonPathResult {
  const parsed = parseJsonWithLocation(input);
  if (parsed.ok) return evaluateJsonPath(parsed.value, expression);
  const { line, column, message } = parsed.error;
  return { ok: false, error: 'Invalid JSON (line ' + line + ', column ' + column + '): ' + message };
}
