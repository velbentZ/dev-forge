import { bytesToBase64 } from './base64UrlEngine';

export type HashAlgorithm = 'SHA-1' | 'SHA-256' | 'SHA-384' | 'SHA-512';

export const HASH_ALGORITHMS: readonly HashAlgorithm[] = [
  'SHA-1',
  'SHA-256',
  'SHA-384',
  'SHA-512',
] as const;

export interface HashDigest {
  algorithm: HashAlgorithm;
  hex: string;
  hexUpper: string;
  base64: string;
  bitLength: number;
}

export type HmacResult =
  | {
      ok: true;
      hex: string;
      hexUpper: string;
      base64: string;
      bitLength: number;
    }
  | { ok: false; error: string };

export interface HashCompareResult {
  matches: boolean;
  format: 'hex' | 'base64' | 'unknown';
  normalizedExpected: string;
  normalizedActual: string;
}

const textEncoder = new TextEncoder();

export function bytesToHex(bytes: Uint8Array, uppercase = false): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return uppercase ? out.toUpperCase() : out;
}

function getSubtleCrypto(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('当前运行环境不支持 Web Crypto API (crypto.subtle)');
  }
  return subtle;
}

export async function computeHash(
  input: string,
  algorithm: HashAlgorithm,
): Promise<HashDigest> {
  const subtle = getSubtleCrypto();
  const data = textEncoder.encode(input);
  const buffer = await subtle.digest(algorithm, data);
  const bytes = new Uint8Array(buffer);
  const hex = bytesToHex(bytes, false);

  return {
    algorithm,
    hex,
    hexUpper: hex.toUpperCase(),
    base64: bytesToBase64(bytes),
    bitLength: bytes.length * 8,
  };
}

export async function computeAllHashes(input: string): Promise<HashDigest[]> {
  return Promise.all(HASH_ALGORITHMS.map((alg) => computeHash(input, alg)));
}

export async function computeHmacSha256(
  message: string,
  secret: string,
): Promise<HmacResult> {
  if (!secret) {
    return { ok: false, error: '请输入非空 HMAC 密钥 (Secret Key)' };
  }

  try {
    const subtle = getSubtleCrypto();
    const keyBytes = textEncoder.encode(secret);
    const msgBytes = textEncoder.encode(message);

    const cryptoKey = await subtle.importKey(
      'raw',
      keyBytes,
      { name: 'HMAC', hash: { name: 'SHA-256' } },
      false,
      ['sign'],
    );

    const signature = await subtle.sign('HMAC', cryptoKey, msgBytes);
    const bytes = new Uint8Array(signature);
    const hex = bytesToHex(bytes, false);

    return {
      ok: true,
      hex,
      hexUpper: hex.toUpperCase(),
      base64: bytesToBase64(bytes),
      bitLength: bytes.length * 8,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'HMAC-SHA256 计算失败',
    };
  }
}

export function compareHashes(
  expectedInput: string,
  actualHex: string,
  actualBase64?: string,
): HashCompareResult {
  const expectedClean = expectedInput.trim();
  const actualHexNorm = actualHex.trim().toLowerCase();
  const actualB64Norm = actualBase64?.trim() ?? '';

  if (!expectedClean) {
    return {
      matches: false,
      format: 'unknown',
      normalizedExpected: '',
      normalizedActual: actualHexNorm,
    };
  }

  // Check hex match (ignore whitespace, colons, optional 0x prefix, case-insensitive)
  const expectedHexCandidate = expectedClean
    .replace(/^0x/i, '')
    .replace(/[\s:-]/g, '')
    .toLowerCase();

  if (/^[0-9a-f]+$/.test(expectedHexCandidate)) {
    return {
      matches: expectedHexCandidate === actualHexNorm,
      format: 'hex',
      normalizedExpected: expectedHexCandidate,
      normalizedActual: actualHexNorm,
    };
  }

  // Check base64 match (exact, trimming whitespace)
  if (actualB64Norm) {
    const expectedB64 = expectedClean.replace(/\s+/g, '');
    return {
      matches: expectedB64 === actualB64Norm,
      format: 'base64',
      normalizedExpected: expectedB64,
      normalizedActual: actualB64Norm,
    };
  }

  return {
    matches: false,
    format: 'unknown',
    normalizedExpected: expectedClean,
    normalizedActual: actualHexNorm,
  };
}

const HEX_DIGEST_ALGO_BY_LENGTH: Record<number, HashAlgorithm> = {
  40: 'SHA-1',
  64: 'SHA-256',
  96: 'SHA-384',
  128: 'SHA-512',
};

export function inferHashAlgorithmByHex(text: string): HashAlgorithm | null {
  const trimmed = text.trim();
  if (!trimmed || /[\s#]/.test(trimmed)) return null;
  if (!/^[0-9a-fA-F]+$/.test(trimmed)) return null;
  return HEX_DIGEST_ALGO_BY_LENGTH[trimmed.length] ?? null;
}

export function detectHashClipboard(
  text: string,
): { score: number; reason: string } | null {
  const alg = inferHashAlgorithmByHex(text);
  if (!alg) return null;
  return {
    score: 84,
    reason: `检测到 ${alg} 十六进制摘要，可打开摘要对比校验`,
  };
}
