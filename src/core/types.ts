import type { ComponentType } from 'react';

export type ToolCategoryId =
  | 'json'
  | 'encoding'
  | 'regex-cron'
  | 'time-color-text'
  | 'ai';

export interface ToolCategoryMeta {
  id: ToolCategoryId;
  label: string;
  description: string;
  order: number;
}

export const TOOL_CATEGORIES: readonly ToolCategoryMeta[] = [
  {
    id: 'json',
    label: 'JSON 工作台',
    description: '格式化、校验定位、结构化 Diff 与 JSONPath 查询',
    order: 1,
  },
  {
    id: 'encoding',
    label: '编解码与安全',
    description: 'JWT、Base64/URL、Hash 摘要与 UUID/ULID 生成',
    order: 2,
  },
  {
    id: 'regex-cron',
    label: '正则与 Cron',
    description: '正则表达式实时匹配与 Cron 中文语义解析',
    order: 3,
  },
  {
    id: 'time-color-text',
    label: '时间、颜色与文本',
    description: '时间戳多时区、色彩对比度、行级 Diff 与命名转换',
    order: 4,
  },
  {
    id: 'ai',
    label: 'AI 助手',
    description: '可选本地 BYOK 辅助与离线模板生成',
    order: 5,
  },
] as const;

export interface ClipboardMatch {
  /** Confidence score from 1 to 100 */
  score: number;
  /** Short human-readable match explanation */
  reason: string;
}

export interface ToolComponentProps {
  /** Optional text pre-filled via clipboard suggestion or cross-tool navigation */
  initialInput?: string;
  /** Navigate to another registered tool with optional payload */
  onNavigateTool?: (toolId: string, payload?: string) => void;
}

export interface ToolPlugin {
  id: string;
  name: string;
  shortName?: string;
  description: string;
  category: ToolCategoryId;
  icon: ComponentType<{ className?: string }>;
  keywords: string[];
  detect?: (text: string) => ClipboardMatch | null;
  component: ComponentType<ToolComponentProps>;
}

export interface ClipboardSuggestion {
  tool: ToolPlugin;
  match: ClipboardMatch;
}

export type ThemePreference = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';
