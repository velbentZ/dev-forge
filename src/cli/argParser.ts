import type { CliToolDefinition, JsonSchemaProperty } from './types';

export interface ParsedToolInvocation {
  ok: true;
  args: Record<string, unknown>;
  jsonMode: boolean;
  showHelp: boolean;
  showSchema: boolean;
}

export interface ParseInvocationError {
  ok: false;
  code: string;
  message: string;
  jsonMode: boolean;
}

export type ParseToolResult = ParsedToolInvocation | ParseInvocationError;

export interface ParseOptions {
  readFile: (filePath: string) => string;
  readStdin: () => Promise<string | null>;
}

function kebabToCamel(flag: string): string {
  return flag.replace(/-([a-z0-9])/gi, (_, ch: string) => ch.toUpperCase());
}

function isNegativeNumber(token: string): boolean {
  return /^-\d+(?:\.\d+)?$/.test(token);
}

function isFlagLikeToken(token: string): boolean {
  if (token === '--') return true;
  if (token.startsWith('--') && token.length > 2) return true;
  if (token.startsWith('-') && token.length > 1 && !isNegativeNumber(token)) return true;
  return false;
}

function coerceCliValue(
  key: string,
  raw: string | boolean,
  prop: JsonSchemaProperty,
): { ok: true; value: unknown } | { ok: false; message: string } {
  if (prop.type === 'boolean') {
    if (typeof raw === 'boolean') return { ok: true, value: raw };
    const norm = raw.trim().toLowerCase();
    if (norm === 'true' || norm === '1' || norm === 'yes') return { ok: true, value: true };
    if (norm === 'false' || norm === '0' || norm === 'no') return { ok: true, value: false };
    return { ok: false, message: `参数 --${key} 需要布尔值 (true/false)，收到 "${raw}"` };
  }

  if (prop.type === 'integer' || prop.type === 'number') {
    if (typeof raw === 'boolean') {
      return { ok: false, message: `参数 --${key} 需要数值` };
    }
    const num = Number(raw);
    if (!Number.isFinite(num) || (prop.type === 'integer' && !Number.isInteger(num))) {
      return {
        ok: false,
        message: `参数 --${key} 需要${prop.type === 'integer' ? '整数' : '数字'}，收到 "${raw}"`,
      };
    }
    if (prop.minimum !== undefined && num < prop.minimum) {
      return { ok: false, message: `参数 --${key} 不能小于 ${prop.minimum}` };
    }
    if (prop.maximum !== undefined && num > prop.maximum) {
      return { ok: false, message: `参数 --${key} 不能大于 ${prop.maximum}` };
    }
    return { ok: true, value: num };
  }

  const str = String(raw);
  if (prop.enum && !prop.enum.includes(str)) {
    return {
      ok: false,
      message: `参数 --${key} 必须是 [${prop.enum.join(', ')}] 之一，收到 "${str}"`,
    };
  }
  return { ok: true, value: str };
}

export function validateToolArgs(
  tool: CliToolDefinition,
  rawArgs: Record<string, unknown>,
): { ok: true; args: Record<string, unknown> } | { ok: false; code: string; message: string } {
  const { properties, required = [] } = tool.inputSchema;
  const out: Record<string, unknown> = {};

  for (const [key, val] of Object.entries(rawArgs)) {
    const prop = properties[key];
    if (!prop) {
      return { ok: false, code: 'UNKNOWN_ARG', message: `未知参数: ${key}` };
    }
    if (val === undefined) continue;
    if (typeof val !== 'string' && typeof val !== 'boolean' && typeof val !== 'number') {
      return { ok: false, code: 'INVALID_ARG', message: `参数 ${key} 类型无效` };
    }
    const coerced = coerceCliValue(key, typeof val === 'number' ? String(val) : val, prop);
    if (!coerced.ok) {
      return { ok: false, code: 'INVALID_ARG', message: coerced.message };
    }
    out[key] = coerced.value;
  }

  for (const [key, prop] of Object.entries(properties)) {
    if (out[key] === undefined && prop.default !== undefined) {
      out[key] = prop.default;
    }
  }

  for (const req of required) {
    if (out[req] === undefined) {
      return { ok: false, code: 'MISSING_ARG', message: `缺少必需参数: ${req}` };
    }
  }

  return { ok: true, args: out };
}

