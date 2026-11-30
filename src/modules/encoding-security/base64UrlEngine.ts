import type { ClipboardMatch } from '../../core/types';

const STD_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const URL_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

const DECODE_MAP = new Int16Array(128).fill(-1);
for (let i = 0; i < 64; i += 1) {
  DECODE_MAP[STD_ALPHABET.charCodeAt(i)] = i;
  DECODE_MAP[URL_ALPHABET.charCodeAt(i)] = i;
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder('utf-8', { fatal: true });

export interface Base64EncodeOptions {
  urlSafe?: boolean;
  stripPadding?: boolean;
}

export interface Base64DecodeOptions {
  urlSafe?: boolean;
}

export type StringTransformResult =
  | { ok: true; output: string; byteLength: number }
  | { ok: false; error: string };

export function bytesToBase64(
  bytes: Uint8Array,
  options: Base64EncodeOptions = {},
): string {
  const { urlSafe = false, stripPadding = urlSafe } = options;
  const alphabet = urlSafe ? URL_ALPHABET : STD_ALPHABET;
  let out = '';

  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const has1 = i + 1 < bytes.length;
    const has2 = i + 2 < bytes.length;
    const b1 = has1 ? bytes[i + 1] : 0;
    const b2 = has2 ? bytes[i + 2] : 0;

    const triple = (b0 << 16) | (b1 << 8) | b2;
    out += alphabet[(triple >>> 18) & 0x3f];
    out += alphabet[(triple >>> 12) & 0x3f];
    if (has1) {
      out += alphabet[(triple >>> 6) & 0x3f];
    } else if (!stripPadding) {
      out += '=';
    }
    if (has2) {
      out += alphabet[triple & 0x3f];
    } else if (!stripPadding) {
      out += '=';
    }
  }

  return out;
}

export function base64ToBytes(
  input: string,
  options: Base64DecodeOptions = {},
): { ok: true; bytes: Uint8Array } | { ok: false; error: string } {
  const cleaned = input.replace(/\s+/g, '');
  if (!cleaned) {
    return { ok: true, bytes: new Uint8Array(0) };
  }

  // Validate character set strictly when urlSafe isn't requested vs requested
  if (!options.urlSafe) {
    if (/[^A-Za-z0-9+/=_-]/.test(cleaned)) {
      return { ok: false, error: '包含非法 Base64 字符' };
    }
  } else if (/[^A-Za-z0-9_=-]/.test(cleaned)) {
    return { ok: false, error: '包含非法 Base64URL 字符' };
  }

  const unpadded = cleaned.replace(/=+$/, '');
  const paddingCount = cleaned.length - unpadded.length;
  if (paddingCount > 2 || unpadded.includes('=')) {
    return { ok: false, error: 'Base64 填充符 (=) 位置或数量无效' };
  }

  const remainder = unpadded.length % 4;
  if (remainder === 1) {
    return { ok: false, error: 'Base64 长度无效（余数不能为 1）' };
  }

  const outputLength = Math.floor((unpadded.length * 3) / 4);
  const bytes = new Uint8Array(outputLength);

  let byteIndex = 0;
  for (let i = 0; i < unpadded.length; i += 4) {
    const c0 = unpadded.charCodeAt(i);
    const c1 = unpadded.charCodeAt(i + 1);
    const has2 = i + 2 < unpadded.length;
    const has3 = i + 3 < unpadded.length;
    const c2 = has2 ? unpadded.charCodeAt(i + 2) : 65;
    const c3 = has3 ? unpadded.charCodeAt(i + 3) : 65;

    const v0 = c0 < 128 ? DECODE_MAP[c0] : -1;
    const v1 = c1 < 128 ? DECODE_MAP[c1] : -1;
    const v2 = has2 ? (c2 < 128 ? DECODE_MAP[c2] : -1) : 0;
    const v3 = has3 ? (c3 < 128 ? DECODE_MAP[c3] : -1) : 0;

    if (v0 < 0 || v1 < 0 || v2 < 0 || v3 < 0) {
      return { ok: false, error: '包含无法识别的 Base64 字符' };
    }

    const triple = (v0 << 18) | (v1 << 12) | (v2 << 6) | v3;
    bytes[byteIndex++] = (triple >>> 16) & 0xff;
    if (has2 && byteIndex < outputLength) {
      bytes[byteIndex++] = (triple >>> 8) & 0xff;
    }
    if (has3 && byteIndex < outputLength) {
      bytes[byteIndex++] = triple & 0xff;
    }
  }

  return { ok: true, bytes };
}

