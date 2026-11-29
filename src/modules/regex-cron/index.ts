import { CalendarClock, Regex } from 'lucide-react';
import type { ToolPlugin } from '../../core';
import { CronParser } from './CronParser';
import { detectCronClipboard } from './cronEngine';
import { RegexTester } from './RegexTester';

export const regexTesterPlugin: ToolPlugin = {
  id: 'regex-tester',
  name: '正则表达式测试器',
  shortName: '正则测试',
  description: '实时匹配高亮、编号与命名捕获组表格、标志位切换与常用正则速查预设',
  category: 'regex-cron',
  icon: Regex,
  keywords: ['regex', 'regexp', 'pattern', 'match', 'capture', 'group', 'flags', '正则'],
  component: RegexTester,
};

export const cronParserPlugin: ToolPlugin = {
  id: 'cron-parser',
  name: 'Cron 表达式解析器',
  shortName: 'Cron 解析',
  description: '支持 5/6 段式 Cron 表达式与常用宏，中文语义解析并计算未来 5–20 次触发时间',
  category: 'regex-cron',
  icon: CalendarClock,
  keywords: ['cron', 'crontab', 'schedule', 'quartz', 'timer', '定时任务', '表达式'],
  detect: detectCronClipboard,
  component: CronParser,
};

export const regexCronPlugins: readonly ToolPlugin[] = [
  regexTesterPlugin,
  cronParserPlugin,
];
