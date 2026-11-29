import { describe, expect, it } from 'vitest';
import {
  decodeBase64ToUtf8,
  decodeUrlText,
  detectBase64OrUrlClipboard,
  encodeUrlText,
  encodeUtf8ToBase64,
  parseUrlAndQuery,
} from './base64UrlEngine';
import {
  compareHashes,
  computeAllHashes,
  computeHash,
  computeHmacSha256,
} from './hashEngine';
import {
  generateIdBatch,
  generateUlidBatch,
  generateUuidV4,
  generateUuidV7Batch,
  inspectId,
} from './idEngine';
import { decodeJwt, detectJwtClipboard } from './jwtEngine';

function makeJwt(
  header: Record<string, unknown>,
  payload: Record<string, unknown>,
  sig = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk',
): string {
  const h = encodeUtf8ToBase64(JSON.stringify(header), {
    urlSafe: true,
    stripPadding: true,
  });
  const p = encodeUtf8ToBase64(JSON.stringify(payload), {
    urlSafe: true,
    stripPadding: true,
  });
  if (!h.ok || !p.ok) throw new Error('Failed to build test JWT');
  return `${h.output}.${p.output}.${sig}`;
}

describe('jwtEngine', () => {
  const fixedNowMs = 1_700_000_000_000; // 2023-11-14T22:13:20.000Z
  const fixedNowSec = fixedNowMs / 1000;

  it('decodes valid JWT with UTF-8 payload, Bearer prefix, and active expiry', () => {
    const token = makeJwt(
      { alg: 'HS256', typ: 'JWT' },
      {
        sub: 'u1',
        name: '张三 🚀',
        iat: fixedNowSec - 300,
        nbf: fixedNowSec - 60,
        exp: fixedNowSec + 3600,
      },
    );

    const res = decodeJwt(`Bearer ${token}`, fixedNowMs);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.data.algorithm).toBe('HS256');
    expect(res.data.tokenType).toBe('JWT');
    expect(res.data.payload.name).toBe('张三 🚀');
    expect(res.data.status).toBe('valid');
    expect(res.data.timeClaims).toHaveLength(3);
    expect(res.data.hasSignature).toBe(true);
  });

  it('detects expired and not-yet-valid tokens accurately', () => {
    const expired = makeJwt({ alg: 'RS256' }, { exp: fixedNowSec - 120 });
    const expiredRes = decodeJwt(expired, fixedNowMs);
    expect(expiredRes.ok).toBe(true);
    if (expiredRes.ok) {
      expect(expiredRes.data.status).toBe('expired');
      expect(expiredRes.data.statusText).toContain('已过期');
    }

    const future = makeJwt(
      { alg: 'ES256' },
      { nbf: fixedNowSec + 600, exp: fixedNowSec + 3600 },
    );
    const futureRes = decodeJwt(future, fixedNowMs);
    expect(futureRes.ok).toBe(true);
    if (futureRes.ok) {
      expect(futureRes.data.status).toBe('not-yet-valid');
      expect(futureRes.data.statusText).toContain('尚未生效');
    }
  });

  it('handles unsecured JWT without signature and rejects malformed inputs', () => {
    const unsecured = makeJwt({ alg: 'none', typ: 'JWT' }, { role: 'guest' }, '');
    const okRes = decodeJwt(unsecured, fixedNowMs);
    expect(okRes.ok).toBe(true);
    if (okRes.ok) {
      expect(okRes.data.hasSignature).toBe(false);
      expect(okRes.data.status).toBe('no-expiry');
    }

    expect(decodeJwt('not-a-jwt').ok).toBe(false);
    expect(decodeJwt('abc.def').ok).toBe(false);
    expect(decodeJwt('!!!.@@@.###').ok).toBe(false);
  });

  it('auto-detects JWT tokens from clipboard', () => {
    const token = makeJwt({ alg: 'HS256', typ: 'JWT' }, { sub: '123' });
    const match = detectJwtClipboard(`Bearer ${token}`);
    expect(match).not.toBeNull();
    expect(match?.score).toBeGreaterThanOrEqual(90);

    expect(detectJwtClipboard('hello world')).toBeNull();
    expect(detectJwtClipboard('{"a": 1}')).toBeNull();
  });
});