export function encodeUtf8ToBase64(
  input: string,
  options: Base64EncodeOptions = {},
): StringTransformResult {
  const bytes = textEncoder.encode(input);
  const output = bytesToBase64(bytes, options);
  return { ok: true, output, byteLength: bytes.length };
}

export function decodeBase64ToUtf8(
  input: string,
  options: Base64DecodeOptions = {},
): StringTransformResult {
  const decoded = base64ToBytes(input, options);
  if (!decoded.ok) return decoded;

  try {
    const output = textDecoder.decode(decoded.bytes);
    return { ok: true, output, byteLength: decoded.bytes.length };
  } catch {
    return { ok: false, error: '解码后的字节序列不是合法的 UTF-8 文本' };
  }
}

export type UrlEncodeMode = 'component' | 'uri';

export function encodeUrlText(
  input: string,
  mode: UrlEncodeMode = 'component',
): StringTransformResult {
  try {
    const output = mode === 'component' ? encodeURIComponent(input) : encodeURI(input);
    return { ok: true, output, byteLength: textEncoder.encode(input).length };
  } catch {
    return { ok: false, error: 'URL 编码失败：输入包含无效代理字符' };
  }
}

export function decodeUrlText(
  input: string,
  mode: UrlEncodeMode = 'component',
  plusAsSpace = true,
): StringTransformResult {
  try {
    const prepared =
      mode === 'component' && plusAsSpace ? input.replace(/\+/g, ' ') : input;
    const output =
      mode === 'component' ? decodeURIComponent(prepared) : decodeURI(prepared);
    return { ok: true, output, byteLength: textEncoder.encode(output).length };
  } catch {
    return { ok: false, error: 'URL 解码失败：存在不完整或非法的百分号转义序列 (%XX)' };
  }
}

export interface ParsedQueryParam {
  key: string;
  value: string;
  rawKey: string;
  rawValue: string;
}

export interface ParsedUrlResult {
  isFullUrl: boolean;
  protocol: string;
  host: string;
  pathname: string;
  search: string;
  hash: string;
  params: ParsedQueryParam[];
}

function safeDecodeQueryPart(raw: string): string {
  try {
    return decodeURIComponent(raw.replace(/\+/g, ' '));
  } catch {
    return raw;
  }
}

function parseRawQueryString(query: string): ParsedQueryParam[] {
  const stripped = query.startsWith('?') ? query.slice(1) : query;
  if (!stripped) return [];

  return stripped
    .split('&')
    .filter((pair) => pair.length > 0)
    .map((pair) => {
      const eqIdx = pair.indexOf('=');
      const rawKey = eqIdx === -1 ? pair : pair.slice(0, eqIdx);
      const rawValue = eqIdx === -1 ? '' : pair.slice(eqIdx + 1);
      return {
        rawKey,
        rawValue,
        key: safeDecodeQueryPart(rawKey),
        value: safeDecodeQueryPart(rawValue),
      };
    });
}

