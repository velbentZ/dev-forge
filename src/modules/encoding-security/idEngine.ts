export type IdFormatType = 'uuid-v4' | 'uuid-v7' | 'ulid';

export interface IdGenerateOptions {
  type: IdFormatType;
  count: number;
  uppercase?: boolean;
  hyphens?: boolean;
  /** Optional clock override for deterministic tests */
  nowMs?: () => number;
  /** Optional random bytes override for deterministic tests */
  randomBytes?: (length: number) => Uint8Array;
}

export interface IdInspection {
  type: 'UUID v4' | 'UUID v7' | 'UUID' | 'ULID' | '未知格式';
  timestampMs?: number;
  timestampIso?: string;
}

const CROCKFORD_BASE32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const CROCKFORD_DECODE = new Map<string, number>();
for (let i = 0; i < CROCKFORD_BASE32.length; i += 1) {
  CROCKFORD_DECODE.set(CROCKFORD_BASE32[i], i);
}

function defaultRandomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return bytes;
}

function formatUuidBytes(
  bytes: Uint8Array,
  uppercase: boolean,
  hyphens: boolean,
): string {
  let hex = '';
  for (let i = 0; i < 16; i += 1) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  const formatted = hyphens
    ? `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
    : hex;
  return uppercase ? formatted.toUpperCase() : formatted;
}

export function generateUuidV4(
  options: {
    uppercase?: boolean;
    hyphens?: boolean;
    randomBytes?: (length: number) => Uint8Array;
  } = {},
): string {
  const { uppercase = false, hyphens = true, randomBytes = defaultRandomBytes } = options;
  const bytes = new Uint8Array(randomBytes(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant RFC 4122
  return formatUuidBytes(bytes, uppercase, hyphens);
}

export function generateUuidV7Batch(
  count: number,
  options: {
    uppercase?: boolean;
    hyphens?: boolean;
    nowMs?: () => number;
    randomBytes?: (length: number) => Uint8Array;
  } = {},
): string[] {
  const {
    uppercase = false,
    hyphens = true,
    nowMs = () => Date.now(),
    randomBytes = defaultRandomBytes,
  } = options;

  const safeCount = Math.min(100, Math.max(1, Math.floor(count)));
  const results: string[] = [];

  let lastMs = -1;
  let seq = 0;

  for (let idx = 0; idx < safeCount; idx += 1) {
    let ms = Math.floor(nowMs());
    const rand = randomBytes(10);

    if (ms <= lastMs) {
      ms = lastMs;
      seq += 1;
      if (seq > 0x0fff) {
        ms += 1;
        seq = 0;
      }
    } else {
      // Reserve top bit of 12-bit rand_a so same-ms bursts stay monotonic without overflowing quickly
      seq = ((rand[0] & 0x07) << 8) | rand[1];
    }

    lastMs = ms;

    const bytes = new Uint8Array(16);
    // 48-bit big-endian Unix ms timestamp
    bytes[0] = Math.floor(ms / 2 ** 40) & 0xff;
    bytes[1] = Math.floor(ms / 2 ** 32) & 0xff;
    bytes[2] = Math.floor(ms / 2 ** 24) & 0xff;
    bytes[3] = Math.floor(ms / 2 ** 16) & 0xff;
    bytes[4] = Math.floor(ms / 2 ** 8) & 0xff;
    bytes[5] = ms & 0xff;

    // 4-bit version (7) + 12-bit monotonic seq (rand_a)
    bytes[6] = 0x70 | ((seq >>> 8) & 0x0f);
    bytes[7] = seq & 0xff;

    // 2-bit variant (10) + 62-bit random (rand_b)
    bytes[8] = (rand[2] & 0x3f) | 0x80;
    for (let j = 0; j < 7; j += 1) {
      bytes[9 + j] = rand[3 + j];
    }

    results.push(formatUuidBytes(bytes, uppercase, hyphens));
  }

  return results;
}

function encodeUlidTime(ms: number): string {
  let remaining = Math.floor(ms);
  const chars = new Array<string>(10);
  for (let i = 9; i >= 0; i -= 1) {
    chars[i] = CROCKFORD_BASE32[remaining % 32];
    remaining = Math.floor(remaining / 32);
  }
  return chars.join('');
}

function encodeUlidRandom80(bytes: Uint8Array): string {
  // 10 bytes = 80 bits = 16 * 5-bit Base32 characters
  const chars = new Array<string>(16);
  let bitBuffer = 0;
  let bitsInBuffer = 0;
  let charIdx = 0;

  for (let i = 0; i < 10; i += 1) {
    bitBuffer = (bitBuffer << 8) | bytes[i];
    bitsInBuffer += 8;
    while (bitsInBuffer >= 5) {
      bitsInBuffer -= 5;
      chars[charIdx++] = CROCKFORD_BASE32[(bitBuffer >>> bitsInBuffer) & 0x1f];
    }
  }
  return chars.join('');
}

function incrementBytes80(bytes: Uint8Array): boolean {
  for (let i = 9; i >= 0; i -= 1) {
    if (bytes[i] < 0xff) {
      bytes[i] += 1;
      return true;
    }
    bytes[i] = 0;
  }
  return false; // overflowed all 80 bits
}

export function generateUlidBatch(
  count: number,
  options: {
    uppercase?: boolean;
    nowMs?: () => number;
    randomBytes?: (length: number) => Uint8Array;
  } = {},
): string[] {
  const {
    uppercase = true,
    nowMs = () => Date.now(),
    randomBytes = defaultRandomBytes,
  } = options;

  const safeCount = Math.min(100, Math.max(1, Math.floor(count)));
  const results: string[] = [];

  let lastMs = -1;
  let lastRand = new Uint8Array(10);

  for (let idx = 0; idx < safeCount; idx += 1) {
    let ms = Math.floor(nowMs());
    if (ms <= lastMs) {
      ms = lastMs;
      const ok = incrementBytes80(lastRand);
      if (!ok) {
        ms += 1;
        lastRand = new Uint8Array(randomBytes(10));
      }
    } else {
      lastRand = new Uint8Array(randomBytes(10));
    }

    lastMs = ms;
    const ulid = `${encodeUlidTime(ms)}${encodeUlidRandom80(lastRand)}`;
    results.push(uppercase ? ulid : ulid.toLowerCase());
  }

  return results;
}

export function generateIdBatch(options: IdGenerateOptions): string[] {
  const safeCount = Math.min(100, Math.max(1, Math.floor(options.count)));

  if (options.type === 'uuid-v7') {
    return generateUuidV7Batch(safeCount, {
      uppercase: options.uppercase ?? false,
      hyphens: options.hyphens ?? true,
      nowMs: options.nowMs,
      randomBytes: options.randomBytes,
    });
  }

  if (options.type === 'ulid') {
    return generateUlidBatch(safeCount, {
      uppercase: options.uppercase ?? true,
      nowMs: options.nowMs,
      randomBytes: options.randomBytes,
    });
  }

  const results: string[] = [];
  for (let i = 0; i < safeCount; i += 1) {
    results.push(
      generateUuidV4({
        uppercase: options.uppercase ?? false,
        hyphens: options.hyphens ?? true,
        randomBytes: options.randomBytes,
      }),
    );
  }
  return results;
}

export function inspectId(raw: string): IdInspection {
  const trimmed = raw.trim();
  const compactUuid = trimmed.replace(/-/g, '');

  if (
    /^[0-9a-fA-F]{32}$/.test(compactUuid) &&
    (trimmed.length === 32 ||
      /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(
        trimmed,
      ))
  ) {
    const version = compactUuid[12].toLowerCase();
    if (version === '7') {
      const ms = Number.parseInt(compactUuid.slice(0, 12), 16);
      return {
        type: 'UUID v7',
        timestampMs: ms,
        timestampIso: new Date(ms).toISOString(),
      };
    }
    if (version === '4') {
      return { type: 'UUID v4' };
    }
    return { type: 'UUID' };
  }

  if (/^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/.test(trimmed)) {
    const upper = trimmed.toUpperCase();
    let ms = 0;
    for (let i = 0; i < 10; i += 1) {
      const val = CROCKFORD_DECODE.get(upper[i]);
      if (val === undefined) return { type: '未知格式' };
      ms = ms * 32 + val;
    }
    return {
      type: 'ULID',
      timestampMs: ms,
      timestampIso: new Date(ms).toISOString(),
    };
  }

  return { type: '未知格式' };
}

const UUID_HYPHENATED_RE =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
const ULID_RE = /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/;

export function detectIdClipboard(
  text: string,
): { score: number; reason: string } | null {
  const trimmed = text.trim();
  if (!trimmed || /[\s]/.test(trimmed)) return null;

  if (UUID_HYPHENATED_RE.test(trimmed)) {
    const info = inspectId(trimmed);
    return {
      score: 89,
      reason: `检测到 ${info.type}，可查看结构与时间戳`,
    };
  }

  if (ULID_RE.test(trimmed)) {
    return {
      score: 85,
      reason: '检测到 26 位 ULID，可解析时间戳',
    };
  }

  return null;
}