describe('base64UrlEngine', () => {
  it('round-trips UTF-8 text including CJK and emoji in standard and URL-safe Base64', () => {
    const original = 'DevForge 开发者工具箱 🚀 +/?=&';
    const std = encodeUtf8ToBase64(original);
    expect(std.ok).toBe(true);
    if (!std.ok) return;
    expect(std.output).toBe(Buffer.from(original, 'utf8').toString('base64'));

    const stdDecoded = decodeBase64ToUtf8(std.output);
    expect(stdDecoded.ok).toBe(true);
    if (stdDecoded.ok) expect(stdDecoded.output).toBe(original);

    const urlSafe = encodeUtf8ToBase64(original, { urlSafe: true, stripPadding: true });
    expect(urlSafe.ok).toBe(true);
    if (!urlSafe.ok) return;
    expect(urlSafe.output).not.toMatch(/[+/=]/);

    const urlDecoded = decodeBase64ToUtf8(urlSafe.output, { urlSafe: true });
    expect(urlDecoded.ok).toBe(true);
    if (urlDecoded.ok) expect(urlDecoded.output).toBe(original);
  });

  it('reports invalid Base64 inputs cleanly', () => {
    expect(decodeBase64ToUtf8('abcde').ok).toBe(false); // length % 4 === 1
    expect(decodeBase64ToUtf8('@@@!').ok).toBe(false);
    expect(decodeBase64ToUtf8('//8=').ok).toBe(false); // invalid UTF-8 bytes
  });

  it('encodes/decodes URLs and parses full URLs & bare query strings', () => {
    const enc = encodeUrlText('a b&c=中文', 'component');
    expect(enc.ok).toBe(true);
    if (enc.ok) {
      expect(enc.output).toBe('a%20b%26c%3D%E4%B8%AD%E6%96%87');
      const dec = decodeUrlText(enc.output, 'component');
      expect(dec.ok && dec.output).toBe('a b&c=中文');
    }

    const plusDec = decodeUrlText('hello+world', 'component', true);
    expect(plusDec.ok && plusDec.output).toBe('hello world');

    expect(decodeUrlText('%E0%A4%A', 'component').ok).toBe(false);

    const parsed = parseUrlAndQuery(
      'https://example.com/search?q=%E6%B5%8B%E8%AF%95&tag=a&tag=b#top',
    );
    expect(parsed).not.toBeNull();
    expect(parsed?.isFullUrl).toBe(true);
    expect(parsed?.host).toBe('example.com');
    expect(parsed?.hash).toBe('#top');
    expect(parsed?.params.map((p) => [p.key, p.value])).toEqual([
      ['q', '测试'],
      ['tag', 'a'],
      ['tag', 'b'],
    ]);

    const bare = parseUrlAndQuery('foo=1&bar=hello+world');
    expect(bare?.isFullUrl).toBe(false);
    expect(bare?.params).toHaveLength(2);
    expect(bare?.params[1].value).toBe('hello world');
  });

  it('auto-detects percent-encoded URLs and Base64 strings', () => {
    expect(
      detectBase64OrUrlClipboard('https://a.com/x?q=%E4%B8%AD%E6%96%87')?.score,
    ).toBeGreaterThanOrEqual(75);
    const b64 = encodeUtf8ToBase64('DevForge offline developer toolkit!');
    expect(b64.ok && detectBase64OrUrlClipboard(b64.output)?.score).toBeGreaterThanOrEqual(70);
  });
});

describe('hashEngine', () => {
  it('computes accurate NIST SHA-1 / SHA-256 / SHA-384 / SHA-512 digests', async () => {
    const sha256Abc = await computeHash('abc', 'SHA-256');
    expect(sha256Abc.hex).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
    expect(sha256Abc.base64).toBe('ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0=');

    const allEmpty = await computeAllHashes('');
    expect(allEmpty).toHaveLength(4);
    expect(allEmpty[0].hex).toBe('da39a3ee5e6b4b0d3255bfef95601890afd80709');
    expect(allEmpty[1].hex).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    );
    expect(allEmpty[2].bitLength).toBe(384);
    expect(allEmpty[3].bitLength).toBe(512);
  });

  it('computes RFC-compliant HMAC-SHA256 and validates empty secret', async () => {
    const hmac = await computeHmacSha256(
      'The quick brown fox jumps over the lazy dog',
      'key',
    );
    expect(hmac.ok).toBe(true);
    if (hmac.ok) {
      expect(hmac.hex).toBe(
        'f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8',
      );
    }

    const emptySecret = await computeHmacSha256('hello', '');
    expect(emptySecret.ok).toBe(false);
  });

  it('compares hex (case/0x/whitespace insensitive) and base64 digests', async () => {
    const d = await computeHash('abc', 'SHA-256');
    expect(compareHashes(`0x${d.hexUpper}`, d.hex, d.base64).matches).toBe(true);
    expect(compareHashes(d.base64, d.hex, d.base64).matches).toBe(true);
    expect(compareHashes('deadbeef', d.hex, d.base64).matches).toBe(false);
  });
});

describe('idEngine', () => {
  it('generates RFC 4122 UUID v4 with formatting options', () => {
    const standard = generateUuidV4();
    expect(standard).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );

    const compactUpper = generateUuidV4({ uppercase: true, hyphens: false });
    expect(compactUpper).toMatch(/^[0-9A-F]{12}4[0-9A-F]{3}[89AB][0-9A-F]{15}$/);
    expect(inspectId(standard).type).toBe('UUID v4');
  });

  it('generates strictly monotonic RFC 9562 UUID v7 even within the same millisecond', () => {
    const fixedTime = 1_735_689_600_123;
    const batch = generateUuidV7Batch(50, { nowMs: () => fixedTime });
    expect(batch).toHaveLength(50);

    for (let i = 0; i < batch.length; i += 1) {
      expect(batch[i]).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
      );
      if (i > 0) {
        expect(batch[i] > batch[i - 1]).toBe(true);
      }
    }

    const info = inspectId(batch[0]);
    expect(info.type).toBe('UUID v7');
    expect(info.timestampMs).toBe(fixedTime);
  });

  it('generates strictly monotonic 26-char ULIDs and clamps batch counts', () => {
    const fixedTime = 1_735_689_600_456;
    const batch = generateUlidBatch(40, { nowMs: () => fixedTime });
    expect(batch).toHaveLength(40);

    for (let i = 0; i < batch.length; i += 1) {
      expect(batch[i]).toMatch(/^[0-7][0-9A-HJKMNP-TV-Z]{25}$/);
      if (i > 0) {
        expect(batch[i] > batch[i - 1]).toBe(true);
      }
    }

    const info = inspectId(batch[0]);
    expect(info.type).toBe('ULID');
    expect(info.timestampMs).toBe(fixedTime);

    expect(generateIdBatch({ type: 'uuid-v4', count: 500 })).toHaveLength(100);
    expect(generateIdBatch({ type: 'ulid', count: 0 })).toHaveLength(1);
  });
});
