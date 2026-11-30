import { diffJsonStrings } from '../../modules/json-tools/diffEngine';
import { formatJson, minifyJson } from '../../modules/json-tools/engine';
import { queryJsonString } from '../../modules/json-tools/jsonPathEngine';
import type { JsonIndent, JsonKeySort } from '../../modules/json-tools/types';
import { errResult, okResult, type CliToolDefinition } from '../types';

function parseIndent(raw: unknown): JsonIndent {
  if (raw === 'tab' || raw === '\t') return 'tab';
  if (raw === 4 || raw === '4') return 4;
  return 2;
}

function parseSort(raw: unknown): JsonKeySort {
  if (raw === 'asc' || raw === 'desc') return raw;
  return 'none';
}

export const jsonCliTools: readonly CliToolDefinition[] = [
  {
    id: 'json_format',
    command: ['json', 'format'],
    category: 'json',
    description: 'Format JSON with configurable indentation, recursive key sorting, and exact syntax error location.',
    acceptsInput: true,
    positionalArgs: ['input'],
    fileArgMap: { file: 'input' },
    inputSchema: {
      type: 'object',
      properties: {
        input: { type: 'string', description: 'Raw JSON string to format' },
        indent: {
          type: 'string',
          description: 'Indentation style: 2, 4, or tab',
          enum: ['2', '4', 'tab'],
          default: '2',
        },
        sort: {
          type: 'string',
          description: 'Recursive object key sort order',
          enum: ['none', 'asc', 'desc'],
          default: 'none',
        },
      },
      required: ['input'],
      additionalProperties: false,
    },
    examples: [
      'echo \'{"b":1,"a":2}\' | devforge json format --sort asc',
      'devforge json format \'{"a":1}\' --indent 4 --json',
    ],
    execute: (args) => {
      const input = String(args.input ?? '');
      const result = formatJson(input, {
        indent: parseIndent(args.indent),
        sortKeys: parseSort(args.sort),
      });
      if (!result.ok) {
        return errResult('INVALID_JSON', result.error.message, result.error);
      }
      return okResult(
        { output: result.output, stats: result.stats },
        result.output,
      );
    },
  },
  {
    id: 'json_minify',
    command: ['json', 'minify'],
    category: 'json',
    description: 'Minify JSON into compact single-line output with optional recursive key sorting.',
    acceptsInput: true,
    positionalArgs: ['input'],
    fileArgMap: { file: 'input' },
    inputSchema: {
      type: 'object',
      properties: {
        input: { type: 'string', description: 'Raw JSON string to minify' },
        sort: {
          type: 'string',
          description: 'Recursive object key sort order',
          enum: ['none', 'asc', 'desc'],
          default: 'none',
        },
      },
      required: ['input'],
      additionalProperties: false,
    },
    examples: [
      'devforge json minify --file data.json',
      'echo \'{"b": 1, "a": 2}\' | devforge json minify --sort asc --json',
    ],
    execute: (args) => {
      const input = String(args.input ?? '');
      const result = minifyJson(input, { sortKeys: parseSort(args.sort) });
      if (!result.ok) {
        return errResult('INVALID_JSON', result.error.message, result.error);
      }
      return okResult(
        { output: result.output, stats: result.stats },
        result.output,
      );
    },
  },
  {
    id: 'json_diff',
    command: ['json', 'diff'],
    category: 'json',
    description: 'Compute a structural JSON diff between two JSON documents with path-level entries and summary stats.',
    positionalArgs: ['left', 'right'],
    fileArgMap: { leftFile: 'left', rightFile: 'right' },
    inputSchema: {
      type: 'object',
      properties: {
        left: { type: 'string', description: 'Left (baseline) JSON string' },
        right: { type: 'string', description: 'Right (updated) JSON string' },
      },
      required: ['left', 'right'],
      additionalProperties: false,
    },
    examples: [
      'devforge json diff \'{"a":1,"b":2}\' \'{"a":1,"b":3,"c":4}\' --json',
      'devforge json diff --left-file old.json --right-file new.json',
    ],
    execute: (args) => {
      const left = String(args.left ?? '');
      const right = String(args.right ?? '');
      const result = diffJsonStrings(left, right);
      if (!result.ok) {
        return errResult(
          'INVALID_JSON',
          `JSON (${result.side}) error: ${result.error.message}`,
          { side: result.side, ...result.error },
        );
      }
      const changes = result.entries.filter((e) => e.kind !== 'unchanged');
      const lines =
        changes.length === 0
          ? ['No structural differences.']
          : changes.map((entry) => {
              if (entry.kind === 'added') {
                return `+ ${entry.path}: ${JSON.stringify(entry.rightValue)}`;
              }
              if (entry.kind === 'removed') {
                return `- ${entry.path}: ${JSON.stringify(entry.leftValue)}`;
              }
              return `~ ${entry.path}: ${JSON.stringify(entry.leftValue)} -> ${JSON.stringify(entry.rightValue)}`;
            });
      return okResult(
        { summary: result.summary, entries: result.entries },
        lines.join('\n'),
      );
    },
  },
  {
    id: 'json_query',
    command: ['json', 'query'],
    category: 'json',
    description: 'Evaluate a JSONPath expression against a JSON string (supports *, .., slices, and filter predicates).',
    acceptsInput: true,
    positionalArgs: ['expr', 'input'],
    fileArgMap: { file: 'input' },
    inputSchema: {
      type: 'object',
      properties: {
        expr: { type: 'string', description: 'JSONPath expression, e.g. $.items[?(@.price > 10)].name' },
        input: { type: 'string', description: 'JSON document string to query' },
      },
      required: ['expr', 'input'],
      additionalProperties: false,
    },
    examples: [
      'echo \'{"users":[{"name":"Ada"},{"name":"Linus"}]}\' | devforge json query \'$.users[*].name\' --json',
      'devforge json query \'$.a.b\' \'{"a":{"b":42}}\'',
    ],
    execute: (args) => {
      const expr = String(args.expr ?? '');
      const input = String(args.input ?? '');
      const result = queryJsonString(input, expr);
      if (!result.ok) {
        return errResult('JSONPATH_ERROR', result.error);
      }
      const values = result.matches.map((m) => m.value);
      return okResult(
        { expression: expr, count: result.matches.length, matches: result.matches, values },
        JSON.stringify(values, null, 2),
      );
    },
  },
];
