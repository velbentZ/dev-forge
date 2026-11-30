import { parseToolArguments } from './argParser';
import {
  describeAllTools,
  describeTool,
  findToolByQuery,
  matchToolCommand,
} from './catalog';
import { formatRootHelp, formatToolHelp } from './help';
import { EXIT_CODE, type CliEnvelope, type ExitCode } from './types';

export const CLI_VERSION = '2.0.0';

export interface CliIo {
  stdout: (chunk: string) => void;
  stderr: (chunk: string) => void;
  readFile: (filePath: string) => string;
  readStdin: () => Promise<string | null>;
  startMcpServer?: () => Promise<ExitCode>;
  executablePath?: string;
}

function writeJson(io: CliIo, payload: CliEnvelope): void {
  io.stdout(`${JSON.stringify(payload, null, 2)}\n`);
}

function emitError(
  io: CliIo,
  jsonMode: boolean,
  tool: string,
  code: string,
  message: string,
  exitCode: ExitCode,
  details?: unknown,
): ExitCode {
  if (jsonMode) {
    writeJson(io, {
      ok: false,
      tool,
      error: details === undefined ? { code, message } : { code, message, details },
    });
  } else {
    io.stderr(`Error [${code}]: ${message}\n`);
  }
  return exitCode;
}

function emitHelp(io: CliIo, jsonMode: boolean, tool: string, helpText: string): ExitCode {
  if (jsonMode) {
    writeJson(io, { ok: true, tool, data: { help: helpText } });
  } else {
    io.stdout(`${helpText}\n`);
  }
  return EXIT_CODE.OK;
}

function handleToolsDiscovery(argv: readonly string[], io: CliIo, globalJson: boolean): ExitCode {
  const jsonMode = globalJson || argv.includes('--json');
  const schemaMode = argv.includes('--schema');
  const queryTokens = argv.filter(
    (t) => t !== '--json' && t !== '--schema' && t !== '--help' && t !== '-h',
  );

  if (queryTokens.length > 0) {
    const query = queryTokens.join(' ');
    const found = findToolByQuery(query);
    if (!found) {
      return emitError(
        io,
        jsonMode || schemaMode,
        'tools',
        'TOOL_NOT_FOUND',
        `未找到工具: ${query}`,
        EXIT_CODE.USAGE_ERROR,
      );
    }
    const descriptor = describeTool(found);
    if (jsonMode) {
      writeJson(io, { ok: true, tool: 'tools', data: descriptor });
    } else if (schemaMode) {
      io.stdout(`${JSON.stringify(descriptor, null, 2)}\n`);
    } else {
      io.stdout(`${formatToolHelp(found)}\n`);
    }
    return EXIT_CODE.OK;
  }

  const all = describeAllTools();
  if (jsonMode) {
    writeJson(io, {
      ok: true,
      tool: 'tools',
      data: { version: CLI_VERSION, count: all.length, tools: all },
    });
  } else if (schemaMode) {
    io.stdout(`${JSON.stringify(all, null, 2)}\n`);
  } else {
    const lines = all.map((t) => `${t.id.padEnd(18)} ${t.command.padEnd(26)} ${t.description}`);
    io.stdout(`${lines.join('\n')}\n`);
  }
  return EXIT_CODE.OK;
}

function formatMcpClientConfig(executablePath: string): Record<string, unknown> {
  return {
    mcpServers: {
      devforge: {
        command: 'node',
        args: [executablePath, 'mcp'],
      },
    },
  };
}

const MCP_ALLOWED_FLAGS = new Set(['--help', '-h', '--print-config', '--json']);

