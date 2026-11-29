import { beforeEach, describe, expect, it } from 'vitest';
import {
  THEME_STORAGE_KEY,
  applyThemePreference,
  computeNextToggledTheme,
  getStoredThemePreference,
  resolveTheme,
} from '../theme';

describe('theme manager', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.head.innerHTML = '<meta name="color-scheme" content="light dark">';
  });

  it('defaults to system and syncs meta color-scheme', () => {
    expect(getStoredThemePreference()).toBe('system');
    applyThemePreference('dark');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(
      document
        .querySelector<HTMLMetaElement>('meta[name="color-scheme"]')
        ?.content,
    ).toBe('dark');

    applyThemePreference('system');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
    expect(
      document
        .querySelector<HTMLMetaElement>('meta[name="color-scheme"]')
        ?.content,
    ).toBe('light dark');
  });

  it('computes two-state toggle reverting to system when matching OS', () => {
    // OS is light, currently following system -> toggle pins dark
    expect(computeNextToggledTheme('system', 'light')).toBe('dark');
    // OS is light, currently pinned dark -> toggle reverts to system
    expect(computeNextToggledTheme('dark', 'light')).toBe('system');
    // OS changes to dark while pinned dark -> rendered is dark, toggle pins light
    expect(computeNextToggledTheme('dark', 'dark')).toBe('light');
    expect(resolveTheme('system', 'dark')).toBe('dark');
    expect(resolveTheme('light', 'dark')).toBe('light');
  });
});
