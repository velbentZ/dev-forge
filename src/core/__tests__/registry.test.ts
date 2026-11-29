import { describe, expect, it } from 'vitest';
import {
  ToolRegistry,
  detectClipboardTools,
  scoreFuzzyMatch,
  searchTools,
} from '../registry';
import type { ToolPlugin } from '../types';

const DummyIcon = () => null;
const DummyView = () => null;

const mockTools: ToolPlugin[] = [
  {
    id: 'json-workbench',
    name: 'JSON 工作台',
    shortName: 'JSON',
    description: 'JSON 格式化、压缩、结构化 Diff 与 JSONPath 查询',
    category: 'json',
    icon: DummyIcon,
    keywords: ['json', 'format', 'diff', 'jsonpath', 'pretty'],
    detect: (text) => {
      if (text.startsWith('{') || text.startsWith('[')) {
        try {
          JSON.parse(text);
          return { score: 92, reason: '检测到有效 JSON' };
        } catch {
          return { score: 45, reason: '疑似 JSON 片段' };
        }
      }
      return null;
    },
    component: DummyView,
  },
  {
    id: 'jwt-inspector',
    name: 'JWT 解析器',
    description: '解码 JWT Header / Payload 并检查过期时间',
    category: 'encoding',
    icon: DummyIcon,
    keywords: ['jwt', 'token', 'bearer', 'auth'],
    detect: (text) => {
      if (/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(text)) {
        return { score: 96, reason: '检测到 JWT 令牌' };
      }
      return null;
    },
    component: DummyView,
  },
  {
    id: 'broken-detector',
    name: 'Faulty Tool',
    description: 'Detector throws on purpose',
    category: 'time-color-text',
    icon: DummyIcon,
    keywords: ['faulty'],
    detect: () => {
      throw new Error('boom');
    },
    component: DummyView,
  },
];

describe('scoreFuzzyMatch', () => {
  it('ranks exact > prefix > substring > subsequence', () => {
    const exact = scoreFuzzyMatch('json', 'json');
    const prefix = scoreFuzzyMatch('json', 'jsonpath');
    const sub = scoreFuzzyMatch('path', 'jsonpath');
    const seq = scoreFuzzyMatch('jp', 'jsonpath');

    expect(exact).toBe(100);
    expect(prefix).toBeGreaterThan(sub);
    expect(sub).toBeGreaterThan(seq);
    expect(seq).toBeGreaterThan(0);
    expect(scoreFuzzyMatch('xyz', 'jsonpath')).toBe(0);
  });
});

describe('searchTools', () => {
  it('returns all tools when query is empty', () => {
    expect(searchTools(mockTools, '   ')).toHaveLength(mockTools.length);
  });

  it('matches by keyword and multi-token queries', () => {
    const res1 = searchTools(mockTools, 'jwt');
    expect(res1[0]?.id).toBe('jwt-inspector');

    const res2 = searchTools(mockTools, 'json diff');
    expect(res2.map((t) => t.id)).toEqual(['json-workbench']);
  });
});

describe('detectClipboardTools & ToolRegistry', () => {
  it('detects clipboard formats and isolates detector exceptions', () => {
    const jwtMatches = detectClipboardTools(
      mockTools,
      'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.signature123',
    );
    expect(jwtMatches).toHaveLength(1);
    expect(jwtMatches[0]?.tool.id).toBe('jwt-inspector');
    expect(jwtMatches[0]?.match.score).toBe(96);

    const jsonMatches = detectClipboardTools(mockTools, '{"ok": true}');
    expect(jsonMatches[0]?.tool.id).toBe('json-workbench');
    expect(jsonMatches[0]?.match.score).toBe(92);
  });

  it('registers, retrieves by id/category, and searches', () => {
    const registry = new ToolRegistry().registerAll(mockTools);
    expect(registry.getAll()).toHaveLength(3);
    expect(registry.getById('jwt-inspector')?.name).toBe('JWT 解析器');
    expect(registry.getByCategory('json')).toHaveLength(1);
    expect(registry.search('bearer')[0]?.id).toBe('jwt-inspector');
  });
});
