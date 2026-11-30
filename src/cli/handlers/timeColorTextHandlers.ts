import { detectBase64OrUrlClipboard } from '../../modules/encoding-security/base64UrlEngine';
import { detectHashClipboard } from '../../modules/encoding-security/hashEngine';
import { detectIdClipboard } from '../../modules/encoding-security/idEngine';
import { detectJwtClipboard } from '../../modules/encoding-security/jwtEngine';
import { detectJsonClipboard } from '../../modules/json-tools/engine';
import { detectCronClipboard } from '../../modules/regex-cron/cronEngine';
import {
  convertAllCases,
  convertCase,
  type NamingCaseId,
} from '../../modules/time-color-text/caseEngine';
import {
  calculateWcagContrast,
  detectColorClipboard,
  parseColor,
} from '../../modules/time-color-text/colorEngine';
import {
  computeLineDiff,
  formatUnifiedDiff,
} from '../../modules/time-color-text/textDiffEngine';
import {
  buildTimestampResult,
  detectTimestampClipboard,
  parseTimestampInput,
  type TimestampUnit,
} from '../../modules/time-color-text/timestampEngine';
import { errResult, okResult, type CliToolDefinition } from '../types';

const NAMING_CASES: readonly NamingCaseId[] = [
  'camel',
  'pascal',
  'snake',
  'screamingSnake',
  'kebab',
  'dot',
  'title',
];

const DETECTORS = [
  { toolId: 'json-workbench', cliCommand: 'devforge json format', detect: detectJsonClipboard },
  { toolId: 'jwt-inspector', cliCommand: 'devforge jwt decode', detect: detectJwtClipboard },
  { toolId: 'base64-url', cliCommand: 'devforge base64 decode', detect: detectBase64OrUrlClipboard },
  { toolId: 'hash-generator', cliCommand: 'devforge hash', detect: detectHashClipboard },
  { toolId: 'id-generator', cliCommand: 'devforge id inspect', detect: detectIdClipboard },
  { toolId: 'cron-parser', cliCommand: 'devforge cron parse', detect: detectCronClipboard },
  { toolId: 'timestamp-converter', cliCommand: 'devforge time parse', detect: detectTimestampClipboard },
  { toolId: 'color-converter', cliCommand: 'devforge color parse', detect: detectColorClipboard },
] as const;

