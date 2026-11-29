import { ToolRegistry, type ToolPlugin } from '../core';
import { jsonWorkbenchPlugin } from './json-tools';

export const registeredPlugins: readonly ToolPlugin[] = [
  jsonWorkbenchPlugin,
];

export function createAppRegistry(
  plugins: readonly ToolPlugin[] = registeredPlugins,
): ToolRegistry {
  return new ToolRegistry().registerAll(plugins);
}
