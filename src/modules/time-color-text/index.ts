import { Clock, FileDiff, Palette } from 'lucide-react';
import type { ToolPlugin } from '../../core';
import { ColorConverter } from './ColorConverter';
import { detectColorClipboard } from './colorEngine';
import { TextDiffCase } from './TextDiffCase';
import { TimestampConverter } from './TimestampConverter';
import { detectTimestampClipboard } from './timestampEngine';

export const timestampConverterPlugin: ToolPlugin = {
  id: 'timestamp-converter',
  name: '时间戳与多时区转换',
  shortName: '时间戳转换',
  description: 'Unix 秒/毫秒时间戳与 ISO 8601 / RFC 2822 / 多时区双向互转，附带实时时钟',
  category: 'time-color-text',
  icon: Clock,
  keywords: ['timestamp', 'unix', 'epoch', 'iso', 'rfc2822', 'timezone', 'date', '时间', '时区'],
  detect: detectTimestampClipboard,
  component: TimestampConverter,
};

export const colorConverterPlugin: ToolPlugin = {
  id: 'color-converter',
  name: '颜色转换与对比度',
  shortName: '颜色与对比度',
  description: 'HEX / RGB / HSL 双向同步转换、色块预览与 WCAG 2.1 AA / AAA 对比度校验',
  category: 'time-color-text',
  icon: Palette,
  keywords: ['color', 'hex', 'rgb', 'hsl', 'wcag', 'contrast', 'a11y', '颜色', '对比度'],
  detect: detectColorClipboard,
  component: ColorConverter,
};

export const textDiffCasePlugin: ToolPlugin = {
  id: 'text-diff-case',
  name: '文本 Diff 与命名转换',
  shortName: 'Diff 与命名',
  description: 'LCS 行级文本差异对比高亮与 camelCase/snake_case/kebab-case 等 7 种命名互转',
  category: 'time-color-text',
  icon: FileDiff,
  keywords: [
    'diff',
    'compare',
    'text',
    'case',
    'camelCase',
    'snake_case',
    'kebab-case',
    'PascalCase',
    '文本对比',
    '命名转换',
  ],
  component: TextDiffCase,
};

export const timeColorTextPlugins: readonly ToolPlugin[] = [
  timestampConverterPlugin,
  colorConverterPlugin,
  textDiffCasePlugin,
];
