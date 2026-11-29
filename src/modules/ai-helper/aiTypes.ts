export type AiTaskMode = 'regex' | 'cron' | 'sql' | 'mock-json';

export interface AiProviderConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
}

export interface AiTaskModeMeta {
  id: AiTaskMode;
  label: string;
  shortLabel: string;
  placeholder: string;
  targetToolId?: string;
  targetToolLabel?: string;
  quickPrompts: readonly string[];
}

export type AiGenerationSource = 'online-byok' | 'offline-template' | 'fallback-after-error';

export interface AiGenerationResult {
  mode: AiTaskMode;
  output: string;
  explanation: string;
  source: AiGenerationSource;
  fallbackReason?: string;
  targetToolId?: string;
  targetToolLabel?: string;
}

export const AI_TASK_MODES: readonly AiTaskModeMeta[] = [
  {
    id: 'regex',
    label: '生成正则',
    shortLabel: 'Regex',
    placeholder: '描述你想匹配的文本规则，例如：匹配中国大陆手机号、邮箱或 ISO 日期',
    targetToolId: 'regex-tester',
    targetToolLabel: '发送到正则测试器',
    quickPrompts: ['匹配电子邮箱地址', '匹配中国大陆手机号', '匹配 URL 链接', '匹配 IPv4 地址'],
  },
  {
    id: 'cron',
    label: '生成 Cron',
    shortLabel: 'Cron',
    placeholder: '描述执行频率，例如：每个工作日早上 9 点、每隔 15 分钟、每月 1 号凌晨 2 点',
    targetToolId: 'cron-parser',
    targetToolLabel: '发送到 Cron 解析器',
    quickPrompts: ['每个工作日早上 9 点', '每隔 15 分钟执行一次', '每天凌晨 2 点备份', '每周日 23 点执行'],
  },
  {
    id: 'sql',
    label: '生成 SQL',
    shortLabel: 'SQL',
    placeholder: '描述表结构或查询需求，例如：统计最近 7 天每日订单总额并按日期降序',
    targetToolId: 'text-diff-case',
    targetToolLabel: '发送到文本 Diff',
    quickPrompts: ['统计近 7 天每日订单额', '查询重复邮箱用户', '带分页与筛选的用户查询', '创建订单表 DDL'],
  },
  {
    id: 'mock-json',
    label: '生成 Mock JSON',
    shortLabel: 'Mock JSON',
    placeholder: '描述需要的数据结构，例如：包含 3 个用户的分页接口响应、电商商品列表',
    targetToolId: 'json-workbench',
    targetToolLabel: '发送到 JSON 工作台',
    quickPrompts: ['用户分页列表响应', '电商订单详情数据', '微服务健康检查日志', '系统应用配置 JSON'],
  },
] as const;

export function getAiTaskModeMeta(mode: AiTaskMode): AiTaskModeMeta {
  return AI_TASK_MODES.find((m) => m.id === mode) ?? AI_TASK_MODES[0];
}
