export type JsonSchemaType = 'string' | 'number' | 'integer' | 'boolean' | 'array' | 'object';

export interface JsonSchemaProperty {
  type: JsonSchemaType;
  description: string;
  enum?: readonly (string | number | boolean)[];
  default?: string | number | boolean;
  minimum?: number;
  maximum?: number;
  items?: { type: JsonSchemaType; enum?: readonly string[] };
}

export interface JsonSchemaObject {
  type: 'object';
  properties: Record<string, JsonSchemaProperty>;
  required?: readonly string[];
  additionalProperties?: boolean;
}

export type CliCategory =
  | 'json'
  | 'encoding'
  | 'regex-cron'
  | 'time-color-text'
  | 'meta';

export const EXIT_CODE = {
  OK: 0,
  TOOL_ERROR: 1,
  USAGE_ERROR: 2,
} as const;

export type ExitCode = (typeof EXIT_CODE)[keyof typeof EXIT_CODE];

export interface CliToolError {
  code: string;
  message: string;
  details?: unknown;
}

export interface CliToolSuccess<T = unknown> {
  ok: true;
  tool: string;
  data: T;
}

export interface CliToolFailure {
  ok: false;
  tool: string;
  error: CliToolError;
}

export type CliEnvelope<T = unknown> = CliToolSuccess<T> | CliToolFailure;

export type ToolExecutionResult =
  | {
      ok: true;
      data: unknown;
      /** Human-readable plain-text output when `--json` is not passed */
      text: string;
    }
  | {
      ok: false;
      error: CliToolError;
    };

export interface CliToolDefinition {
  /** Stable snake_case identifier used by `--json` envelope and MCP `tools/call` */
  id: string;
  /** CLI command tokens, e.g. ['json', 'format'] or ['hash'] */
  command: readonly string[];
  category: CliCategory;
  description: string;
  /** Whether primary `input` can be supplied via positional arg, `--input`, `--file`, or stdin */
  acceptsInput?: boolean;
  /** Positional argument names in order when not using flags */
  positionalArgs?: readonly string[];
  /** Flags that accept file paths and inject their UTF-8 content into the mapped arg key */
  fileArgMap?: Readonly<Record<string, string>>;
  inputSchema: JsonSchemaObject;
  examples: readonly string[];
  execute: (args: Record<string, unknown>) => Promise<ToolExecutionResult> | ToolExecutionResult;
}

export interface ToolDescriptor {
  id: string;
  command: string;
  category: CliCategory;
  description: string;
  acceptsInput: boolean;
  inputSchema: JsonSchemaObject;
  examples: readonly string[];
}

export function okResult(data: unknown, text: string): ToolExecutionResult {
  return { ok: true, data, text };
}

export function errResult(
  code: string,
  message: string,
  details?: unknown,
): ToolExecutionResult {
  return {
    ok: false,
    error: details === undefined ? { code, message } : { code, message, details },
  };
}
