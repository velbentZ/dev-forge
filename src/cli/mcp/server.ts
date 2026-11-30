import { createInterface } from 'node:readline';
import type { Readable, Writable } from 'node:stream';
import { validateToolArgs } from '../argParser';
import { CLI_TOOLS, findToolById } from '../catalog';
import { CLI_VERSION } from '../runner';
import { EXIT_CODE, type ExitCode } from '../types';

const SUPPORTED_PROTOCOL_VERSIONS = ['2025-03-26', '2024-11-05'] as const;

type JsonRpcId = string | number | null;

export interface JsonRpcRequest {
  jsonrpc: '2.0';
  id?: JsonRpcId;
  method: string;
  params?: Record<string, unknown>;
}

export interface JsonRpcSuccess {
  jsonrpc: '2.0';
  id: JsonRpcId;
  result: unknown;
}

export interface JsonRpcErrorResponse {
  jsonrpc: '2.0';
  id: JsonRpcId;
  error: {
    code: number;
    message: string;
    data?: unknown;
  };
}

export type JsonRpcResponse = JsonRpcSuccess | JsonRpcErrorResponse;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function makeError(
  id: JsonRpcId,
  code: number,
  message: string,
  data?: unknown,
): JsonRpcErrorResponse {
  return {
    jsonrpc: '2.0',
    id,
    error: data === undefined ? { code, message } : { code, message, data },
  };
}

function negotiateProtocolVersion(requested: unknown): string {
  if (
    typeof requested === 'string' &&
    (SUPPORTED_PROTOCOL_VERSIONS as readonly string[]).includes(requested)
  ) {
    return requested;
  }
  return SUPPORTED_PROTOCOL_VERSIONS[0];
}

export async function handleMcpMessage(
  message: unknown,
): Promise<JsonRpcResponse | null> {
  if (!isRecord(message) || message.jsonrpc !== '2.0' || typeof message.method !== 'string') {
    const id =
      isRecord(message) &&
      (typeof message.id === 'string' || typeof message.id === 'number')
        ? message.id
        : null;
    return makeError(id, -32600, 'Invalid Request');
  }

  const hasId = 'id' in message && message.id !== undefined;
  const id: JsonRpcId =
    typeof message.id === 'string' || typeof message.id === 'number'
      ? message.id
      : null;
  const method = message.method;
  const params = isRecord(message.params) ? message.params : {};

  // JSON-RPC notifications (no `id`) must not produce a response
  if (!hasId) {
    return null;
  }

  if (method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: negotiateProtocolVersion(params.protocolVersion),
        capabilities: {
          tools: { listChanged: false },
        },
        serverInfo: {
          name: 'devforge',
          version: CLI_VERSION,
        },
      },
    };
  }

  if (method === 'ping') {
    return { jsonrpc: '2.0', id, result: {} };
  }

  if (method === 'tools/list') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        tools: CLI_TOOLS.map((tool) => ({
          name: tool.id,
          description: tool.description,
          inputSchema: tool.inputSchema,
        })),
      },
    };
  }

  if (method === 'tools/call') {
    const toolName = typeof params.name === 'string' ? params.name : '';
    const tool = findToolById(toolName);
    if (!tool) {
      return makeError(id, -32602, `Unknown tool: ${toolName}`);
    }

    const rawArgs = isRecord(params.arguments) ? params.arguments : {};
    const validated = validateToolArgs(tool, rawArgs);
    if (!validated.ok) {
      const payload = {
        ok: false,
        tool: tool.id,
        error: { code: validated.code, message: validated.message },
      };
      return {
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
          isError: true,
        },
      };
    }

    try {
      const outcome = await tool.execute(validated.args);
      if (!outcome.ok) {
        const payload = { ok: false, tool: tool.id, error: outcome.error };
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
            isError: true,
          },
        };
      }
      const payload = { ok: true, tool: tool.id, data: outcome.data };
      return {
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
          structuredContent: payload,
          isError: false,
        },
      };
    } catch (err) {
      const payload = {
        ok: false,
        tool: tool.id,
        error: {
          code: 'UNEXPECTED_ERROR',
          message: err instanceof Error ? err.message : String(err),
        },
      };
      return {
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
          isError: true,
        },
      };
    }
  }

  return makeError(id, -32601, `Method not found: ${method}`);
}

export async function startMcpStdioServer(
  input: Readable = process.stdin,
  output: Writable = process.stdout,
): Promise<ExitCode> {
  const rl = createInterface({ input, crlfDelay: Infinity });

  for await (const rawLine of rl) {
    const line = rawLine.trim();
    if (!line) continue;

    let parsed: unknown;
    try {
      parsed = JSON.parse(line);
    } catch {
      output.write(`${JSON.stringify(makeError(null, -32700, 'Parse error'))}\n`);
      continue;
    }

    const response = await handleMcpMessage(parsed);
    if (response !== null) {
      output.write(`${JSON.stringify(response)}\n`);
    }
  }

  return EXIT_CODE.OK;
}
