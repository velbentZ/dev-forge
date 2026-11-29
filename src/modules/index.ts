import { ToolRegistry, type ToolPlugin } from '../core';
import { aiHelperPlugin } from './ai-helper';
import { encodingSecurityPlugins } from './encoding-security';
import { jsonWorkbenchPlugin } from './json-tools';
import { regexCronPlugins } from './regex-cron';
import { timeColorTextPlugins } from './time-color-text';

export const registeredPlugins: readonly ToolPlugin[] = [
  jsonWorkbenchPlugin,
  ...encodingSecurityPlugins,
  ...regexCronPlugins,
  ...timeColorTextPlugins,
  aiHelperPlugin,
];

export function createAppRegistry(
  plugins: readonly ToolPlugin[] = registeredPlugins,
): ToolRegistry {
  return new ToolRegistry().registerAll(plugins);
}