export function parseUrlAndQuery(input: string): ParsedUrlResult | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed)) {
    try {
      const url = new URL(trimmed);
      return {
        isFullUrl: true,
        protocol: url.protocol,
        host: url.host,
        pathname: url.pathname,
        search: url.search,
        hash: url.hash,
        params: parseRawQueryString(url.search),
      };
    } catch {
      return null;
    }
  }

  // Support bare query string like "?foo=1&bar=2" or "foo=1&bar=2"
  const hashIdx = trimmed.indexOf('#');
  const withoutHash = hashIdx === -1 ? trimmed : trimmed.slice(0, hashIdx);
  const hash = hashIdx === -1 ? '' : trimmed.slice(hashIdx);
  const qIdx = withoutHash.indexOf('?');

  if (qIdx !== -1) {
    const pathname = withoutHash.slice(0, qIdx);
    const search = withoutHash.slice(qIdx);
    return {
      isFullUrl: false,
      protocol: '',
      host: '',
      pathname,
      search,
      hash,
      params: parseRawQueryString(search),
    };
  }

  if (withoutHash.includes('=') && !/\s/.test(withoutHash)) {
    return {
      isFullUrl: false,
      protocol: '',
      host: '',
      pathname: '',
      search: `?${withoutHash}`,
      hash,
      params: parseRawQueryString(withoutHash),
    };
  }

  return null;
}

const HEX_DIGEST_LENGTHS = new Set([32, 40, 64, 96, 128]);

function isMostlyPrintable(output: string): boolean {
  if (!output.length) return false;
  let printable = 0;
  for (let i = 0; i < output.length; i += 1) {
    const code = output.charCodeAt(i);
    if (code === 9 || code === 10 || code === 13 || code >= 32) {
      printable += 1;
    }
  }
  return printable / output.length >= 0.9;
}

export function detectBase64OrUrlClipboard(text: string): ClipboardMatch | null {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length < 4 || /[\r\n]/.test(trimmed)) return null;

  // Exclude JSON objects/arrays from URL/percent-encoding false positives
  if (/^[\[{]/.test(trimmed)) return null;

  // Validate full HTTP(S) URLs using native URL parser (ignore fragment when checking query)
  if (/^https?:\/\/\S+$/i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      const hasPercent = /%[0-9A-Fa-f]{2}/.test(trimmed);
      const hasQuery = parsed.search.length > 1 && parsed.search.includes('=');
      if (hasPercent || hasQuery) {
        return {
          score: hasPercent ? 82 : 74,
          reason: hasPercent
            ? '检测到包含百分号转义的 URL，可解码并拆解 Query 参数'
            : '检测到含 Query 参数的 URL，可拆解参数列表',
        };
      }
    } catch {
      return null;
    }
  }

  // Standalone percent-encoded text (must not contain whitespace or JSON quotes/braces)
  if (/%[0-9A-Fa-f]{2}/.test(trimmed) && !/[\s"{}]/.test(trimmed)) {
    return {
      score: 76,
      reason: '检测到 URL 百分号编码文本，可进行解码',
    };
  }

  // Pure Base64 (padded >= 8 chars or unpadded >= 16 chars; exclude dots, UUIDs, and hex digests)
  if (
    !trimmed.includes('.') &&
    !(HEX_DIGEST_LENGTHS.has(trimmed.length) && /^[0-9a-fA-F]+$/.test(trimmed))
  ) {
    const isPaddedStandard =
      trimmed.length >= 8 &&
      trimmed.length % 4 === 0 &&
      /^[A-Za-z0-9+/]+={1,2}$/.test(trimmed);
    const isLongBase64 =
      trimmed.length >= 16 &&
      /^[A-Za-z0-9+/_-]+={0,2}$/.test(trimmed) &&
      trimmed.length % 4 !== 1 &&
      (/[+/_=-]/.test(trimmed) || trimmed.length >= 24);

    if (isPaddedStandard || isLongBase64) {
      const urlSafe = /[-_]/.test(trimmed) && !/[+/]/.test(trimmed);
      const decoded = decodeBase64ToUtf8(trimmed, { urlSafe });
      if (decoded.ok && isMostlyPrintable(decoded.output)) {
        return {
          score: isPaddedStandard ? 78 : 72,
          reason: '检测到 Base64 编码内容，可解码为 UTF-8 文本',
        };
      }
    }
  }

  return null;
}
