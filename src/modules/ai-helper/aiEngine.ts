import { isAiConfigured } from './aiConfig';
import {
  getAiTaskModeMeta,
  type AiGenerationResult,
  type AiProviderConfig,
  type AiTaskMode,
} from './aiTypes';
import { generateOfflineArtifact } from './offlineTemplates';

const SYSTEM_PROMPTS: Record<AiTaskMode, string> = {
  regex:
    'You are a regex assistant. Return ONLY a JSON object with keys "output" (the raw JavaScript regular expression pattern without wrapping slashes) and "explanation" (concise Chinese explanation).',
  cron:
    'You are a Cron assistant. Return ONLY a JSON object with keys "output" (a valid 5-field standard Cron expression) and "explanation" (concise Chinese explanation).',
  sql:
    'You are a SQL assistant. Return ONLY a JSON object with keys "output" (clean formatted SQL query) and "explanation" (concise Chinese explanation).',
  'mock-json':
    'You are a JSON mock data generator. Return ONLY a JSON object with keys "output" (a valid pretty-printed JSON string) and "explanation" (concise Chinese explanation).',
};

export function extractCodeFromText(raw: string): { output: string; explanation: string } {
  const trimmed = raw.trim();

  // Attempt structured JSON parse first (with optional fenced ```json block)
  const jsonFence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = jsonFence ? jsonFence[1].trim() : trimmed;
  try {
    const parsed = JSON.parse(candidate) as { output?: unknown; explanation?: unknown };
    if (parsed && typeof parsed === 'object' && 'output' in parsed) {
      const outputStr =
        typeof parsed.output === 'string'
          ? parsed.output.trim()
          : JSON.stringify(parsed.output, null, 2);
      const explanationStr =
        typeof parsed.explanation === 'string' && parsed.explanation.trim()
          ? parsed.explanation.trim()
          : '由本地配置的 BYOK OpenAI 兼容接口生成。';
      return { output: outputStr, explanation: explanationStr };
    }
  } catch {
    // Fall through to fenced block extraction
  }

  const anyFence = trimmed.match(/```[a-zA-Z0-9_-]*\s*([\s\S]*?)```/);
  if (anyFence) {
    const code = anyFence[1].trim();
    const rest = trimmed.replace(anyFence[0], '').trim();
    return {
      output: code,
      explanation: rest || '由本地配置的 BYOK OpenAI 兼容接口生成。',
    };
  }

  return {
    output: trimmed,
    explanation: '由本地配置的 BYOK OpenAI 兼容接口生成。',
  };
}

export interface GenerateAiOptions {
  mode: AiTaskMode;
  prompt: string;
  config: AiProviderConfig;
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
}

export async function generateAiArtifact({
  mode,
  prompt,
  config,
  fetchImpl = globalThis.fetch,
  signal,
}: GenerateAiOptions): Promise<AiGenerationResult> {
  const cleanPrompt = prompt.trim();
  const meta = getAiTaskModeMeta(mode);

  // Strictly offline when BYOK API is not configured
  if (!isAiConfigured(config) || typeof fetchImpl !== 'function') {
    return generateOfflineArtifact(mode, cleanPrompt);
  }

  const endpoint = `${config.baseUrl.trim().replace(/\/+$/, '')}/chat/completions`;

  try {
    const response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey.trim()}`,
      },
      body: JSON.stringify({
        model: config.model.trim(),
        temperature: 0.2,
        messages: [
          { role: 'system', content: SYSTEM_PROMPTS[mode] },
          {
            role: 'user',
            content: cleanPrompt || `生成一个常用的 ${meta.shortLabel} 示例`,
          },
        ],
      }),
      signal,
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status} ${response.statusText}`.trim());
    }

    const json = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = json.choices?.[0]?.message?.content;
    if (!content || !content.trim()) {
      throw new Error('接口返回内容为空');
    }

    const extracted = extractCodeFromText(content);
    return {
      mode,
      output: extracted.output,
      explanation: extracted.explanation,
      source: 'online-byok',
      targetToolId: meta.targetToolId,
      targetToolLabel: meta.targetToolLabel,
    };
  } catch (err) {
    const reason =
      err instanceof Error ? err.message : '网络不可用或接口响应异常';
    const offline = generateOfflineArtifact(mode, cleanPrompt);
    return {
      ...offline,
      source: 'fallback-after-error',
      fallbackReason: `在线接口调用失败（${reason}），已自动回退至离线模板引擎。`,
    };
  }
}
