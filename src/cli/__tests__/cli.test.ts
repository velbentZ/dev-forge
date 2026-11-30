// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CLI_TOOLS } from '../catalog';
import { runCli, type CliIo } from '../runner';
import { EXIT_CODE } from '../types';

interface RunCapture {
  exitCode: number;
  stdout: string;
  stderr: string;
}

async function execCli(
  argv: string[],
  options: { stdin?: string | null; files?: Record<string, string> } = {},
): Promise<RunCapture> {
  let stdout = '';
  let stderr = '';
  const files = options.files ?? {};
  const io: CliIo = {
    stdout: (chunk) => {
      stdout += chunk;
    },
    stderr: (chunk) => {
      stderr += chunk;
    },
    readFile: (path) => {
      if (!(path in files)) {
        throw new Error(`ENOENT: no such file ${path}`);
      }
      return files[path];
    },
    readStdin: async () => (options.stdin === undefined ? null : options.stdin),
    executablePath: '/abs/path/devforge.mjs',
  };
  const exitCode = await runCli(argv, io);
  return { exitCode, stdout, stderr };
}

describe('DevForge CLI (M8)', () => {
  it('lists all registered tools with schemas via `tools --json`', async () => {
    const res = await execCli(['tools', '--json']);
    expect(res.exitCode).toBe(EXIT_CODE.OK);
    const parsed = JSON.parse(res.stdout);
    expect(parsed.ok).toBe(true);
    expect(parsed.tool).toBe('tools');
    expect(parsed.data.count).toBe(CLI_TOOLS.length);
    expect(parsed.data.tools.length).toBeGreaterThanOrEqual(19);
    const jsonFmt = parsed.data.tools.find((t: { id: string }) => t.id === 'json_format');
    expect(jsonFmt.inputSchema.properties.indent.enum).toEqual(['2', '4', 'tab']);
  });

  it('prints single tool schema via `--schema` flag on tool or `tools <id>`', async () => {
    const a = await execCli(['tools', 'cron_next', '--schema']);
    const b = await execCli(['cron', 'next', '--schema']);
    expect(a.exitCode).toBe(EXIT_CODE.OK);
    expect(b.exitCode).toBe(EXIT_CODE.OK);
    expect(JSON.parse(a.stdout).id).toBe('cron_next');
    expect(JSON.parse(b.stdout).id).toBe('cron_next');
  });

  it('handles JSON format, minify, diff, and JSONPath query', async () => {
    const fmt = await execCli(['json', 'format', '--sort', 'asc', '--json'], {
      stdin: '{"b":1,"a":2}\n',
    });
    expect(fmt.exitCode).toBe(EXIT_CODE.OK);
    expect(JSON.parse(fmt.stdout).data.output).toBe('{\n  "a": 2,\n  "b": 1\n}');

    const min = await execCli(['json', 'minify', '-f', 'a.json', '--json'], {
      files: { 'a.json': '{ "x": [1, 2] }' },
    });
    expect(min.exitCode).toBe(EXIT_CODE.OK);
    expect(JSON.parse(min.stdout).data.output).toBe('{"x":[1,2]}');

    const diff = await execCli([
      'json',
      'diff',
      '--left-file',
      'l.json',
      '--right-file',
      'r.json',
      '--json',
    ], {
      files: { 'l.json': '{"a":1,"b":2}', 'r.json': '{"a":1,"b":3,"c":4}' },
    });
    expect(diff.exitCode).toBe(EXIT_CODE.OK);
    expect(JSON.parse(diff.stdout).data.summary).toMatchObject({
      added: 1,
      changed: 1,
      removed: 0,
    });

    const query = await execCli(['json', 'query', '$.items[?(@.price > 10)].name', '--json'], {
      stdin: '{"items":[{"name":"a","price":5},{"name":"b","price":20}]}',
    });
    expect(query.exitCode).toBe(EXIT_CODE.OK);
    expect(JSON.parse(query.stdout).data.values).toEqual(['b']);
  });

  it('returns structured JSON error envelope and exit code 1 on invalid JSON', async () => {
    const res = await execCli(['json', 'format', '{"a":}', '--json']);
    expect(res.exitCode).toBe(EXIT_CODE.TOOL_ERROR);
    expect(res.stderr).toBe('');
    const parsed = JSON.parse(res.stdout);
    expect(parsed.ok).toBe(false);
    expect(parsed.tool).toBe('json_format');
    expect(parsed.error.code).toBe('INVALID_JSON');
    expect(parsed.error.details.line).toBe(1);
  });

  it('returns exit code 2 on usage / unknown flag / missing required arg errors', async () => {
    const unknown = await execCli(['--json', 'does-not-exist']);
    expect(unknown.exitCode).toBe(EXIT_CODE.USAGE_ERROR);
    expect(JSON.parse(unknown.stdout).error.code).toBe('UNKNOWN_COMMAND');

    const badFlag = await execCli(['json', 'format', '{}', '--bogus', '--json']);
    expect(badFlag.exitCode).toBe(EXIT_CODE.USAGE_ERROR);
    expect(JSON.parse(badFlag.stdout).error.code).toBe('UNKNOWN_FLAG');

    const missing = await execCli(['hmac', 'msg', '--json']);
    expect(missing.exitCode).toBe(EXIT_CODE.USAGE_ERROR);
    expect(JSON.parse(missing.stdout).error.code).toBe('MISSING_ARG');
  });

  it('handles JWT decode, Base64/URL, Hash/HMAC, and UUID/ULID tools', async () => {
    const token =
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1MSIsIm5hbWUiOiJBZGEifQ.sig';
    const jwt = await execCli(['jwt', 'decode', token, '--json']);
    expect(jwt.exitCode).toBe(EXIT_CODE.OK);
    expect(JSON.parse(jwt.stdout).data.payload.name).toBe('Ada');

    const b64e = await execCli(['base64', 'encode', '你好 DevForge', '--url-safe', '--json']);
    expect(b64e.exitCode).toBe(EXIT_CODE.OK);
    const encoded = JSON.parse(b64e.stdout).data.output as string;
    const b64d = await execCli(['base64', 'decode', encoded, '--url-safe', '--json']);
    expect(JSON.parse(b64d.stdout).data.output).toBe('你好 DevForge');

    const urlParse = await execCli(['url', 'parse', 'https://example.com/a?k=v%201', '--json']);
    expect(JSON.parse(urlParse.stdout).data.params[0]).toMatchObject({ key: 'k', value: 'v 1' });

    const hash = await execCli(['hash', 'hello', '--algorithm', 'SHA-256', '--json']);
    expect(JSON.parse(hash.stdout).data.hex).toBe(
      '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824',
    );

    const hmac = await execCli(['hmac', 'hello', '--key', 'secret', '--json']);
    expect(hmac.exitCode).toBe(EXIT_CODE.OK);
    expect(JSON.parse(hmac.stdout).data.hex).toHaveLength(64);

    const ids = await execCli(['id', 'generate', '--type', 'uuid-v7', '--count', '3', '--json']);
    const idList = JSON.parse(ids.stdout).data.ids as string[];
    expect(idList).toHaveLength(3);

    const inspect = await execCli(['id', 'inspect', idList[0], '--json']);
    expect(JSON.parse(inspect.stdout).data.type).toBe('UUID v7');
  });

  it('handles Regex, Cron, Timestamp, Color/WCAG, Text Diff/Case, and Detect', async () => {
    const regex = await execCli([
      'regex',
      'match',
      '(?<word>[a-z]+)=(\\d+)',
      'a=1 b=22',
      '--flags',
      'g',
      '--json',
    ]);
    expect(JSON.parse(regex.stdout).data.matchCount).toBe(2);

    const cronParse = await execCli(['cron', 'parse', '0 9 * * MON-FRI', '--json']);
    expect(JSON.parse(cronParse.stdout).data.descriptionZh).toContain('9');

    const cronNext = await execCli([
      'cron',
      'next',
      '@hourly',
      '--count',
      '2',
      '--from',
      '2026-01-01T00:00:00Z',
      '--json',
    ]);
    expect(JSON.parse(cronNext.stdout).data.runs).toHaveLength(2);

    const time = await execCli(['time', 'parse', '1700000000', '--json']);
    expect(JSON.parse(time.stdout).data.isoUtc).toBe('2023-11-14T22:13:20.000Z');

    const color = await execCli(['color', 'parse', '#ea580c', '--json']);
    expect(JSON.parse(color.stdout).data.rgba).toMatchObject({ r: 234, g: 88, b: 12 });

    const contrast = await execCli(['color', 'contrast', '#000000', '#ffffff', '--json']);
    expect(JSON.parse(contrast.stdout).data.contrast.ratio).toBe(21);

    const tdiff = await execCli(['text', 'diff', 'a\nb', 'a\nc', '--json']);
    expect(JSON.parse(tdiff.stdout).data.stats).toMatchObject({ added: 1, removed: 1, unchanged: 1 });

    const tcase = await execCli(['text', 'case', 'getHTTPResponseCode', '--to', 'snake', '--json']);
    expect(JSON.parse(tcase.stdout).data.output).toBe('get_http_response_code');

    const detect = await execCli(['detect', '{"hello":"world"}', '--json']);
    expect(JSON.parse(detect.stdout).data.matches[0].toolId).toBe('json-workbench');
  });

  it('executes built standalone binary end-to-end when dist-cli/devforge.mjs exists', () => {
    const binPath = resolve(process.cwd(), 'dist-cli/devforge.mjs');
    if (!existsSync(binPath)) return;

    const proc = spawnSync(process.execPath, [binPath, 'json', 'format', '--sort', 'asc', '--json'], {
      input: '{"z":1,"a":2}',
      encoding: 'utf8',
    });
    expect(proc.status).toBe(0);
    const parsed = JSON.parse(proc.stdout);
    expect(parsed.ok).toBe(true);
    expect(parsed.data.output).toBe('{\n  "a": 2,\n  "z": 1\n}');
  });
});
