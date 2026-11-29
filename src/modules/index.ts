import { ToolRegistry, type ToolPlugin } from '../core';
import { encodingSecurityPlugins } from './encoding-security';
import { jsonWorkbenchPlugin } from './json-tools';

export const registeredPlugins: readonly ToolPlugin[] = [
  jsonWorkbenchPlugin,
  ...encodingSecurityPlugins,
];

export function createAppRegistry(
  plugins: readonly ToolPlugin[] = registeredPlugins,
): ToolRegistry {
  return new ToolRegistry().registerAll(plugins);
}