export const timeColorTextCliTools: readonly CliToolDefinition[] = [
  {
    id: 'time_parse',
    command: ['time', 'parse'],
    category: 'time-color-text',
    description: 'Convert Unix timestamps (seconds or ms), ISO 8601, RFC 2822, or "now" into multi-timezone representations.',
    acceptsInput: true,
    positionalArgs: ['input'],
    inputSchema: {
      type: 'object',
      properties: {
        input: {
          type: 'string',
          description: 'Unix timestamp, ISO 8601 / RFC 2822 string, or "now"',
          default: 'now',
        },
        unit: {
          type: 'string',
          description: 'Numeric timestamp unit interpretation',
          enum: ['auto', 'seconds', 'milliseconds'],
          default: 'auto',
        },
      },
      additionalProperties: false,
    },
    examples: [
      'devforge time parse 1700000000 --json',
      'devforge time parse "now"',
      'devforge time parse "2026-06-01T12:00:00Z"',
    ],
    execute: (args) => {
      const raw = String(args.input ?? 'now').trim();
      const unit: TimestampUnit =
        args.unit === 'seconds' || args.unit === 'milliseconds' ? args.unit : 'auto';
      const res =
        !raw || raw.toLowerCase() === 'now'
          ? buildTimestampResult(Date.now(), 'milliseconds')
          : parseTimestampInput(raw, unit);
      if (!res.ok) return errResult('INVALID_TIMESTAMP', res.error);
      const d = res.data;
      const lines = [
        `ISO UTC:   ${d.isoUtc}`,
        `Unix (s):  ${d.epochSeconds}`,
        `Unix (ms): ${d.epochMs}`,
        `RFC 2822:  ${d.rfc2822}`,
        ...d.timezones.map((tz) => `${tz.timeZone.padEnd(20)} ${tz.formatted} (${tz.offset})`),
      ];
      return okResult(d, lines.join('\n'));
    },
  },
  {
    id: 'color_parse',
    command: ['color', 'parse'],
    category: 'time-color-text',
    description: 'Parse a HEX, RGB(A), or HSL(A) color and convert to all standard representations.',
    acceptsInput: true,
    positionalArgs: ['input'],
    inputSchema: {
      type: 'object',
      properties: {
        input: { type: 'string', description: 'Color value (e.g. #ea580c, rgb(234,88,12), hsl(21,90%,48%))' },
      },
      required: ['input'],
      additionalProperties: false,
    },
    examples: ['devforge color parse "#ea580c" --json'],
    execute: (args) => {
      const res = parseColor(String(args.input ?? ''));
      if (!res.ok) return errResult('INVALID_COLOR', res.error);
      const d = res.data;
      const text = [
        `HEX6: ${d.hex6}`,
        `HEX8: ${d.hex8}`,
        `RGB:  ${d.rgbCss}`,
        `HSL:  ${d.hslCss}`,
      ].join('\n');
      return okResult(d, text);
    },
  },
  {
    id: 'color_contrast',
    command: ['color', 'contrast'],
    category: 'time-color-text',
    description: 'Calculate WCAG 2.1 contrast ratio and AA/AAA pass grades between a foreground and background color.',
    positionalArgs: ['fg', 'bg'],
    inputSchema: {
      type: 'object',
      properties: {
        fg: { type: 'string', description: 'Foreground color (HEX/RGB/HSL)' },
        bg: { type: 'string', description: 'Background color (HEX/RGB/HSL)' },
      },
      required: ['fg', 'bg'],
      additionalProperties: false,
    },
    examples: ['devforge color contrast "#ffffff" "#ea580c" --json'],
    execute: (args) => {
      const fg = parseColor(String(args.fg ?? ''));
      if (!fg.ok) return errResult('INVALID_FOREGROUND_COLOR', fg.error);
      const bg = parseColor(String(args.bg ?? ''));
      if (!bg.ok) return errResult('INVALID_BACKGROUND_COLOR', bg.error);
      const contrast = calculateWcagContrast(fg.data.rgba, bg.data.rgba);
      const text = [
        `Ratio: ${contrast.ratioFormatted} (${contrast.grade})`,
        `AA Normal (>=4.5):  ${contrast.aaNormal ? 'PASS' : 'FAIL'}`,
        `AA Large  (>=3.0):  ${contrast.aaLarge ? 'PASS' : 'FAIL'}`,
        `AAA Normal (>=7.0): ${contrast.aaaNormal ? 'PASS' : 'FAIL'}`,
      ].join('\n');
      return okResult(
        { foreground: fg.data, background: bg.data, contrast },
        text,
      );
    },
  },
  {
    id: 'text_diff',
    command: ['text', 'diff'],
    category: 'time-color-text',
    description: 'Compute a line-level LCS diff between two text inputs with optional whitespace/case folding and unified diff output.',
    positionalArgs: ['left', 'right'],
    fileArgMap: { leftFile: 'left', rightFile: 'right' },
    inputSchema: {
      type: 'object',
      properties: {
        left: { type: 'string', description: 'Original (left) text' },
        right: { type: 'string', description: 'Modified (right) text' },
        ignoreWhitespace: { type: 'boolean', description: 'Ignore leading/trailing and repeated whitespace', default: false },
        ignoreCase: { type: 'boolean', description: 'Compare lines case-insensitively', default: false },
      },
      required: ['left', 'right'],
      additionalProperties: false,
    },
    examples: [
      'devforge text diff --left-file a.txt --right-file b.txt',
      'devforge text diff "hello\\nworld" "hello\\ndevforge" --json',
    ],
    execute: (args) => {
      const result = computeLineDiff(String(args.left ?? ''), String(args.right ?? ''), {
        ignoreWhitespace: Boolean(args.ignoreWhitespace),
        ignoreCase: Boolean(args.ignoreCase),
      });
      const unified = formatUnifiedDiff(result);
      return okResult({ ...result, unified }, unified);
    },
  },
  {
    id: 'text_case',
    command: ['text', 'case'],
    category: 'time-color-text',
    description: 'Convert identifiers between camelCase, PascalCase, snake_case, SCREAMING_SNAKE_CASE, kebab-case, dot.case, and Title Case.',
    acceptsInput: true,
    positionalArgs: ['input'],
    fileArgMap: { file: 'input' },
    inputSchema: {
      type: 'object',
      properties: {
        input: { type: 'string', description: 'Identifier or multi-line text to convert' },
        to: {
          type: 'string',
          description: 'Target naming convention, or "all" for every style',
          enum: ['all', ...NAMING_CASES],
          default: 'all',
        },
      },
      required: ['input'],
      additionalProperties: false,
    },
    examples: [
      'devforge text case "getHTTPResponseCode" --to snake',
      'devforge text case "user_profile_id" --json',
    ],
    execute: (args) => {
      const input = String(args.input ?? '');
      const target = String(args.to ?? 'all');
      if (target === 'all') {
        const conversions = convertAllCases(input);
        const text = conversions.map((c) => `${c.label.padEnd(22)} ${c.value}`).join('\n');
        return okResult({ input, conversions }, text);
      }
      if (!NAMING_CASES.includes(target as NamingCaseId)) {
        return errResult('INVALID_CASE', `不支持的命名风格: ${target}`);
      }
      const output = convertCase(input, target as NamingCaseId);
      return okResult({ input, to: target, output }, output);
    },
  },
  {
    id: 'clipboard_detect',
    command: ['detect'],
    category: 'meta',
    description: 'Auto-detect what DevForge tools match a snippet (JSON, JWT, Base64/URL, Hash, UUID/ULID, Cron, Timestamp, Color).',
    acceptsInput: true,
    positionalArgs: ['input'],
    fileArgMap: { file: 'input' },
    inputSchema: {
      type: 'object',
      properties: {
        input: { type: 'string', description: 'Text snippet to classify' },
      },
      required: ['input'],
      additionalProperties: false,
    },
    examples: [
      'devforge detect "0 9 * * MON-FRI" --json',
      'pbpaste | devforge detect --json',
    ],
    execute: (args) => {
      const input = String(args.input ?? '');
      const matches = DETECTORS.flatMap((entry) => {
        const match = entry.detect(input);
        if (!match) return [];
        return [{ toolId: entry.toolId, cliCommand: entry.cliCommand, ...match }];
      }).sort((a, b) => b.score - a.score);
      const text =
        matches.length === 0
          ? 'No matching DevForge tool detected.'
          : matches
              .map((m) => `[${m.score}] ${m.toolId} (${m.cliCommand}) — ${m.reason}`)
              .join('\n');
      return okResult({ matches }, text);
    },
  },
];
