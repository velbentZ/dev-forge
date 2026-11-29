import type { CronFieldBreakdown } from './cronEngine';

type Field = Omit<CronFieldBreakdown, 'descriptionZh'>;

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];
const MAX_CLOCK_TIMES = 8;
const pad = (value: number) => String(value).padStart(2, '0');

function describeValues({ values, kind }: Field, numericFormat: (value: number) => string = String): string {
  const format = (value: number) => kind === 'dayOfWeek' ? `周${WEEKDAYS[value]}` : numericFormat(value);
  const parts: string[] = [];
  for (let i = 0; i < values.length; i++) {
    const start = values[i];
    while (values[i + 1] === values[i] + 1) i++;
    const end = values[i];
    parts.push(start === end ? format(start) : `${format(start)}至${format(end)}`);
  }
  return parts.join('、');
}

export function describeCronField(field: Field): string {
  if (field.isWildcard) {
    if (field.kind === 'dayOfMonth' || field.kind === 'dayOfWeek') return `不限${field.label}`;
    if (field.kind === 'month') return '每月';
    return `每${field.label}`;
  }

  const suffix = {
    second: ' 秒', minute: ' 分钟', hour: ' 时', dayOfMonth: ' 日', month: ' 月', dayOfWeek: '',
  }[field.kind];
  return `${describeValues(field)}${suffix}`;
}

function describeCalendar(day: Field, month: Field, weekday: Field): string {
  if (day.isWildcard && weekday.isWildcard) {
    return month.isWildcard ? '每天' : `每年 ${describeValues(month)} 月的每一天`;
  }

  if (!day.isWildcard && !weekday.isWildcard) {
    const prefix = month.isWildcard ? '每月 ' : `每年 ${describeValues(month)} 月中的 `;
    return `${prefix}${describeValues(day)} 日或${describeValues(weekday)}`;
  }

  if (!day.isWildcard) {
    const prefix = month.isWildcard ? '每月 ' : `每年 ${describeValues(month)} 月 `;
    return `${prefix}${describeValues(day)} 日`;
  }

  return month.isWildcard
    ? `每${describeValues(weekday)}`
    : `每年 ${describeValues(month)} 月的${describeValues(weekday)}`;
}

function clockTimes(hour: Field, minute: Field, second?: Field): string | undefined {
  if (hour.isWildcard || minute.isWildcard || second?.isWildcard) return undefined;
  const count = hour.values.length * minute.values.length * (second?.values.length ?? 1);
  if (count > MAX_CLOCK_TIMES) return undefined;
  return hour.values.flatMap((h) => minute.values.flatMap((m) => {
    const time = `${pad(h)}:${pad(m)}`;
    return second ? second.values.map((s) => `${time}:${pad(s)}`) : [time];
  })).join('、');
}

function interval(field: Field, cycle: number): number | undefined {
  const step = Number(/^\*\/(\d+)$/.exec(field.raw)?.[1]);
  return step > 1 && cycle % step === 0 ? step : undefined;
}

function describeTime(hour: Field, minute: Field, second?: Field): string {
  const fixedTimes = clockTimes(hour, minute, second);
  if (fixedTimes !== undefined) return fixedTimes;

  const hours = hour.isWildcard ? '每小时' : `在 ${describeValues(hour)} 时内`;
  const minutes = minute.isWildcard
    ? (hour.isWildcard ? '每分钟' : `${hours}的每分钟`)
    : `${hours}第 ${describeValues(minute, pad)} 分钟`;
  if (!second) return minute.values.length === 1 && minute.values[0] === 0 && hour.isWildcard ? '每小时整点' : minutes;
  if (second.isWildcard) return hour.isWildcard && minute.isWildcard ? '每秒' : `${minutes}的每一秒`;
  if (second.values.length === 1 && second.values[0] === 0 && minute.isWildcard && hour.isWildcard) {
    return '每分钟开始时';
  }
  return `${minutes}的第 ${describeValues(second, pad)} 秒`;
}

export function describeCron(fields: readonly Field[]): string {
  const second = fields.length === 6 ? fields[0] : undefined;
  const [minute, hour, day, month, weekday] = second ? fields.slice(1) : fields;
  const everyDay = day.isWildcard && month.isWildcard && weekday.isWildcard;
  const onMinuteBoundary = !second || (second.values.length === 1 && second.values[0] === 0);
  if (everyDay && hour.isWildcard) {
    const secondsStep = second && minute.isWildcard ? interval(second, 60) : undefined;
    if (secondsStep) return `每 ${secondsStep} 秒执行一次`;
    const minutesStep = onMinuteBoundary ? interval(minute, 60) : undefined;
    if (minutesStep) return `每 ${minutesStep} 分钟执行一次`;
    if (minute.isWildcard && (!second || second.isWildcard)) {
      return second ? '每秒执行一次' : '每分钟执行一次';
    }
  }

  if (everyDay && onMinuteBoundary && minute.values.length === 1 && minute.values[0] === 0) {
    const hoursStep = interval(hour, 24);
    if (hoursStep) return `每 ${hoursStep} 小时整点执行一次`;
  }

  const time = describeTime(hour, minute, second);
  return everyDay && hour.isWildcard ? `${time}执行` : `${describeCalendar(day, month, weekday)} ${time} 执行`;
}
