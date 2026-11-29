const FAVORITES_KEY = 'devforge:favorites';
const RECENTS_KEY = 'devforge:recents';
const SIDEBAR_KEY = 'devforge:sidebar-collapsed';

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota or disabled storage errors
  }
}

export function getFavorites(): string[] {
  const data = readJson<unknown>(FAVORITES_KEY, []);
  if (!Array.isArray(data)) return [];
  return data.filter((item): item is string => typeof item === 'string');
}

export function toggleFavorite(toolId: string): string[] {
  const current = getFavorites();
  const exists = current.includes(toolId);
  const next = exists
    ? current.filter((id) => id !== toolId)
    : [toolId, ...current];
  writeJson(FAVORITES_KEY, next);
  return next;
}

export function getRecentTools(): string[] {
  const data = readJson<unknown>(RECENTS_KEY, []);
  if (!Array.isArray(data)) return [];
  return data.filter((item): item is string => typeof item === 'string');
}

export function recordRecentTool(toolId: string, maxItems = 6): string[] {
  const current = getRecentTools().filter((id) => id !== toolId);
  const next = [toolId, ...current].slice(0, maxItems);
  writeJson(RECENTS_KEY, next);
  return next;
}

export function getSidebarCollapsed(): boolean {
  return readJson<boolean>(SIDEBAR_KEY, false) === true;
}

export function setSidebarCollapsed(collapsed: boolean): void {
  writeJson(SIDEBAR_KEY, collapsed);
}
