import { createInterface } from 'node:readline';
import type { Readable, Writable } from 'node:stream';
import { validateMcpToolArgs } from '../argParser';
import { CLI_TOOLS, findToolById } from '../catalog';
import { CLI_VERSION } from '../runner';
import { EXIT_CODE, type ExitCode } from '../types';

const SUPPORTED_PROTOCOL_VERSIONS = ['2025-03-26', '2024-11-05'] as const;

type JsonRpcId = string | number | null;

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

export interface McpSessionState {
  initialized: boolean;
}

export function createMcpSessionState(): McpSessionState {
  return { initialized: false };
}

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

function negotiateProtocolVersion(requested: string): string {
  if ((SUPPORTED_PROTOCOL_VERSIONS as readonly string[]).includes(requested)) {
    return requested;
  }
  return SUPPORTED_PROTOCOL_VERSIONS[0];
}

function isValidRequestId(val: unknown): val is string | number {
  return typeof val === 'string' || (typeof val === 'number' && Number.isFinite(val));
}

async function handleSingleMcpMessage(
  message: unknown,
  session: McpSessionState,
): Promise<JsonRpcResponse | null> {
  if (!isRecord(message) || message.jsonrpc !== '2.0' || typeof message.method !== 'string') {
    const id = isRecord(message) && isValidRequestId(message.id) ? message.id : null;
    return makeError(id, -32600, 'Invalid Request');
  }

  const hasId = 'id' in message && message.id !== undefined;
  if (hasId && !isValidRequestId(message.id)) {
    return makeError(null, -32600, 'Invalid Request: id must be a string or finite number');
  }

  const id: JsonRpcId = hasId ? (message.id as string | number) : null;
  const method = message.method;

  // Notifications have no `id` and must not emit a response
  if (!hasId) {
    return null;
  }

  if (message.params !== undefined && !isRecord(message.params)) {
    return makeError(id, -32602, 'Invalid params: expected an object');
  }
  const params = isRecord(message.params) ? message.params : {};

  if (method === 'ping') {
    return { jsonrpc: '2.0', id, result: {} };
  }

  if (method === 'initialize') {
    const protocolVersion = params.protocolVersion;
    const capabilities = params.capabilities;
    const clientInfo = params.clientInfo;

    if (
      typeof protocolVersion !== 'string' ||
      !protocolVersion.trim() ||
      !isRecord(capabilities) ||
      !isRecord(clientInfo) ||
      typeof clientInfo.name !== 'string' ||
      !clientInfo.name.trim()
    ) {
      return makeError(
        id,
        -32602,
        'Invalid initialize params: protocolVersion, capabilities, and clientInfo.name are required',
      );
    }

    session.initialized = true;
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: negotiateProtocolVersion(protocolVersion),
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

  if (!session.initialized) {
    return makeError(id, -32002, 'Server not initialized: call initialize first');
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

    if (params.arguments !== undefined && !isRecord(params.arguments)) {
      return makeError(id, -32602, 'Invalid params: tool arguments must be a JSON object');
    }

    const rawArgs = isRecord(params.arguments) ? params.arguments : {};
    const validated = validateMcpToolArgs(tool, rawArgs);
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

export async function handleMcpMessage(
  payload: unknown,
  session: McpSessionState = { initialized: true },
): Promise<JsonRpcResponse | JsonRpcResponse[] | null> {
  try {
    if (Array.isArray(payload)) {
      if (payload.length === 0) {
        return makeError(null, -32600, 'Invalid Request: empty batch');
      }
      const responses: JsonRpcResponse[] = [];
      for (const item of payload) {
        const res = await handleSingleMcpMessage(item, session);
        if (res !== null) responses.push(res);
      }
      return responses.length > 0 ? responses : null;
    }

    return await handleSingleMcpMessage(payload, session);
  } catch (err) {
    return makeError(
      null,
      -32603,
      err instanceof Error ? err.message : 'Internal server error',
    );
  }
}

export async function startMcpStdioServer(
  input: Readable = process.stdin,
  output: Writable = process.stdout,
): Promise<ExitCode> {
  const session = createMcpSessionState();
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

    const response = await handleMcpMessage(parsed, session);
    if (response !== null) {
      output.write(`${JSON.stringify(response)}\n`);
    }
  }

  return EXIT_CODE.OK;
}
