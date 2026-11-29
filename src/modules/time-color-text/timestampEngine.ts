import type { ClipboardMatch } from '../../core';

export type TimestampUnit = 'auto' | 'seconds' | 'milliseconds';

export interface TimezoneEntry {
  id: string;
  label: string;
  timeZone: string;
  formatted: string;
  offset: string;
}

export interface TimestampConversionResult {
  epochMs: number;
  epochSeconds: number;
  isoUtc: string;
  rfc2822: string;
  localDateTimeInput: string;
  utcDateTimeInput: string;
  relativeZh: string;
  detectedMode: 'seconds' | 'milliseconds' | 'date-string';
  timezones: TimezoneEntry[];
}

export type ParseTimestampOutcome =
  | { ok: true; data: TimestampConversionResult }
  | { ok: false; error: string };

export const TIMEZONE_LIST: readonly { id: string; label: string; timeZone: string }[] = [
  { id: 'utc', label: 'UTC（协调世界时）', timeZone: 'UTC' },
  { id: 'shanghai', label: 'Asia/Shanghai（北京/上海）', timeZone: 'Asia/Shanghai' },
  { id: 'tokyo', label: 'Asia/Tokyo（东京）', timeZone: 'Asia/Tokyo' },
  { id: 'london', label: 'Europe/London（伦敦）', timeZone: 'Europe/London' },
  { id: 'new_york', label: 'America/New_York（纽约）', timeZone: 'America/New_York' },
  { id: 'los_angeles', label: 'America/Los_Angeles（洛杉矶）', timeZone: 'America/Los_Angeles' },
] as const;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatDateTimeInput(date: Date, utc: boolean): string {
  const y = utc ? date.getUTCFullYear() : date.getFullYear();
  const m = (utc ? date.getUTCMonth() : date.getMonth()) + 1;
  const d = utc ? date.getUTCDate() : date.getDate();
  const hh = utc ? date.getUTCHours() : date.getHours();
  const mm = utc ? date.getUTCMinutes() : date.getMinutes();
  const ss = utc ? date.getUTCSeconds() : date.getSeconds();
  return `${String(y).padStart(4, '0')}-${pad2(m)}-${pad2(d)}T${pad2(hh)}:${pad2(mm)}:${pad2(ss)}`;
}

export function formatInTimeZone(
  date: Date,
  timeZone: string,
): { formatted: string; offset: string } {
  try {
    const formatter = new Intl.DateTimeFormat('zh-CN', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    const parts = formatter.formatToParts(date);
    const get = (type: Intl.DateTimeFormatPartTypes) =>
      parts.find((p) => p.type === type)?.value ?? '00';
    const hourRaw = get('hour');
    const hour = hourRaw === '24' ? '00' : hourRaw;
    const formatted = `${get('year')}-${get('month')}-${get('day')} ${hour}:${get('minute')}:${get('second')}`;

    const tzParts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'shortOffset',
    }).formatToParts(date);
    const offset = tzParts.find((p) => p.type === 'timeZoneName')?.value ?? timeZone;
    return { formatted, offset };
  } catch {
    return { formatted: date.toISOString(), offset: timeZone };
  }
}