/**
 * Strict JSON Schema validation for MCP `tools/call` — no implicit string-to-number/boolean coercion.
 */
export function validateMcpToolArgs(
  tool: CliToolDefinition,
  rawArgs: Record<string, unknown>,
): { ok: true; args: Record<string, unknown> } | { ok: false; code: string; message: string } {
  const { properties, required = [] } = tool.inputSchema;
  const out: Record<string, unknown> = {};

  for (const [key, val] of Object.entries(rawArgs)) {
    const prop = properties[key];
    if (!prop) {
      return { ok: false, code: 'UNKNOWN_ARG', message: `Unknown argument: ${key}` };
    }
    if (val === undefined) continue;

    if (prop.type === 'string') {
      if (typeof val !== 'string') {
        return { ok: false, code: 'INVALID_ARG', message: `Argument '${key}' must be a string` };
      }
      if (prop.enum && !prop.enum.includes(val)) {
        return {
          ok: false,
          code: 'INVALID_ARG',
          message: `Argument '${key}' must be one of [${prop.enum.join(', ')}]`,
        };
      }
      out[key] = val;
      continue;
    }

    if (prop.type === 'boolean') {
      if (typeof val !== 'boolean') {
        return { ok: false, code: 'INVALID_ARG', message: `Argument '${key}' must be a boolean` };
      }
      out[key] = val;
      continue;
    }

    if (prop.type === 'integer' || prop.type === 'number') {
      if (
        typeof val !== 'number' ||
        !Number.isFinite(val) ||
        (prop.type === 'integer' && !Number.isInteger(val))
      ) {
        return {
          ok: false,
          code: 'INVALID_ARG',
          message: `Argument '${key}' must be a valid ${prop.type}`,
        };
      }
      if (prop.minimum !== undefined && val < prop.minimum) {
        return { ok: false, code: 'INVALID_ARG', message: `Argument '${key}' must be >= ${prop.minimum}` };
      }
      if (prop.maximum !== undefined && val > prop.maximum) {
        return { ok: false, code: 'INVALID_ARG', message: `Argument '${key}' must be <= ${prop.maximum}` };
      }
      out[key] = val;
      continue;
    }

    return { ok: false, code: 'INVALID_ARG', message: `Unsupported schema type for '${key}'` };
  }

  for (const [key, prop] of Object.entries(properties)) {
    if (out[key] === undefined && prop.default !== undefined) {
      out[key] = prop.default;
    }
  }

  for (const req of required) {
    if (out[req] === undefined) {
      return { ok: false, code: 'MISSING_ARG', message: `Missing required argument: ${req}` };
    }
  }

  return { ok: true, args: out };
}

function hasFlagBeforeDoubleDash(tokens: readonly string[], flag: string): boolean {
  for (const token of tokens) {
    if (token === '--') break;
    if (token === flag) return true;
  }
  return false;
}

