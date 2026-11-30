// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CLI_TOOLS } from '../catalog';
import { handleMcpMessage } from '../mcp/server';
import { runCli } from '../runner';
import { EXIT_CODE } from '../types';

describe('DevForge MCP Stdio Server (M9)', () => {
  it('handles initialize, notifications, ping, and tools/list', async () => {
    const init = await handleMcpMessage({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2025-03-26' },
    });
    expect(init).toMatchObject({
      jsonrpc: '2.0',
      id: 1,
      result: {
        protocolVersion: '2025-03-26',
        serverInfo: { name: 'devforge' },
      },
    });

    const notif = await handleMcpMessage({
      jsonrpc: '2.0',
      method: 'notifications/initialized',
    });
    expect(notif).toBeNull();

    const ping = await handleMcpMessage({ jsonrpc: '2.0', id: 2, method: 'ping' });
    expect(ping).toEqual({ jsonrpc: '2.0', id: 2, result: {} });

    const list = await handleMcpMessage({ jsonrpc: '2.0', id: 3, method: 'tools/list' });
    expect(list && 'result' in list).toBe(true);
    if (list && 'result' in list) {
      const tools = (list.result as { tools: Array<{ name: string }> }).tools;
      expect(tools).toHaveLength(CLI_TOOLS.length);
      expect(tools.some((t) => t.name === 'json_format')).toBe(true);
      expect(tools.some((t) => t.name === 'cron_parse')).toBe(true);
    }
  });

  it('executes tools/call and returns structured results or tool errors', async () => {
    const okCall = await handleMcpMessage({
      jsonrpc: '2.0',
      id: 10,
      method: 'tools/call',
      params: {
        name: 'color_contrast',
        arguments: { fg: '#000000', bg: '#ffffff' },
      },
    });
    expect(okCall && 'result' in okCall).toBe(true);
    if (okCall && 'result' in okCall) {
      const result = okCall.result as {
        isError: boolean;
        structuredContent: { ok: boolean; data: { contrast: { ratio: number } } };
      };
      expect(result.isError).toBe(false);
      expect(result.structuredContent.ok).toBe(true);
      expect(result.structuredContent.data.contrast.ratio).toBe(21);
    }

    const toolErr = await handleMcpMessage({
      jsonrpc: '2.0',
      id: 11,
      method: 'tools/call',
      params: { name: 'json_format', arguments: { input: '{bad}' } },
    });
    expect(toolErr && 'result' in toolErr).toBe(true);
    if (toolErr && 'result' in toolErr) {
      const result = toolErr.result as { isError: boolean; content: Array<{ text: string }> };
      expect(result.isError).toBe(true);
      expect(JSON.parse(result.content[0].text).error.code).toBe('INVALID_JSON');
    }

    const unknownTool = await handleMcpMessage({
      jsonrpc: '2.0',
      id: 12,
      method: 'tools/call',
      params: { name: 'non_existent', arguments: {} },
    });
    expect(unknownTool && 'error' in unknownTool).toBe(true);
    if (unknownTool && 'error' in unknownTool) {
      expect(unknownTool.error.code).toBe(-32602);
    }
  });

  it('prints copy-pasteable MCP client configuration via `devforge mcp --print-config`', async () => {
    let stdout = '';
    const code = await runCli(['mcp', '--print-config'], {
      stdout: (s) => {
        stdout += s;
      },
      stderr: () => {},
      readFile: () => '',
      readStdin: async () => null,
      executablePath: '/opt/devforge/devforge.mjs',
    });
    expect(code).toBe(EXIT_CODE.OK);
    const parsed = JSON.parse(stdout);
    expect(parsed.mcpServers.devforge).toEqual({
      command: 'node',
      args: ['/opt/devforge/devforge.mjs', 'mcp'],
    });
  });

  it('runs full stdio JSON-RPC session against bundled dist-cli/devforge.mjs mcp', () => {
    const binPath = resolve(process.cwd(), 'dist-cli/devforge.mjs');
    if (!existsSync(binPath)) return;

    const session = [
      JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26' } }),
      JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
      JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }),
      JSON.stringify({
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: { name: 'cron_parse', arguments: { input: '0 9 * * MON-FRI' } },
      }),
    ].join('\n') + '\n';

    const proc = spawnSync(process.execPath, [binPath, 'mcp'], {
      input: session,
      encoding: 'utf8',
    });
    expect(proc.status).toBe(0);
    expect(proc.stderr).toBe('');
    const lines = proc.stdout.trim().split('\n').map((l) => JSON.parse(l));
    expect(lines).toHaveLength(3); // notification produces no response
    expect(lines[0].id).toBe(1);
    expect(lines[1].id).toBe(2);
    expect(lines[1].result.tools.length).toBe(CLI_TOOLS.length);
    expect(lines[2].id).toBe(3);
    expect(lines[2].result.isError).toBe(false);
    expect(lines[2].result.structuredContent.data.normalized).toBe('0 9 * * MON-FRI');
  });
});
