import { ToolRegistry, type ToolPlugin } from '../core';
import { encodingSecurityPlugins } from './encoding-security';
import { jsonWorkbenchPlugin } from './json-tools';
import { regexCronPlugins } from './regex-cron';

export const registeredPlugins: readonly ToolPlugin[] = [
  jsonWorkbenchPlugin,
  ...encodingSecurityPlugins,
  ...regexCronPlugins,
];

export function createAppRegistry(
  plugins: readonly ToolPlugin[] = registeredPlugins,
): ToolRegistry {
  return new ToolRegistry().registerAll(plugins);
}
