import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearAiConfig,
  isAiConfigured,
  loadAiConfig,
  saveAiConfig,
} from './aiConfig';
import { extractCodeFromText, generateAiArtifact } from './aiEngine';
import { generateOfflineArtifact } from './offlineTemplates';

describe('aiConfig localStorage persistence', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('defaults to unconfigured, persists sanitized values, and clears cleanly', () => {
    const initial = loadAiConfig();
    expect(isAiConfigured(initial)).toBe(false);

    const saved = saveAiConfig({
      baseUrl: ' https://api.example.com/v1 ',
      apiKey: ' sk-test-key ',
      model: ' gpt-4o-mini ',
    });
    expect(saved).toEqual({
      baseUrl: 'https://api.example.com/v1',
      apiKey: 'sk-test-key',
      model: 'gpt-4o-mini',
    });
    expect(isAiConfigured(loadAiConfig())).toBe(true);

    const cleared = clearAiConfig();
    expect(isAiConfigured(cleared)).toBe(false);
    expect(isAiConfigured(loadAiConfig())).toBe(false);
  });
});

describe('offlineTemplates', () => {
  it('generates valid regex, cron, SQL, and parseable Mock JSON completely offline', () => {
    const regex = generateOfflineArtifact('regex', '匹配电子邮箱');
    expect(regex.source).toBe('offline-template');
    expect(regex.targetToolId).toBe('regex-tester');
    expect(() => new RegExp(regex.output)).not.toThrow();
    expect(new RegExp(regex.output).test('dev@devforge.io')).toBe(true);

    const cron = generateOfflineArtifact('cron', '每个工作日早上 9 点');
    expect(cron.output).toBe('0 9 * * 1-5');
    expect(cron.targetToolId).toBe('cron-parser');

    const cronEvery15 = generateOfflineArtifact('cron', '每隔 15 分钟执行');
    expect(cronEvery15.output).toBe('*/15 * * * *');

    const sql = generateOfflineArtifact('sql', '查询重复邮箱用户');
    expect(sql.output).toContain('HAVING COUNT(*) > 1');

    const mockJson = generateOfflineArtifact('mock-json', '电商订单详情');
    expect(mockJson.targetToolId).toBe('json-workbench');
    const parsed = JSON.parse(mockJson.output) as { orderId: string };
    expect(parsed.orderId).toContain('ORD-');
  });
});

describe('aiEngine BYOK online + fallback behavior', () => {
  it('never invokes fetch when BYOK config is empty', async () => {
    const mockFetch = vi.fn();
    const res = await generateAiArtifact({
      mode: 'cron',
      prompt: '每天凌晨 2 点备份',
      config: { baseUrl: '', apiKey: '', model: '' },
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    expect(mockFetch).not.toHaveBeenCalled();
    expect(res.source).toBe('offline-template');
    expect(res.output).toBe('0 2 * * *');
  });

  it('calls OpenAI-compatible chat/completions endpoint and extracts structured result', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify({
                output: '^dev-[0-9]{4}$',
                explanation: '匹配 dev- 开头的 4 位数字编号',
              }),
            },
          },
        ],
      }),
    });

    const res = await generateAiArtifact({
      mode: 'regex',
      prompt: '匹配 dev- 开头的 4 位数字',
      config: {
        baseUrl: 'https://api.example.com/v1/',
        apiKey: 'sk-local-only',
        model: 'gpt-4o-mini',
      },
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.example.com/v1/chat/completions');
    expect((init.headers as Record<string, string>).Authorization).toBe(
      'Bearer sk-local-only',
    );
    expect(res.source).toBe('online-byok');
    expect(res.output).toBe('^dev-[0-9]{4}$');
    expect(res.explanation).toContain('匹配 dev-');
  });

  it('automatically falls back to offline templates when online fetch fails', async () => {
    const mockFetch = vi.fn().mockRejectedValue(new Error('Network offline'));

    const res = await generateAiArtifact({
      mode: 'mock-json',
      prompt: '用户分页列表',
      config: {
        baseUrl: 'https://api.example.com/v1',
        apiKey: 'sk-local-only',
        model: 'gpt-4o-mini',
      },
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    expect(res.source).toBe('fallback-after-error');
    expect(res.fallbackReason).toContain('Network offline');
    expect(() => JSON.parse(res.output)).not.toThrow();
  });

  it('extracts code cleanly from markdown code fences', () => {
    const extracted = extractCodeFromText('```sql\nSELECT 1;\n```\n简单测试查询');
    expect(extracted.output).toBe('SELECT 1;');
    expect(extracted.explanation).toBe('简单测试查询');
  });
});
