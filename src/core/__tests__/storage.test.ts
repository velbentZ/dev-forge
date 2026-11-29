import { beforeEach, describe, expect, it } from 'vitest';
import {
  getFavorites,
  getRecentTools,
  getSidebarCollapsed,
  recordRecentTool,
  setSidebarCollapsed,
  toggleFavorite,
} from '../storage';

describe('storage persistence', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('toggles favorites and persists to localStorage', () => {
    expect(getFavorites()).toEqual([]);
    expect(toggleFavorite('json-workbench')).toEqual(['json-workbench']);
    expect(toggleFavorite('jwt-inspector')).toEqual([
      'jwt-inspector',
      'json-workbench',
    ]);
    expect(getFavorites()).toEqual(['jwt-inspector', 'json-workbench']);
    expect(toggleFavorite('json-workbench')).toEqual(['jwt-inspector']);
  });

  it('records recent tools deduplicated and capped', () => {
    recordRecentTool('a', 3);
    recordRecentTool('b', 3);
    recordRecentTool('c', 3);
    recordRecentTool('d', 3);
    expect(getRecentTools()).toEqual(['d', 'c', 'b']);

    recordRecentTool('b', 3);
    expect(getRecentTools()).toEqual(['b', 'd', 'c']);
  });

  it('persists sidebar collapsed preference', () => {
    expect(getSidebarCollapsed()).toBe(false);
    setSidebarCollapsed(true);
    expect(getSidebarCollapsed()).toBe(true);
  });
});