export function formatRelativeZh(targetMs: number, nowMs: number = Date.now()): string {
  const diffSec = Math.round((targetMs - nowMs) / 1000);
  const abs = Math.abs(diffSec);
  if (abs < 5) return '刚刚';

  const suffix = diffSec < 0 ? '前' : '后';
  if (abs < 60) return `${abs} 秒${suffix}`;
  const mins = Math.floor(abs / 60);
  if (mins < 60) return `${mins} 分钟${suffix}`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} 小时${suffix}`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} 天${suffix}`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} 个月${suffix}`;
  const years = Math.floor(days / 365);
  return `${years} 年${suffix}`;
}

export function buildTimestampResult(
  epochMs: number,
  detectedMode: 'seconds' | 'milliseconds' | 'date-string',
  nowMs: number = Date.now(),
): ParseTimestampOutcome {
  if (!Number.isFinite(epochMs)) {
    return { ok: false, error: '无效的时间戳数值' };
  }
  const date = new Date(epochMs);
  if (Number.isNaN(date.getTime())) {
    return { ok: false, error: '时间戳超出有效日期范围' };
  }

  const timezones: TimezoneEntry[] = TIMEZONE_LIST.map((tz) => {
    const { formatted, offset } = formatInTimeZone(date, tz.timeZone);
    return {
      id: tz.id,
      label: tz.label,
      timeZone: tz.timeZone,
      formatted,
      offset,
    };
  });

  return {
    ok: true,
    data: {
      epochMs: Math.trunc(epochMs),
      epochSeconds: Math.floor(epochMs / 1000),
      isoUtc: date.toISOString(),
      rfc2822: date.toUTCString(),
      localDateTimeInput: formatDateTimeInput(date, false),
      utcDateTimeInput: formatDateTimeInput(date, true),
      relativeZh: formatRelativeZh(epochMs, nowMs),
      detectedMode,
      timezones,
    },
  };
}

export function parseTimestampInput(
  rawInput: string,
  unit: TimestampUnit = 'auto',
  nowMs: number = Date.now(),
): ParseTimestampOutcome {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, error: '请输入 Unix 时间戳或日期时间字符串' };
  }

  // Pure numeric input (integer or decimal, optional leading +/-)
  if (/^[+-]?\d+(\.\d+)?$/.test(trimmed)) {
    const num = Number(trimmed);
    if (!Number.isFinite(num)) {
      return { ok: false, error: '数值溢出，无法解析为时间' };
    }

    let resolvedUnit: 'seconds' | 'milliseconds';
    if (unit === 'seconds' || unit === 'milliseconds') {
      resolvedUnit = unit;
    } else {
      // Auto heuristic: >= 1e11 (roughly > year 5138 in seconds, or >= 1973 in ms) => ms
      const absDigits = Math.abs(num);
      resolvedUnit = absDigits >= 1e11 ? 'milliseconds' : 'seconds';
    }

    const epochMs = resolvedUnit === 'seconds' ? Math.round(num * 1000) : Math.round(num);
    return buildTimestampResult(epochMs, resolvedUnit, nowMs);
  }

  // Normalize "YYYY-MM-DD HH:mm:ss" without timezone to valid ISO-like local parsing
  const normalized = /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(trimmed)
    ? trimmed.replace(/\s+/, 'T')
    : trimmed;

  const parsedMs = Date.parse(normalized);
  if (Number.isNaN(parsedMs)) {
    return {
      ok: false,
      error: '无法识别该时间格式。支持 Unix 秒/毫秒、ISO 8601 或 RFC 2822 格式。',
    };
  }

  return buildTimestampResult(parsedMs, 'date-string', nowMs);
}

export function parseDateTimePicker(
  value: string,
  mode: 'local' | 'utc',
  nowMs: number = Date.now(),
): ParseTimestampOutcome {
  const trimmed = value.trim();
  if (!trimmed) {
    return { ok: false, error: '请选择日期和时间' };
  }
  const match = trimmed.match(
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/,
  );
  if (!match) {
    return { ok: false, error: '日期时间格式无效' };
  }
  const [, y, mo, d, h, mi, s = '00'] = match;
  const epochMs =
    mode === 'utc'
      ? Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s))
      : new Date(
          Number(y),
          Number(mo) - 1,
          Number(d),
          Number(h),
          Number(mi),
          Number(s),
        ).getTime();

  return buildTimestampResult(epochMs, 'date-string', nowMs);
}

const ISO_8601_STRICT_RE =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:?\d{2})$/;

export function detectTimestampClipboard(text: string): ClipboardMatch | null {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > 64 || trimmed.includes('\n')) return null;

  // 13-digit Unix ms (between year 2001 and year 2286)
  if (/^\d{13}$/.test(trimmed)) {
    const ms = Number(trimmed);
    if (ms >= 946684800000 && ms <= 4102444800000) {
      return { score: 88, reason: 'Unix 毫秒时间戳（13 位）' };
    }
  }

  // 10-digit Unix seconds (between year 2000 and year 2100)
  if (/^\d{10}$/.test(trimmed)) {
    const sec = Number(trimmed);
    if (sec >= 946684800 && sec <= 4102444800) {
      return { score: 82, reason: 'Unix 秒级时间戳（10 位）' };
    }
  }

  // Strict ISO 8601 timestamp
  if (ISO_8601_STRICT_RE.test(trimmed) && !Number.isNaN(Date.parse(trimmed))) {
    return { score: 86, reason: 'ISO 8601 时间戳' };
  }

  return null;
}