export async function runCli(argv: readonly string[], io: CliIo): Promise<ExitCode> {
  let globalJson = false;
  const cleaned: string[] = [];

  let idx = 0;
  while (idx < argv.length) {
    const token = argv[idx];
    if (token === '--json') {
      globalJson = true;
      idx += 1;
      continue;
    }
    break;
  }
  cleaned.push(...argv.slice(idx));

  if (cleaned.length === 0 || cleaned[0] === '--help' || cleaned[0] === '-h') {
    const jsonMode = globalJson || cleaned.includes('--json');
    return emitHelp(io, jsonMode, 'help', formatRootHelp(CLI_VERSION));
  }

  if (cleaned[0] === '--version' || cleaned[0] === '-v') {
    if (globalJson || cleaned.includes('--json')) {
      writeJson(io, { ok: true, tool: 'version', data: { version: CLI_VERSION } });
    } else {
      io.stdout(`${CLI_VERSION}\n`);
    }
    return EXIT_CODE.OK;
  }

  if (cleaned[0] === 'help') {
    const jsonMode = globalJson || cleaned.includes('--json');
    const target = cleaned.slice(1).filter((t) => t !== '--json');
    if (target.length === 0) {
      return emitHelp(io, jsonMode, 'help', formatRootHelp(CLI_VERSION));
    }
    const found = findToolByQuery(target.join(' '));
    if (!found) {
      return emitError(
        io,
        jsonMode,
        'help',
        'UNKNOWN_COMMAND',
        `未知命令: ${target.join(' ')}`,
        EXIT_CODE.USAGE_ERROR,
      );
    }
    return emitHelp(io, jsonMode, found.id, formatToolHelp(found));
  }

  if (cleaned[0] === 'tools') {
    return handleToolsDiscovery(cleaned.slice(1), io, globalJson);
  }

  if (cleaned[0] === 'mcp') {
    const rest = cleaned.slice(1);
    const jsonMode = globalJson || rest.includes('--json');
    for (const token of rest) {
      if (!MCP_ALLOWED_FLAGS.has(token)) {
        return emitError(
          io,
          jsonMode,
          'mcp',
          'UNKNOWN_FLAG',
          `mcp 子命令不支持参数: ${token}`,
          EXIT_CODE.USAGE_ERROR,
        );
      }
    }
    if (rest.includes('--help') || rest.includes('-h')) {
      const helpText = [
        'devforge mcp — Start DevForge built-in MCP stdio server',
        '',
        'Options:',
        '  --print-config   Print copy-pasteable MCP server JSON configuration',
        '  --json           Wrap --print-config or --help in JSON envelope',
        '  -h, --help       Show this help message',
      ].join('\n');
      return emitHelp(io, jsonMode, 'mcp', helpText);
    }
    if (rest.includes('--print-config')) {
      const cfg = formatMcpClientConfig(io.executablePath ?? 'dist-cli/devforge.mjs');
      if (jsonMode) {
        writeJson(io, { ok: true, tool: 'mcp', data: cfg });
      } else {
        io.stdout(`${JSON.stringify(cfg, null, 2)}\n`);
      }
      return EXIT_CODE.OK;
    }
    if (io.startMcpServer) {
      return io.startMcpServer();
    }
    return emitError(
      io,
      jsonMode,
      'mcp',
      'MCP_UNAVAILABLE',
      '当前运行环境未挂载 MCP stdio 服务入口',
      EXIT_CODE.TOOL_ERROR,
    );
  }

  const matched = matchToolCommand(cleaned);
  if (!matched) {
    const jsonFlagPresent = globalJson || cleaned.includes('--json');
    return emitError(
      io,
      jsonFlagPresent,
      'cli',
      'UNKNOWN_COMMAND',
      `未知命令: ${cleaned[0]}（运行 "devforge --help" 或 "devforge tools --json" 查看全部命令）`,
      EXIT_CODE.USAGE_ERROR,
    );
  }

  let parsed;
  try {
    parsed = await parseToolArguments(
      matched.tool,
      matched.rest,
      { readFile: io.readFile, readStdin: io.readStdin },
      globalJson,
    );
  } catch (err) {
    const jsonFlagPresent = globalJson || matched.rest.includes('--json');
    return emitError(
      io,
      jsonFlagPresent,
      matched.tool.id,
      'INPUT_READ_ERROR',
      err instanceof Error ? err.message : String(err),
      EXIT_CODE.TOOL_ERROR,
    );
  }

  if (!parsed.ok) {
    return emitError(
      io,
      parsed.jsonMode,
      matched.tool.id,
      parsed.code,
      parsed.message,
      EXIT_CODE.USAGE_ERROR,
    );
  }

  if (parsed.showSchema) {
    const descriptor = describeTool(matched.tool);
    if (parsed.jsonMode) {
      writeJson(io, { ok: true, tool: matched.tool.id, data: descriptor });
    } else {
      io.stdout(`${JSON.stringify(descriptor, null, 2)}\n`);
    }
    return EXIT_CODE.OK;
  }

  if (parsed.showHelp) {
    return emitHelp(io, parsed.jsonMode, matched.tool.id, formatToolHelp(matched.tool));
  }

  try {
    const result = await matched.tool.execute(parsed.args);
    if (!result.ok) {
      return emitError(
        io,
        parsed.jsonMode,
        matched.tool.id,
        result.error.code,
        result.error.message,
        EXIT_CODE.TOOL_ERROR,
        result.error.details,
      );
    }

    if (parsed.jsonMode) {
      writeJson(io, { ok: true, tool: matched.tool.id, data: result.data });
    } else {
      io.stdout(`${result.text}\n`);
    }
    return EXIT_CODE.OK;
  } catch (err) {
    return emitError(
      io,
      parsed.jsonMode,
      matched.tool.id,
      'UNEXPECTED_ERROR',
      err instanceof Error ? err.message : String(err),
      EXIT_CODE.TOOL_ERROR,
    );
  }
}
