import { CLI_TOOLS } from './catalog';
import type { CliToolDefinition } from './types';

function camelToKebab(str: string): string {
  return str.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
}

export function formatRootHelp(version: string): string {
  const lines: string[] = [
    `DevForge CLI v${version} — Local-first developer toolkit & AI-ready command runner`,
    '',
    'Usage:',
    '  devforge <command> [args...] [options]',
    '  devforge tools [--json] [<tool>] [--schema]',
    '  devforge mcp [--print-config]',
    '',
    'Global Options:',
    '  --json       Output structured JSON envelope { ok, tool, data | error }',
    '  --schema     Print JSON Schema descriptor for the selected tool',
    '  -f, --file   Read primary input from a file path',
    '  -h, --help   Show help for DevForge or a specific command',
    '  -v, --version Show CLI version',
    '',
    'Commands:',
  ];

  for (const tool of CLI_TOOLS) {
    const cmd = tool.command.join(' ').padEnd(18);
    lines.push(`  ${cmd} ${tool.description}`);
  }

  lines.push(
    '',
    'AI Agent Discovery:',
    '  devforge tools --json                 List all tools with JSON Schemas',
    '  devforge tools json_format --schema   Inspect one tool schema',
    '  devforge mcp                          Start built-in MCP stdio server',
  );

  return lines.join('\n');
}

export function formatToolHelp(tool: CliToolDefinition): string {
  const cmd = `devforge ${tool.command.join(' ')}`;
  const reqSet = new Set(tool.inputSchema.required ?? []);
  const lines: string[] = [
    `${cmd}  (${tool.id})`,
    '',
    tool.description,
    '',
    'Options:',
  ];

  for (const [key, prop] of Object.entries(tool.inputSchema.properties)) {
    const flag = `--${camelToKebab(key)}`;
    const reqTag = reqSet.has(key) ? ' (required)' : '';
    const enumTag = prop.enum ? ` [${prop.enum.join('|')}]` : '';
    const defTag = prop.default !== undefined ? ` (default: ${String(prop.default)})` : '';
    lines.push(`  ${flag.padEnd(20)} ${prop.description}${enumTag}${defTag}${reqTag}`);
  }

  if (tool.fileArgMap) {
    for (const [flagKey, target] of Object.entries(tool.fileArgMap)) {
      const flag = `--${camelToKebab(flagKey)} <path>`;
      lines.push(`  ${flag.padEnd(20)} Read UTF-8 content into '${target}' from file`);
    }
  }

  lines.push(
    `  ${'--json'.padEnd(20)} Output machine-readable JSON envelope`,
    `  ${'--schema'.padEnd(20)} Output JSON Schema for this tool`,
  );

  if (tool.examples.length > 0) {
    lines.push('', 'Examples:');
    for (const ex of tool.examples) {
      lines.push(`  ${ex}`);
    }
  }

  return lines.join('\n');
}
