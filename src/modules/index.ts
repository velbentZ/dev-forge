import { ToolRegistry, type ToolPlugin } from '../core';

export const registeredPlugins: readonly ToolPlugin[] = [];

export function createAppRegistry(
  plugins: readonly ToolPlugin[] = registeredPlugins,
): ToolRegistry {
  return new ToolRegistry().registerAll(plugins);
}
