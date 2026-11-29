import type { RegexFlag } from './regexEngine';

export interface RegexPreset {
  id: string;
  label: string;
  pattern: string;
  flags: RegexFlag[];
  sampleText: string;
}

export interface RegexCheatItem {
  token: string;
  meaning: string;
}

export const REGEX_PRESETS: readonly RegexPreset[] = [
  {
    id: 'log-named',
    label: '日志命名捕获',
    pattern:
      '^\\[(?<level>INFO|WARN|ERROR)\\]\\s+(?<date>\\d{4}-\\d{2}-\\d{2})\\s+(?<msg>.+)$',
    flags: ['g', 'm'],
    sampleText:
      '[INFO] 2026-11-29 Server started on port 5173\n[WARN] 2026-11-29 Cache miss for key=user:42\n[ERROR] 2026-11-29 Connection timeout after 3000ms',
  },
  {
    id: 'email',
    label: '电子邮箱',
    pattern: '(?<user>[a-zA-Z0-9._%+-]+)@(?<domain>[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,})',
    flags: ['g'],
    sampleText:
      '联系我们: dev@devforge.io 或 ops.team+alert@example.com（无效: test@localhost）',
  },
  {
    id: 'cn-phone',
    label: '中国大陆手机号',
    pattern: '\\b1[3-9]\\d{9}\\b',
    flags: ['g'],
    sampleText: '客服热线: 13800138000 / 备用: 19912345678 / 固话: 010-88886666',
  },
  {
    id: 'ipv4',
    label: 'IPv4 地址',
    pattern:
      '\\b(?:(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)\\b',
    flags: ['g'],
    sampleText: 'Nodes: 192.168.1.1, 10.0.0.254, 255.255.255.0, invalid: 999.1.2.3',
  },
  {
    id: 'semver',
    label: 'SemVer 版本号',
    pattern:
      'v?(?<major>0|[1-9]\\d*)\\.(?<minor>0|[1-9]\\d*)\\.(?<patch>0|[1-9]\\d*)(?:-(?<pre>[0-9A-Za-z.-]+))?',
    flags: ['g'],
    sampleText: 'Releases: v1.0.0, 2.14.3-beta.1, v0.9.12-rc.2',
  },
  {
    id: 'url',
    label: 'HTTP(S) 链接',
    pattern: 'https?://[\\w.-]+(?::\\d+)?(?:/[\\w./?%&=-]*)?',
    flags: ['g', 'i'],
    sampleText:
      'Docs: https://devforge.local:5173/tools?tab=regex and http://example.org/api/v1',
  },
];

export const REGEX_CHEAT_SHEET: readonly RegexCheatItem[] = [
  { token: '.', meaning: '任意单字符（含 s 标志时匹配换行）' },
  { token: '\\d / \\D', meaning: '数字 [0-9] / 非数字' },
  { token: '\\w / \\W', meaning: '单词字符 [A-Za-z0-9_] / 非单词字符' },
  { token: '\\s / \\S', meaning: '空白字符 / 非空白字符' },
  { token: '^ / $', meaning: '行首 / 行尾（m 标志逐行匹配）' },
  { token: '\\b / \\B', meaning: '单词边界 / 非单词边界' },
  { token: '* / + / ?', meaning: '0 次及以上 / 1 次及以上 / 0 或 1 次' },
  { token: '{n,m}', meaning: '重复 n 到 m 次（加 ? 为非贪婪）' },
  { token: '(abc)', meaning: '编号捕获组 ($1, $2...)' },
  { token: '(?<name>abc)', meaning: '命名捕获组' },
  { token: '(?:abc)', meaning: '非捕获分组' },
  { token: '(?=abc) / (?!abc)', meaning: '正向先行断言 / 负向先行断言' },
];
