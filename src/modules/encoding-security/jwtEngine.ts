import type { ClipboardMatch } from '../../core/types';
import { decodeBase64ToUtf8 } from './base64UrlEngine';

export type JwtTimeStatus = 'valid' | 'expired' | 'not-yet-valid' | 'no-expiry';

export interface JwtTimeClaimInfo {
  claim: 'exp' | 'nbf' | 'iat';
  label: string;
  unixSeconds: number;
  iso: string;
  local: string;
  relative: string;
  isWarning: boolean;
}

export interface JwtDecoded {
  raw: string;
  headerRaw: string;
  payloadRaw: string;
  signatureRaw: string;
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  headerFormatted: string;
  payloadFormatted: string;
  algorithm: string;
  tokenType: string;
  status: JwtTimeStatus;
  statusText: string;
  timeClaims: JwtTimeClaimInfo[];
  hasSignature: boolean;
}

export type JwtDecodeResult =
  | { ok: true; data: JwtDecoded }
  | { ok: false; error: string };

const BASE64URL_SEGMENT_RE = /^[A-Za-z0-9_-]+$/;

function normalizeJwtInput(input: string): string {
  const trimmed = input.trim();
  if (/^bearer\s+/i.test(trimmed)) {
    return trimmed.replace(/^bearer\s+/i, '').trim();
  }
  return trimmed;
}

function formatDurationZh(absSeconds: number): string {
  const total = Math.floor(absSeconds);
  if (total < 60) {
    return `${total} 秒`;
  }
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;

  const parts: string[] = [];
  if (days > 0) parts.push(`${days} 天`);
  if (hours > 0) parts.push(`${hours} 小时`);
  if (minutes > 0 && parts.length < 2) parts.push(`${minutes} 分钟`);
  if (parts.length === 0) parts.push(`${seconds} 秒`);
  return parts.join(' ');
}

function formatLocalTimestamp(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function buildTimeClaim(
  claim: 'exp' | 'nbf' | 'iat',
  unixSeconds: number,
  nowMs: number,
): JwtTimeClaimInfo {
  const ms = unixSeconds * 1000;
  const diffSeconds = Math.round((ms - nowMs) / 1000);
  const absText = formatDurationZh(Math.abs(diffSeconds));

  let label: string;
  let relative: string;
  let isWarning = false;

  if (claim === 'exp') {
    label = '过期时间 (exp)';
    if (diffSeconds <= 0) {
      relative = `已过期 ${absText}`;
      isWarning = true;
    } else {
      relative = `${absText}后过期`;
    }
  } else if (claim === 'nbf') {
    label = '生效时间 (nbf)';
    if (diffSeconds > 0) {
      relative = `${absText}后生效`;
      isWarning = true;
    } else {
      relative = `已于 ${absText}前生效`;
    }
  } else {
    label = '签发时间 (iat)';
    relative = diffSeconds <= 0 ? `${absText}前签发` : `未来 ${absText}（时钟偏移）`;
    isWarning = diffSeconds > 60;
  }

  const date = new Date(ms);
  const isValidDate = !Number.isNaN(date.getTime());

  return {
    claim,
    label,
    unixSeconds,
    iso: isValidDate ? date.toISOString() : '超出日期范围',
    local: isValidDate ? formatLocalTimestamp(ms) : '超出日期范围',
    relative,
    isWarning: isWarning || !isValidDate,
  };
}

function parseJsonObjectSegment(
  segment: string,
  segmentName: string,
): { ok: true; value: Record<string, unknown> } | { ok: false; error: string } {
  if (!segment || !BASE64URL_SEGMENT_RE.test(segment)) {
    return {
      ok: false,
      error: `${segmentName} 不是合法的 Base64URL 编码段`,
    };
  }

  const decoded = decodeBase64ToUtf8(segment, { urlSafe: true });
  if (!decoded.ok) {
    return { ok: false, error: `${segmentName} 解码失败：${decoded.error}` };
  }

  try {
    const parsed: unknown = JSON.parse(decoded.output);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return {
        ok: false,
        error: `${segmentName} 解码后不是 JSON 对象`,
      };
    }
    return { ok: true, value: parsed as Record<string, unknown> };
  } catch {
    return {
      ok: false,
      error: `${segmentName} 解码后不是有效的 JSON 格式`,
    };
  }
}

