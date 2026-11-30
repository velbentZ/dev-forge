import { encodingCliTools } from './handlers/encodingHandlers';
import { jsonCliTools } from './handlers/jsonHandlers';
import { regexCronCliTools } from './handlers/regexCronHandlers';
import { securityCliTools } from './handlers/securityHandlers';
import { timeColorTextCliTools } from './handlers/timeColorTextHandlers';
import type { CliToolDefinition, ToolDescriptor } from './types';

export const CLI_TOOLS: readonly CliToolDefinition[] = [
  ...jsonCliTools,
  ...encodingCliTools,
  ...securityCliTools,
  ...regexCronCliTools,
  ...timeColorTextCliTools,
];

const TOOL_BY_ID = new Map<string, CliToolDefinition>(
  CLI_TOOLS.map((tool) => [tool.id, tool]),
);

export function findToolById(id: string): CliToolDefinition | undefined {
  return TOOL_BY_ID.get(id);
}

export function findToolByQuery(query: string): CliToolDefinition | undefined {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return undefined;
  const byId = TOOL_BY_ID.get(normalized);
  if (byId) return byId;
  const tokens = normalized.split(/[\s:._-]+/).filter(Boolean);
  return CLI_TOOLS.find(
    (tool) =>
      tool.command.join(' ') === normalized ||
      tool.command.join('_') === normalized ||
      (tokens.length === tool.command.length &&
        tool.command.every((part, idx) => part === tokens[idx])),
  );
}

/**
 * Longest-prefix match of leading CLI argv tokens against registered commands.
 */
export function matchToolCommand(
  tokens: readonly string[],
): { tool: CliToolDefinition; rest: string[] } | null {
  let best: { tool: CliToolDefinition; len: number } | null = null;
  for (const tool of CLI_TOOLS) {
    const len = tool.command.length;
    if (tokens.length < len) continue;
    let matched = true;
    for (let i = 0; i < len; i += 1) {
      if (tokens[i] !== tool.command[i]) {
        matched = false;
        break;
      }
    }
    if (matched && (!best || len > best.len)) {
      best = { tool, len };
    }
  }
  if (!best) return null;
  return { tool: best.tool, rest: tokens.slice(best.len) };
}

export function describeTool(tool: CliToolDefinition): ToolDescriptor {
  return {
    id: tool.id,
    command: `devforge ${tool.command.join(' ')}`,
    category: tool.category,
    description: tool.description,
    acceptsInput: Boolean(tool.acceptsInput),
    inputSchema: tool.inputSchema,
    examples: tool.examples,
  };
}

export function describeAllTools(): ToolDescriptor[] {
  return CLI_TOOLS.map(describeTool);
}
