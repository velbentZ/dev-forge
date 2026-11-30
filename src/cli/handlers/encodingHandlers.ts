import {
  decodeBase64ToUtf8,
  decodeUrlText,
  encodeUrlText,
  encodeUtf8ToBase64,
  parseUrlAndQuery,
  type UrlEncodeMode,
} from '../../modules/encoding-security/base64UrlEngine';
import { decodeJwt } from '../../modules/encoding-security/jwtEngine';
import { errResult, okResult, type CliToolDefinition } from '../types';

function parseUrlMode(raw: unknown): UrlEncodeMode {
  return raw === 'uri' ? 'uri' : 'component';
}

export const encodingCliTools: readonly CliToolDefinition[] = [
  {
    id: 'jwt_decode',
    command: ['jwt', 'decode'],
    category: 'encoding',
    description:
      'Decode a JWT token into header, payload, signature metadata, and exp/nbf/iat validity status (inspection only).',
    acceptsInput: true,
    positionalArgs: ['input'],
    fileArgMap: { file: 'input' },
    inputSchema: {
      type: 'object',
      properties: {
        input: { type: 'string', description: 'JWT string (optional Bearer prefix supported)' },
      },
      required: ['input'],
      additionalProperties: false,
    },
    examples: [
      'devforge jwt decode "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.sig" --json',
    ],
    execute: (args) => {
      const result = decodeJwt(String(args.input ?? ''));
      if (!result.ok) {
        return errResult('INVALID_JWT', result.error);
      }
      const d = result.data;
      const text = [
        `Algorithm: ${d.algorithm} (${d.tokenType})`,
        `Status: ${d.statusText} (${d.status})`,
        `Header:\n${d.headerFormatted}`,
        `Payload:\n${d.payloadFormatted}`,
      ].join('\n');
      return okResult(d, text);
    },
  },
  {
    id: 'base64_encode',
    command: ['base64', 'encode'],
    category: 'encoding',
    description: 'Encode UTF-8 text into standard or URL-safe Base64.',
    acceptsInput: true,
    positionalArgs: ['input'],
    fileArgMap: { file: 'input' },
    inputSchema: {
      type: 'object',
      properties: {
        input: { type: 'string', description: 'UTF-8 text to encode' },
        urlSafe: { type: 'boolean', description: 'Use URL-safe alphabet (- and _)', default: false },
        stripPadding: {
          type: 'boolean',
          description: 'Strip trailing = padding characters',
          default: false,
        },
      },
      required: ['input'],
      additionalProperties: false,
    },
    examples: [
      'devforge base64 encode "hello world"',
      'devforge base64 encode "a+b/c" --url-safe --strip-padding --json',
    ],
    execute: (args) => {
      const urlSafe = Boolean(args.urlSafe);
      const stripPadding =
        args.stripPadding === undefined ? urlSafe : Boolean(args.stripPadding);
      const res = encodeUtf8ToBase64(String(args.input ?? ''), {
        urlSafe,
        stripPadding,
      });
      if (!res.ok) return errResult('BASE64_ENCODE_ERROR', res.error);
      return okResult(
        { output: res.output, byteLength: res.byteLength, urlSafe, stripPadding },
        res.output,
      );
    },
  },
  {
    id: 'base64_decode',
    command: ['base64', 'decode'],
    category: 'encoding',
    description: 'Decode standard or URL-safe Base64 into UTF-8 text.',
    acceptsInput: true,
    positionalArgs: ['input'],
    fileArgMap: { file: 'input' },
    inputSchema: {
      type: 'object',
      properties: {
        input: { type: 'string', description: 'Base64 or Base64URL string to decode' },
        urlSafe: {
          type: 'boolean',
          description: 'Strictly require URL-safe alphabet',
          default: false,
        },
      },
      required: ['input'],
      additionalProperties: false,
    },
    examples: ['devforge base64 decode "aGVsbG8gd29ybGQ=" --json'],
    execute: (args) => {
      const res = decodeBase64ToUtf8(String(args.input ?? ''), {
        urlSafe: Boolean(args.urlSafe),
      });
      if (!res.ok) return errResult('BASE64_DECODE_ERROR', res.error);
      return okResult({ output: res.output, byteLength: res.byteLength }, res.output);
    },
  },
  {
    id: 'url_encode',
    command: ['url', 'encode'],
    category: 'encoding',
    description: 'Percent-encode a string using encodeURIComponent (component) or encodeURI (uri).',
    acceptsInput: true,
    positionalArgs: ['input'],
    fileArgMap: { file: 'input' },
    inputSchema: {
      type: 'object',
      properties: {
        input: { type: 'string', description: 'Text or URL to encode' },
        mode: {
          type: 'string',
          description: 'Encoding mode: component or uri',
          enum: ['component', 'uri'],
          default: 'component',
        },
      },
      required: ['input'],
      additionalProperties: false,
    },
    examples: ['devforge url encode "hello world & foo=bar"'],
    execute: (args) => {
      const mode = parseUrlMode(args.mode);
      const res = encodeUrlText(String(args.input ?? ''), mode);
      if (!res.ok) return errResult('URL_ENCODE_ERROR', res.error);
      return okResult({ output: res.output, byteLength: res.byteLength, mode }, res.output);
    },
  },
  {
    id: 'url_decode',
    command: ['url', 'decode'],
    category: 'encoding',
    description: 'Decode a percent-encoded URL or query component.',
    acceptsInput: true,
    positionalArgs: ['input'],
    fileArgMap: { file: 'input' },
    inputSchema: {
      type: 'object',
      properties: {
        input: { type: 'string', description: 'Percent-encoded text to decode' },
        mode: {
          type: 'string',
          description: 'Decoding mode: component or uri',
          enum: ['component', 'uri'],
          default: 'component',
        },
        plusAsSpace: {
          type: 'boolean',
          description: 'Treat + as space in component mode',
          default: true,
        },
      },
      required: ['input'],
      additionalProperties: false,
    },
    examples: ['devforge url decode "hello%20world%21"'],
    execute: (args) => {
      const mode = parseUrlMode(args.mode);
      const plusAsSpace = args.plusAsSpace === undefined ? true : Boolean(args.plusAsSpace);
      const res = decodeUrlText(String(args.input ?? ''), mode, plusAsSpace);
      if (!res.ok) return errResult('URL_DECODE_ERROR', res.error);
      return okResult({ output: res.output, byteLength: res.byteLength, mode }, res.output);
    },
  },
  {
    id: 'url_parse',
    command: ['url', 'parse'],
    category: 'encoding',
    description:
      'Parse a full URL or query string into protocol, host, path, hash, and decoded query parameters.',
    acceptsInput: true,
    positionalArgs: ['input'],
    fileArgMap: { file: 'input' },
    inputSchema: {
      type: 'object',
      properties: {
        input: { type: 'string', description: 'Full URL or query string (?a=1&b=2)' },
      },
      required: ['input'],
      additionalProperties: false,
    },
    examples: ['devforge url parse "https://example.com/api?page=2&tag=dev" --json'],
    execute: (args) => {
      const parsed = parseUrlAndQuery(String(args.input ?? ''));
      if (!parsed) {
        return errResult('INVALID_URL', '无法解析为有效 URL 或查询参数字符串');
      }
      return okResult(parsed, JSON.stringify(parsed, null, 2));
    },
  },
];