export async function parseToolArguments(
  tool: CliToolDefinition,
  tokens: readonly string[],
  options: ParseOptions,
  inheritedJsonMode: boolean,
): Promise<ParseToolResult> {
  let jsonMode = inheritedJsonMode || hasFlagBeforeDoubleDash(tokens, '--json');
  let showHelp = false;
  let showSchema = false;

  const { properties } = tool.inputSchema;
  const fileMap = tool.fileArgMap ?? {};
  const rawArgs: Record<string, unknown> = {};
  const positionals: string[] = [];
  let endOfFlags = false;

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (endOfFlags) {
      positionals.push(token);
      continue;
    }
    if (token === '--') {
      endOfFlags = true;
      continue;
    }
    if (token === '--json') {
      jsonMode = true;
      continue;
    }
    if (token === '--help' || token === '-h') {
      showHelp = true;
      continue;
    }
    if (token === '--schema') {
      showSchema = true;
      continue;
    }
    if (token === '-f' || token === '-i') {
      const targetKey = token === '-f' ? fileMap.file : 'input';
      if (!targetKey) {
        return { ok: false, code: 'UNKNOWN_FLAG', message: `不支持的选项: ${token}`, jsonMode };
      }
      const next = tokens[i + 1];
      if (next === undefined || isFlagLikeToken(next)) {
        return {
          ok: false,
          code: 'MISSING_FLAG_VALUE',
          message: `选项 ${token} 缺少参数值（以 '-' 开头的值请使用 --${targetKey}=... 或 -- 传入）`,
          jsonMode,
        };
      }
      i += 1;
      if (token === '-f') {
        try {
          rawArgs[targetKey] = options.readFile(next);
        } catch (err) {
          return {
            ok: false,
            code: 'FILE_READ_ERROR',
            message: `读取文件失败 (${next}): ${err instanceof Error ? err.message : String(err)}`,
            jsonMode,
          };
        }
      } else {
        rawArgs[targetKey] = next;
      }
      continue;
    }

    if (token.startsWith('--') && token.length > 2) {
      const eqIdx = token.indexOf('=');
      const rawFlag = eqIdx >= 0 ? token.slice(2, eqIdx) : token.slice(2);
      const inlineValue = eqIdx >= 0 ? token.slice(eqIdx + 1) : undefined;

      if (rawFlag.startsWith('no-') && inlineValue === undefined) {
        const key = kebabToCamel(rawFlag.slice(3));
        const prop = properties[key];
        if (prop && prop.type === 'boolean') {
          rawArgs[key] = false;
          continue;
        }
      }

      const key = kebabToCamel(rawFlag);
      if (fileMap[key]) {
        const filePath = inlineValue ?? tokens[i + 1];
        if (filePath === undefined || (inlineValue === undefined && isFlagLikeToken(filePath))) {
          return {
            ok: false,
            code: 'MISSING_FLAG_VALUE',
            message: `选项 --${rawFlag} 缺少文件路径`,
            jsonMode,
          };
        }
        if (inlineValue === undefined) i += 1;
        try {
          rawArgs[fileMap[key]] = options.readFile(filePath);
        } catch (err) {
          return {
            ok: false,
            code: 'FILE_READ_ERROR',
            message: `读取文件失败 (${filePath}): ${err instanceof Error ? err.message : String(err)}`,
            jsonMode,
          };
        }
        continue;
      }

      const prop = properties[key];
      if (!prop) {
        return { ok: false, code: 'UNKNOWN_FLAG', message: `未知选项: --${rawFlag}`, jsonMode };
      }

      if (prop.type === 'boolean') {
        if (inlineValue !== undefined) {
          const coerced = coerceCliValue(key, inlineValue, prop);
          if (!coerced.ok) return { ok: false, code: 'INVALID_FLAG_VALUE', message: coerced.message, jsonMode };
          rawArgs[key] = coerced.value;
        } else {
          rawArgs[key] = true;
        }
        continue;
      }

      const val = inlineValue ?? tokens[i + 1];
      if (val === undefined || (inlineValue === undefined && isFlagLikeToken(val))) {
        return {
          ok: false,
          code: 'MISSING_FLAG_VALUE',
          message: `选项 --${rawFlag} 缺少参数值（以 '-' 开头的值请使用 --${rawFlag}=... 传入）`,
          jsonMode,
        };
      }
      if (inlineValue === undefined) i += 1;
      rawArgs[key] = val;
      continue;
    }

    if (token.startsWith('-') && token.length > 1 && !isNegativeNumber(token)) {
      return { ok: false, code: 'UNKNOWN_FLAG', message: `未知选项: ${token}`, jsonMode };
    }

    positionals.push(token);
  }

  if (showHelp || showSchema) {
    return { ok: true, args: rawArgs, jsonMode, showHelp, showSchema };
  }

  const slots = tool.positionalArgs ?? [];
  let posIdx = 0;
  for (const slot of slots) {
    if (rawArgs[slot] === undefined && posIdx < positionals.length) {
      rawArgs[slot] = positionals[posIdx++];
    }
  }
  if (posIdx < positionals.length) {
    return {
      ok: false,
      code: 'EXTRA_POSITIONAL',
      message: `多余的位置参数: ${positionals.slice(posIdx).join(' ')}`,
      jsonMode,
    };
  }

  if (tool.acceptsInput && rawArgs.input === undefined) {
    const stdinText = await options.readStdin();
    if (stdinText !== null) {
      rawArgs.input = stdinText;
    }
  }

  const validated = validateToolArgs(tool, rawArgs);
  if (!validated.ok) {
    return { ok: false, code: validated.code, message: validated.message, jsonMode };
  }

  return { ok: true, args: validated.args, jsonMode, showHelp: false, showSchema: false };
}
