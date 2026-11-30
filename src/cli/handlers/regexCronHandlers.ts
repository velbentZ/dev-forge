import { getNextCronRuns, parseCron } from '../../modules/regex-cron/cronEngine';
import { executeRegex, type RegexFlag } from '../../modules/regex-cron/regexEngine';
import { errResult, okResult, type CliToolDefinition } from '../types';

const VALID_FLAGS = new Set<RegexFlag>(['g', 'i', 'm', 's', 'u']);

function parseRegexFlags(raw: unknown): { ok: true; flags: RegexFlag[] } | { ok: false; error: string } {
  if (raw === undefined || raw === null || raw === '') {
    return { ok: true, flags: ['g'] };
  }
  const chars = Array.isArray(raw)
    ? raw.map((item) => String(item))
    : String(raw).split('');
  const flags: RegexFlag[] = [];
  for (const ch of chars) {
    if (!VALID_FLAGS.has(ch as RegexFlag)) {
      return {
        ok: false,
        error: `无效的正则标志位 '${ch}'（仅支持 g, i, m, s, u）`,
      };
    }
    if (!flags.includes(ch as RegexFlag)) {
      flags.push(ch as RegexFlag);
    }
  }
  return { ok: true, flags };
}

export const regexCronCliTools: readonly CliToolDefinition[] = [
  {
    id: 'regex_match',
    command: ['regex', 'match'],
    category: 'regex-cron',
    description: 'Run a regular expression against input text and return all matches, positions, and numbered/named capture groups.',
    acceptsInput: true,
    positionalArgs: ['pattern', 'input'],
    fileArgMap: { file: 'input' },
    inputSchema: {
      type: 'object',
      properties: {
        pattern: { type: 'string', description: 'Regular expression pattern (without surrounding slashes)' },
        input: { type: 'string', description: 'Target text to test against' },
        flags: {
          type: 'string',
          description: 'Regex flags string composed of g, i, m, s, u',
          default: 'g',
        },
      },
      required: ['pattern', 'input'],
      additionalProperties: false,
    },
    examples: [
      'devforge regex match "(?<user>\\w+)@(?<host>[\\w.]+)" "contact: ada@devforge.local" --flags gi --json',
    ],
    execute: (args) => {
      const pattern = String(args.pattern ?? '');
      const input = String(args.input ?? '');
      const parsedFlags = parseRegexFlags(args.flags);
      if (!parsedFlags.ok) {
        return errResult('INVALID_REGEX_FLAGS', parsedFlags.error);
      }
      const res = executeRegex(pattern, parsedFlags.flags, input);
      if (!res.ok) {
        return errResult('INVALID_REGEX', res.error);
      }
      const text =
        res.matches.length === 0
          ? 'No matches.'
          : res.matches
              .map((m) => `[${m.matchIndex}] (${m.start}-${m.end}) ${JSON.stringify(m.fullMatch)}`)
              .join('\n');
      return okResult(
        {
          pattern,
          flags: parsedFlags.flags.join(''),
          matchCount: res.matches.length,
          truncated: res.truncated,
          elapsedMs: res.elapsedMs,
          matches: res.matches,
        },
        text,
      );
    },
  },
  {
    id: 'cron_parse',
    command: ['cron', 'parse'],
    category: 'regex-cron',
    description: 'Parse a 5-field, 6-field (with seconds), or macro (@daily/@hourly/etc.) Cron expression into Chinese semantic explanation and field breakdown.',
    acceptsInput: true,
    positionalArgs: ['input'],
    inputSchema: {
      type: 'object',
      properties: {
        input: { type: 'string', description: 'Cron expression or macro (e.g. "0 9 * * MON-FRI" or "@daily")' },
      },
      required: ['input'],
      additionalProperties: false,
    },
    examples: [
      'devforge cron parse "0 9 * * MON-FRI" --json',
      'devforge cron parse "@hourly"',
    ],
    execute: (args) => {
      const res = parseCron(String(args.input ?? ''));
      if (!res.ok) {
        return errResult('INVALID_CRON', res.error, res.field ? { field: res.field } : undefined);
      }
      const text = [
        `Expression: ${res.data.normalized}`,
        `Description: ${res.data.descriptionZh}`,
        ...res.data.fields.map((f) => `  - ${f.label} (${f.raw}): ${f.descriptionZh}`),
      ].join('\n');
      return okResult(res.data, text);
    },
  },
  {
    id: 'cron_next',
    command: ['cron', 'next'],
    category: 'regex-cron',
    description: 'Compute upcoming trigger timestamps for a 5/6-field or macro Cron expression.',
    acceptsInput: true,
    positionalArgs: ['input'],
    inputSchema: {
      type: 'object',
      properties: {
        input: { type: 'string', description: 'Cron expression or macro' },
        count: {
          type: 'integer',
          description: 'Number of upcoming executions to compute (1–50)',
          minimum: 1,
          maximum: 50,
          default: 5,
        },
        from: {
          type: 'string',
          description: 'Optional starting ISO 8601 date string (defaults to current time)',
        },
      },
      required: ['input'],
      additionalProperties: false,
    },
    examples: [
      'devforge cron next "*/15 * * * *" --count 5 --json',
      'devforge cron next "@daily" --from "2026-01-01T00:00:00Z" --count 3',
    ],
    execute: (args) => {
      const expr = String(args.input ?? '');
      const count = typeof args.count === 'number' ? args.count : 5;
      if (!Number.isInteger(count) || count < 1 || count > 50) {
        return errResult('INVALID_COUNT', 'count 必须是 1 到 50 之间的整数');
      }
      const fromDate =
        typeof args.from === 'string' && args.from.trim()
          ? new Date(args.from.trim())
          : new Date();
      if (!Number.isFinite(fromDate.getTime())) {
        return errResult('INVALID_DATE', `无效的起始时间: ${String(args.from)}`);
      }
      const parsed = parseCron(expr);
      if (!parsed.ok) {
        return errResult('INVALID_CRON', parsed.error, parsed.field ? { field: parsed.field } : undefined);
      }
      const next = getNextCronRuns(parsed.data, count, fromDate);
      if (!next.ok) {
        return errResult('CRON_SCHEDULE_ERROR', next.error);
      }
      const runs = next.runs.map((d) => ({
        iso: d.toISOString(),
        epochMs: d.getTime(),
        epochSeconds: Math.floor(d.getTime() / 1000),
      }));
      return okResult(
        {
          expression: parsed.data.normalized,
          descriptionZh: parsed.data.descriptionZh,
          from: fromDate.toISOString(),
          runs,
        },
        runs.map((r) => r.iso).join('\n'),
      );
    },
  },
];
