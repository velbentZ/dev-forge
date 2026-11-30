import {
  compareHashes,
  computeAllHashes,
  computeHash,
  computeHmacSha256,
  HASH_ALGORITHMS,
  type HashAlgorithm,
} from '../../modules/encoding-security/hashEngine';
import {
  generateIdBatch,
  inspectId,
  type IdFormatType,
} from '../../modules/encoding-security/idEngine';
import { errResult, okResult, type CliToolDefinition } from '../types';

function normalizeHashAlgo(raw: unknown): HashAlgorithm | 'all' | null {
  if (raw === undefined || raw === null || raw === '') return 'SHA-256';
  const norm = String(raw).trim().toLowerCase();
  if (norm === 'all') return 'all';
  if (norm === 'sha1' || norm === 'sha-1') return 'SHA-1';
  if (norm === 'sha256' || norm === 'sha-256') return 'SHA-256';
  if (norm === 'sha384' || norm === 'sha-384') return 'SHA-384';
  if (norm === 'sha512' || norm === 'sha-512') return 'SHA-512';
  return null;
}

export const securityCliTools: readonly CliToolDefinition[] = [
  {
    id: 'hash_compute',
    command: ['hash'],
    category: 'encoding',
    description:
      'Compute cryptographic hash digests (SHA-1, SHA-256, SHA-384, SHA-512, or all) with optional expected-digest comparison.',
    acceptsInput: true,
    positionalArgs: ['input'],
    fileArgMap: { file: 'input' },
    inputSchema: {
      type: 'object',
      properties: {
        input: { type: 'string', description: 'UTF-8 text to hash' },
        algorithm: {
          type: 'string',
          description: 'Hash algorithm: SHA-1, SHA-256, SHA-384, SHA-512, or all',
          enum: [...HASH_ALGORITHMS, 'all'],
          default: 'SHA-256',
        },
        encoding: {
          type: 'string',
          description: 'Primary text output encoding: hex, hexUpper, or base64',
          enum: ['hex', 'hexUpper', 'base64'],
          default: 'hex',
        },
        compare: {
          type: 'string',
          description: 'Optional expected digest (hex or base64) to verify against',
        },
      },
      required: ['input'],
      additionalProperties: false,
    },
    examples: [
      'devforge hash "hello" --algorithm SHA-256 --json',
      'printf "hello" | devforge hash --algorithm all',
    ],
    execute: async (args) => {
      const input = String(args.input ?? '');
      const algo = normalizeHashAlgo(args.algorithm);
      if (!algo) {
        return errResult('INVALID_ALGORITHM', `不支持的哈希算法: ${String(args.algorithm)}`);
      }
      const encoding =
        args.encoding === 'base64' || args.encoding === 'hexUpper'
          ? args.encoding
          : 'hex';

      if (algo === 'all') {
        const digests = await computeAllHashes(input);
        const text = digests.map((d) => `${d.algorithm}: ${d[encoding]}`).join('\n');
        return okResult({ digests }, text);
      }

      const digest = await computeHash(input, algo);
      const comparison =
        typeof args.compare === 'string' && args.compare.trim()
          ? compareHashes(args.compare, digest.hex, digest.base64)
          : undefined;
      const data = comparison ? { ...digest, comparison } : digest;
      const text = comparison
        ? `${digest[encoding]}\nmatch: ${comparison.matches}`
        : digest[encoding];
      return okResult(data, text);
    },
  },
  {
    id: 'hmac_sha256',
    command: ['hmac'],
    category: 'encoding',
    description: 'Compute an HMAC-SHA256 signature using Web Crypto API.',
    acceptsInput: true,
    positionalArgs: ['input'],
    fileArgMap: { file: 'input' },
    inputSchema: {
      type: 'object',
      properties: {
        input: { type: 'string', description: 'Message payload to sign' },
        key: { type: 'string', description: 'Non-empty HMAC secret key' },
        encoding: {
          type: 'string',
          description: 'Primary text output encoding: hex, hexUpper, or base64',
          enum: ['hex', 'hexUpper', 'base64'],
          default: 'hex',
        },
      },
      required: ['input', 'key'],
      additionalProperties: false,
    },
    examples: ['devforge hmac "payload" --key "my-secret" --json'],
    execute: async (args) => {
      const res = await computeHmacSha256(String(args.input ?? ''), String(args.key ?? ''));
      if (!res.ok) return errResult('HMAC_ERROR', res.error);
      const encoding =
        args.encoding === 'base64' || args.encoding === 'hexUpper'
          ? args.encoding
          : 'hex';
      return okResult(
        {
          algorithm: 'HMAC-SHA256',
          hex: res.hex,
          hexUpper: res.hexUpper,
          base64: res.base64,
          bitLength: res.bitLength,
        },
        res[encoding],
      );
    },
  },
  {
    id: 'id_generate',
    command: ['id', 'generate'],
    category: 'encoding',
    description: 'Generate 1–100 UUID v4, monotonic UUID v7, or 26-char ULID identifiers.',
    inputSchema: {
      type: 'object',
      properties: {
        type: {
          type: 'string',
          description: 'Identifier format',
          enum: ['uuid-v4', 'uuid-v7', 'ulid'],
          default: 'uuid-v7',
        },
        count: {
          type: 'integer',
          description: 'Number of IDs to generate (1–100)',
          minimum: 1,
          maximum: 100,
          default: 1,
        },
        uppercase: { type: 'boolean', description: 'Output uppercase letters' },
        hyphens: { type: 'boolean', description: 'Include hyphens in UUIDs', default: true },
      },
      additionalProperties: false,
    },
    examples: [
      'devforge id generate --type uuid-v7 --count 5 --json',
      'devforge id generate --type ulid',
    ],
    execute: (args) => {
      const type: IdFormatType =
        args.type === 'uuid-v4' || args.type === 'ulid' ? args.type : 'uuid-v7';
      const count = typeof args.count === 'number' ? args.count : 1;
      if (!Number.isInteger(count) || count < 1 || count > 100) {
        return errResult('INVALID_COUNT', 'count 必须是 1 到 100 之间的整数');
      }
      const ids = generateIdBatch({
        type,
        count,
        uppercase: typeof args.uppercase === 'boolean' ? args.uppercase : undefined,
        hyphens: typeof args.hyphens === 'boolean' ? args.hyphens : true,
      });
      return okResult({ type, count: ids.length, ids }, ids.join('\n'));
    },
  },
  {
    id: 'id_inspect',
    command: ['id', 'inspect'],
    category: 'encoding',
    description: 'Inspect a UUID or ULID and extract embedded timestamps for UUID v7 and ULID.',
    acceptsInput: true,
    positionalArgs: ['input'],
    inputSchema: {
      type: 'object',
      properties: {
        input: { type: 'string', description: 'UUID or ULID string to inspect' },
      },
      required: ['input'],
      additionalProperties: false,
    },
    examples: ['devforge id inspect 0195f1b2-3c4d-7000-8000-000000000001 --json'],
    execute: (args) => {
      const inspection = inspectId(String(args.input ?? ''));
      const lines = [
        `Type: ${inspection.type}`,
        ...(inspection.timestampIso
          ? [`Timestamp: ${inspection.timestampIso} (${inspection.timestampMs})`]
          : []),
      ];
      return okResult(inspection, lines.join('\n'));
    },
  },
];
