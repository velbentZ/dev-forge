import { Bot } from 'lucide-react';
import type { ToolPlugin } from '../../core';
import { AiHelperView } from './AiHelperView';

export const aiHelperPlugin: ToolPlugin = {
  id: 'ai-helper',
  name: 'AI 辅助生成器',
  shortName: 'AI 助手',
  description: '可选本地 BYOK OpenAI 兼容助手与离线模板引擎，一键生成 Regex / Cron / SQL / Mock JSON',
  category: 'ai',
  icon: Bot,
  keywords: ['ai', 'assistant', 'byok', 'openai', 'regex', 'cron', 'sql', 'mock', 'json', '助手'],
  component: AiHelperView,
};

export { AiHelperDrawer, type AiHelperDrawerProps } from './AiHelperDrawer';
export { AiHelperView } from './AiHelperView';
export {
  clearAiConfig,
  isAiConfigured,
  loadAiConfig,
  saveAiConfig,
  subscribeAiConfig,
} from './aiConfig';
export { extractCodeFromText, generateAiArtifact } from './aiEngine';
export { generateOfflineArtifact } from './offlineTemplates';
export type {
  AiGenerationResult,
  AiGenerationSource,
  AiProviderConfig,
  AiTaskMode,
} from './aiTypes';
