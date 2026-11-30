import type { ClipboardMatch } from '../../core/types';
import { describeCron, describeCronField } from './cronDescribe';

export type CronFieldKind = 'second' | 'minute' | 'hour' | 'dayOfMonth' | 'month' | 'dayOfWeek';

export interface CronFieldBreakdown {
  kind: CronFieldKind;
  label: string;
  raw: string;
  values: number[];
  isWildcard: boolean;
  descriptionZh: string;
}

export interface ParsedCron {
  expression: string;
  normalized: string;
  hasSeconds: boolean;
  macro?: string;
  fields: CronFieldBreakdown[];
  descriptionZh: string;
}

export type CronParseResult =
  | { ok: true; data: ParsedCron }
  | { ok: false; error: string; field?: CronFieldKind };

export interface CronPreset {
  label: string;
  expression: string;
  hint: string;
}

export const CRON_PRESETS: readonly CronPreset[] = [
  { label: '每分钟', expression: '* * * * *', hint: '在每分钟开始时执行' },
  { label: '每 5 分钟', expression: '*/5 * * * *', hint: '每小时从第 0 分钟起，每隔 5 分钟执行' },
  { label: '每小时整点', expression: '@hourly', hint: '在每小时的第 0 分钟执行' },
  { label: '每天凌晨', expression: '@daily', hint: '每天 00:00 执行' },
  { label: '工作日上午', expression: '0 9 * * MON-FRI', hint: '周一至周五 09:00 执行' },
  { label: '每月第一天', expression: '@monthly', hint: '每月 1 日 00:00 执行' },
  { label: '每 10 秒', expression: '*/10 * * * * *', hint: '使用含秒的 6 字段表达式' },
];

const MACROS: Readonly<Record<string, string>> = {
  '@yearly': '0 0 1 1 *',
  '@annually': '0 0 1 1 *',
  '@monthly': '0 0 1 * *',
  '@weekly': '0 0 * * 0',
  '@daily': '0 0 * * *',
  '@midnight': '0 0 * * *',
  '@hourly': '0 * * * *',
};

type FieldSpec = {
  kind: CronFieldKind;
  label: string;
  min: number;
  max: number;
  names?: readonly string[];
  acceptsQuestion?: boolean;
};

const FIELD_SPECS: readonly FieldSpec[] = [
  { kind: 'second', label: '秒', min: 0, max: 59 },
  { kind: 'minute', label: '分钟', min: 0, max: 59 },
  { kind: 'hour', label: '小时', min: 0, max: 23 },
  { kind: 'dayOfMonth', label: '日期', min: 1, max: 31, acceptsQuestion: true },
  { kind: 'month', label: '月份', min: 1, max: 12,
    names: ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'] },
  { kind: 'dayOfWeek', label: '星期', min: 0, max: 7, acceptsQuestion: true,
    names: ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] },
];

function readFieldValue(token: string, spec: FieldSpec): number | undefined {
  if (/^-?\d+$/.test(token)) return Number(token);
  const index = spec.names?.indexOf(token.toUpperCase()) ?? -1;
  return index < 0 ? undefined : spec.min + index;
}

function parseField(raw: string, spec: FieldSpec): CronFieldBreakdown | string {
  const { kind, label, min, max } = spec;
  const isWildcard = raw === '*' || (raw === '?' && spec.acceptsQuestion === true);
  const values = new Set<number>();
  const syntaxError = `${label}字段语法无效：${raw}`;

  for (const item of (isWildcard ? '*' : raw).split(',')) {
    const [range, stepText, extra] = item.split('/');
    if (!range || extra !== undefined) return syntaxError;
    const step = stepText === undefined ? 1 : Number(stepText);
    if ((stepText !== undefined && !/^\d+$/.test(stepText)) || !Number.isSafeInteger(step) || step < 1) {
      return `${label}字段的步长必须是大于 0 的整数：${stepText}`;
    }

    let start = min;
    let end = max;
    if (range !== '*') {
      const bounds = /^([a-z]+|-?\d+)(?:-([a-z]+|-?\d+))?$/i.exec(range);
      if (!bounds) return syntaxError;
      const first = readFieldValue(bounds[1], spec);
      const last = bounds[2] ? readFieldValue(bounds[2], spec) : stepText === undefined ? first : max;
      if (first === undefined || last === undefined) return syntaxError;
      if (first < min || first > max || last < min || last > max) {
        return `${label}字段的取值超出范围（${min} 至 ${max}）：${range}`;
      }
      if (first > last) return `${label}字段的范围起点不能大于终点：${range}`;
      start = first;
      end = last;
    }

    for (let value = start; value <= end; value += step) {
      values.add(kind === 'dayOfWeek' && value === 7 ? 0 : value);
    }
  }

  const field = { kind, label, raw, isWildcard, values: [...values].sort((a, b) => a - b) };
  return { ...field, descriptionZh: describeCronField(field) };
}

export function parseCron(expression: string): CronParseResult {
  const input = expression.trim();
  const macro = input.startsWith('@') ? input.toLowerCase() : undefined;
  const expanded = macro === undefined ? input : MACROS[macro];
  if (macro !== undefined && expanded === undefined) return { ok: false, error: `未知的 Cron 宏：${input}` };

  const tokens = expanded ? expanded.split(/\s+/) : [];
  if (tokens.length !== 5 && tokens.length !== 6) {
    return { ok: false, error: 'Cron 表达式必须有 5 个字段，或包含秒的 6 个字段' };
  }

  const hasSeconds = tokens.length === 6;
  const fields: CronFieldBreakdown[] = [];
  for (const [index, token] of tokens.entries()) {
    const spec = FIELD_SPECS[index + (hasSeconds ? 0 : 1)];
    const field = parseField(token, spec);
    if (typeof field === 'string') return { ok: false, error: field, field: spec.kind };
    fields.push(field);
  }

  return {
    ok: true,
    data: {
      expression,
      normalized: tokens.join(' '),
      hasSeconds,
      ...(macro !== undefined ? { macro } : {}),
      fields,
      descriptionZh: describeCron(fields),
    },
  };
}

