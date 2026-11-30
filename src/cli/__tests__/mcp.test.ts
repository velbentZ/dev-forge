// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { build } from 'esbuild';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CLI_TOOLS } from '../catalog';
import { createMcpSessionState, handleMcpMessage } from '../mcp/server';
import { runCli } from '../runner';
import { EXIT_CODE } from '../types';

const VALID_INIT_PARAMS = {
  protocolVersion: '2025-03-26',
  capabilities: {},
  clientInfo: { name: 'test-client', version: '1.0.0' },
};

describe('DevForge MCP Stdio Server (M9)', () => {
  let tempDir = '';
  let freshBundlePath = '';

  beforeAll(async () => {
    tempDir = mkdtempSync(join(tmpdir(), 'devforge-mcp-test-'));
    freshBundlePath = join(tempDir, 'devforge.mjs');
    await build({
      entryPoints: [resolve(process.cwd(), 'src/cli/index.ts')],
      outfile: freshBundlePath,
      bundle: true,
      platform: 'node',
      target: 'node18',
      format: 'esm',
    });
  });

  afterAll(() => {
    if (tempDir) rmSync(tempDir, { recursive: true, force: true });
  });

  it('enforces MCP lifecycle, validates initialize/id, and handles batches', async () => {
    const session = createMcpSessionState();

    // Reject tools/list before initialize
    const preInit = await handleMcpMessage(
      { jsonrpc: '2.0', id: 1, method: 'tools/list' },
      session,
    );
    expect(preInit).toMatchObject({ error: { code: -32002 } });

    // Reject incomplete initialize params
    const badInit = await handleMcpMessage(
      { jsonrpc: '2.0', id: 2, method: 'initialize', params: { protocolVersion: '2025-03-26' } },
      session,
    );
    expect(badInit).toMatchObject({ error: { code: -32602 } });

    // Reject non-string/number id
    const badId = await handleMcpMessage(
      { jsonrpc: '2.0', id: { bad: true }, method: 'ping' },
      session,
    );
    expect(badId).toMatchObject({ error: { code: -32600 } });

    // Valid initialize unlocks session
    const init = await handleMcpMessage(
      { jsonrpc: '2.0', id: 3, method: 'initialize', params: VALID_INIT_PARAMS },
      session,
    );
    expect(init).toMatchObject({
      jsonrpc: '2.0',
      id: 3,
      result: { protocolVersion: '2025-03-26', serverInfo: { name: 'devforge' } },
    });

    // Empty batch is Invalid Request
    const emptyBatch = await handleMcpMessage([], session);
    expect(emptyBatch).toMatchObject({ error: { code: -32600 } });

    // Valid JSON-RPC batch (notification + two requests -> array of two responses)
    const batch = await handleMcpMessage(
      [
        { jsonrpc: '2.0', method: 'notifications/initialized' },
        { jsonrpc: '2.0', id: 4, method: 'ping' },
        { jsonrpc: '2.0', id: 5, method: 'tools/list' },
      ],
      session,
    );
    expect(Array.isArray(batch)).toBe(true);
    if (Array.isArray(batch)) {
      expect(batch).toHaveLength(2);
      expect(batch[0]).toEqual({ jsonrpc: '2.0', id: 4, result: {} });
      expect('result' in batch[1]).toBe(true);
      if ('result' in batch[1]) {
        const tools = (batch[1].result as { tools: unknown[] }).tools;
        expect(tools).toHaveLength(CLI_TOOLS.length);
      }
    }
  });

  it('strictly validates MCP tool argument types without string coercion', async () => {
    const session = createMcpSessionState();
    session.initialized = true;

    const okCall = await handleMcpMessage(
      {
        jsonrpc: '2.0',
        id: 10,
        method: 'tools/call',
        params: { name: 'color_contrast', arguments: { fg: '#000000', bg: '#ffffff' } },
      },
      session,
    );
    expect(okCall && !Array.isArray(okCall) && 'result' in okCall).toBe(true);
    if (okCall && !Array.isArray(okCall) && 'result' in okCall) {
      const result = okCall.result as {
        isError: boolean;
        structuredContent: { ok: boolean; data: { contrast: { ratio: number } } };
      };
      expect(result.isError).toBe(false);
      expect(result.structuredContent.data.contrast.ratio).toBe(21);
    }

    // String passed to integer field must be rejected in MCP mode
    const badType = await handleMcpMessage(
      {
        jsonrpc: '2.0',
        id: 11,
        method: 'tools/call',
        params: { name: 'id_generate', arguments: { type: 'uuid-v7', count: '3' } },
      },
      session,
    );
    expect(badType && !Array.isArray(badType) && 'result' in badType).toBe(true);
    if (badType && !Array.isArray(badType) && 'result' in badType) {
      const res = badType.result as { isError: boolean; content: Array<{ text: string }> };
      expect(res.isError).toBe(true);
      expect(JSON.parse(res.content[0].text).error.code).toBe('INVALID_ARG');
    }

    // Non-object arguments rejected as -32602
    const nonObjArgs = await handleMcpMessage(
      {
        jsonrpc: '2.0',
        id: 12,
        method: 'tools/call',
        params: { name: 'json_format', arguments: 'not-an-object' },
      },
      session,
    );
    expect(nonObjArgs).toMatchObject({ error: { code: -32602 } });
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

  it('runs a full stdio JSON-RPC session (including batch) against a fresh CLI bundle', () => {
    const sessionInput =
      [
        JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'initialize',
          params: VALID_INIT_PARAMS,
        }),
        JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
        JSON.stringify([
          { jsonrpc: '2.0', id: 2, method: 'ping' },
          {
            jsonrpc: '2.0',
            id: 3,
            method: 'tools/call',
            params: { name: 'cron_parse', arguments: { input: '0 9 * * MON-FRI' } },
          },
        ]),
      ].join('\n') + '\n';

    const proc = spawnSync(process.execPath, [freshBundlePath, 'mcp'], {
      input: sessionInput,
      encoding: 'utf8',
    });
    expect(proc.status).toBe(0);
    expect(proc.stderr).toBe('');
    const lines = proc.stdout.trim().split('\n').map((l) => JSON.parse(l));
    expect(lines).toHaveLength(2);
    expect(lines[0].id).toBe(1);
    expect(Array.isArray(lines[1])).toBe(true);
    expect(lines[1][0]).toEqual({ jsonrpc: '2.0', id: 2, result: {} });
    expect(lines[1][1].result.isError).toBe(false);
    expect(lines[1][1].result.structuredContent.data.normalized).toBe('0 9 * * MON-FRI');
  });
});