export function decodeJwt(input: string, nowMs: number = Date.now()): JwtDecodeResult {
  const token = normalizeJwtInput(input);
  if (!token) {
    return { ok: false, error: '请输入 JWT 令牌' };
  }

  const parts = token.split('.');
  if (parts.length !== 3) {
    return {
      ok: false,
      error: `JWT 应包含 3 段（Header.Payload.Signature），当前检测到 ${parts.length} 段`,
    };
  }

  const [headerRaw, payloadRaw, signatureRaw] = parts;

  if (signatureRaw && !BASE64URL_SEGMENT_RE.test(signatureRaw)) {
    return { ok: false, error: 'Signature 段包含非法 Base64URL 字符' };
  }

  const headerParsed = parseJsonObjectSegment(headerRaw, 'Header');
  if (!headerParsed.ok) return headerParsed;

  const payloadParsed = parseJsonObjectSegment(payloadRaw, 'Payload');
  if (!payloadParsed.ok) return payloadParsed;

  const header = headerParsed.value;
  const payload = payloadParsed.value;

  const timeClaims: JwtTimeClaimInfo[] = [];
  const exp = typeof payload.exp === 'number' && Number.isFinite(payload.exp) ? payload.exp : null;
  const nbf = typeof payload.nbf === 'number' && Number.isFinite(payload.nbf) ? payload.nbf : null;
  const iat = typeof payload.iat === 'number' && Number.isFinite(payload.iat) ? payload.iat : null;

  if (iat !== null) timeClaims.push(buildTimeClaim('iat', iat, nowMs));
  if (nbf !== null) timeClaims.push(buildTimeClaim('nbf', nbf, nowMs));
  if (exp !== null) timeClaims.push(buildTimeClaim('exp', exp, nowMs));

  let status: JwtTimeStatus = 'no-expiry';
  let statusText = '未包含 exp/nbf 时效声明';

  if (exp !== null && nowMs >= exp * 1000) {
    status = 'expired';
    statusText = `令牌已过期（${formatDurationZh((nowMs - exp * 1000) / 1000)}前）`;
  } else if (nbf !== null && nowMs < nbf * 1000) {
    status = 'not-yet-valid';
    statusText = `令牌尚未生效（${formatDurationZh((nbf * 1000 - nowMs) / 1000)}后生效）`;
  } else if (exp !== null || nbf !== null) {
    status = 'valid';
    statusText =
      exp !== null
        ? `有效期内（剩余 ${formatDurationZh((exp * 1000 - nowMs) / 1000)}）`
        : '已生效（无过期时间）';
  }

  return {
    ok: true,
    data: {
      raw: token,
      headerRaw,
      payloadRaw,
      signatureRaw,
      header,
      payload,
      headerFormatted: JSON.stringify(header, null, 2),
      payloadFormatted: JSON.stringify(payload, null, 2),
      algorithm: typeof header.alg === 'string' ? header.alg : 'unknown',
      tokenType: typeof header.typ === 'string' ? header.typ : 'JWT',
      status,
      statusText,
      timeClaims,
      hasSignature: signatureRaw.length > 0,
    },
  };
}

export function detectJwtClipboard(text: string): ClipboardMatch | null {
  const normalized = normalizeJwtInput(text);
  if (!normalized || normalized.length < 20 || /\s/.test(normalized)) {
    return null;
  }

  const parts = normalized.split('.');
  if (parts.length !== 3) return null;
  if (!parts[0].startsWith('eyJ') && !parts[0].startsWith('ey')) return null;

  const decoded = decodeJwt(normalized);
  if (!decoded.ok) return null;

  const hasAlgOrTyp =
    typeof decoded.data.header.alg === 'string' ||
    typeof decoded.data.header.typ === 'string';

  return {
    score: hasAlgOrTyp ? 96 : 86,
    reason: `检测到 JWT 令牌 (${decoded.data.algorithm})，可解析载荷与过期状态`,
  };
}