const SECOND_MS = 1000;
const HOUR_SECONDS = 3600;
const DAY_SECONDS = 86400;
const SEARCH_YEARS = 28;

function matchesDay(date: Date, dayOfMonth: CronFieldBreakdown, dayOfWeek: CronFieldBreakdown): boolean {
  const matchesDate = dayOfMonth.values.includes(date.getDate());
  const matchesWeekday = dayOfWeek.values.includes(date.getDay());
  if (dayOfMonth.isWildcard) return dayOfWeek.isWildcard || matchesWeekday;
  if (dayOfWeek.isWildcard) return matchesDate;
  return matchesDate || matchesWeekday;
}

function startOfDate(year: number, month: number, day: number): Date {
  // setFullYear keeps years 0–99 literal while still normalizing calendar overflow.
  const date = new Date(2000, 0, 1);
  date.setFullYear(year, month, day);
  return date;
}

function nextWallTime(
  date: Date,
  hours: readonly number[],
  minutes: readonly number[],
  seconds: readonly number[],
): { elapsed: number; sameDay: boolean } {
  const hour = date.getHours();
  const minute = date.getMinutes();
  const second = date.getSeconds();
  const current = hour * HOUR_SECONDS + minute * 60 + second;

  for (const h of hours) {
    if (h < hour) continue;
    for (const m of minutes) {
      if (h === hour && m < minute) continue;
      const s = h === hour && m === minute ? seconds.find((value) => value >= second) : seconds[0];
      if (s !== undefined) {
        return { elapsed: h * HOUR_SECONDS + m * 60 + s - current, sameDay: true };
      }
    }
  }
  return { elapsed: DAY_SECONDS - current, sameDay: false };
}

function firstOffsetChange(from: Date, to: Date): Date {
  const offset = from.getTimezoneOffset();
  let lo = from.getTime() / SECOND_MS;
  let hi = to.getTime() / SECOND_MS;
  while (hi - lo > 1) {
    const middle = Math.floor((lo + hi) / 2);
    if (new Date(middle * SECOND_MS).getTimezoneOffset() === offset) lo = middle;
    else hi = middle;
  }
  return new Date(hi * SECOND_MS);
}

export function getNextCronRuns(
  expressionOrParsed: string | ParsedCron,
  count = 10,
  fromDate = new Date(),
): { ok: true; runs: Date[] } | { ok: false; error: string } {
  const result = typeof expressionOrParsed === 'string'
    ? parseCron(expressionOrParsed)
    : { ok: true as const, data: expressionOrParsed };
  if (!result.ok) return { ok: false, error: result.error };
  if (!Number.isFinite(fromDate.getTime())) return { ok: false, error: '起始日期无效' };

  const { fields, hasSeconds } = result.data;
  const [minute, hour, dayOfMonth, month, dayOfWeek] = hasSeconds ? fields.slice(1) : fields;
  const seconds = hasSeconds ? fields[0].values : [0];
  const target = Number.isNaN(count) ? 10 : Math.max(1, Math.min(50, Math.trunc(count)));
  const runs: Date[] = [];
  let limitYear = fromDate.getFullYear() + SEARCH_YEARS;
  // Start at the next whole second; five-field schedules can only match at second zero.
  let cursor = new Date(Math.floor(fromDate.getTime() / SECOND_MS) * SECOND_MS + SECOND_MS);

  while (cursor.getFullYear() <= limitYear) {
    const year = cursor.getFullYear();
    const monthNumber = cursor.getMonth() + 1;
    if (!month.values.includes(monthNumber)) {
      const nextMonth = month.values.find((value) => value > monthNumber);
      cursor = nextMonth === undefined
        ? startOfDate(year + 1, month.values[0] - 1, 1)
        : startOfDate(year, nextMonth - 1, 1);
      continue;
    }
    if (!matchesDay(cursor, dayOfMonth, dayOfWeek)) {
      cursor = startOfDate(year, cursor.getMonth(), cursor.getDate() + 1);
      continue;
    }

    const { elapsed, sameDay } = nextWallTime(cursor, hour.values, minute.values, seconds);
    const candidate = new Date(cursor.getTime() + elapsed * SECOND_MS);
    if (!Number.isFinite(candidate.getTime())) break;
    if (cursor.getTimezoneOffset() !== candidate.getTimezoneOffset()) {
      // Recheck at the transition so missing local times are skipped and repeated ones stay in order.
      cursor = firstOffsetChange(cursor, candidate);
      continue;
    }
    if (sameDay) {
      runs.push(candidate);
      if (runs.length === target) return { ok: true, runs };
      // Bound the search for each run, so a batch can span more than 28 years.
      limitYear = candidate.getFullYear() + SEARCH_YEARS;
    }
    cursor = sameDay ? new Date(candidate.getTime() + SECOND_MS) : candidate;
  }

  return { ok: false, error: `在 ${SEARCH_YEARS} 年内找不到下一次执行时间` };
}

export function detectCronClipboard(text: string): ClipboardMatch | null {
  const result = parseCron(text);
  if (!result.ok) return null;
  const { macro, hasSeconds } = result.data;
  if (macro !== undefined) return { score: 92, reason: '有效的 Cron 宏' };
  return {
    score: hasSeconds ? 90 : 88,
    reason: hasSeconds ? '有效的 6 字段 Cron 表达式（含秒）' : '有效的 5 字段 Cron 表达式',
  };
}
