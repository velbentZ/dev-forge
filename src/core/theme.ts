import { getDesktopApi, subscribeDesktopNativeTheme, syncDesktopThemeSource } from './desktop';
import type { ResolvedTheme, ThemePreference } from './types';

export const THEME_STORAGE_KEY = 'devforge:color-scheme';

export function getStoredThemePreference(): ThemePreference {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'light' || raw === 'dark') {
      return raw;
    }
  } catch {
    // Storage access blocked; fall back to system preference
  }
  return 'system';
}

export function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined' || !window.matchMedia) {
    return 'light';
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

export function resolveTheme(
  preference: ThemePreference,
  systemTheme: ResolvedTheme,
): ResolvedTheme {
  return preference === 'system' ? systemTheme : preference;
}

/**
 * Sync <meta name="color-scheme"> and persist preference without throwing.
 * Returning to 'system' removes the stored override so OS changes resume taking effect.
 */
export function applyThemePreference(preference: ThemePreference): void {
  if (typeof document !== 'undefined') {
    let meta = document.querySelector<HTMLMetaElement>(
      'meta[name="color-scheme"]',
    );
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'color-scheme';
      document.head.appendChild(meta);
    }
    meta.content = preference === 'system' ? 'light dark' : preference;
  }

  try {
    if (preference === 'system') {
      window.localStorage.removeItem(THEME_STORAGE_KEY);
    } else {
      window.localStorage.setItem(THEME_STORAGE_KEY, preference);
    }
  } catch {
    // Apply theme in DOM even when localStorage cannot persist
  }

  syncDesktopThemeSource(preference);
}

/**
 * Two-state header toggle: selects the opposite of the currently rendered theme.
 * If the target matches the current system preference, returns 'system' to clear the override
 * rather than invisibly pinning the scheme.
 */
export function computeNextToggledTheme(
  currentPreference: ThemePreference,
  systemTheme: ResolvedTheme,
): ThemePreference {
  const rendered = resolveTheme(currentPreference, systemTheme);
  const target: ResolvedTheme = rendered === 'dark' ? 'light' : 'dark';
  return target === systemTheme ? 'system' : target;
}

export function subscribeThemeSync(callbacks: {
  onPreferenceChange: (pref: ThemePreference) => void;
  onSystemThemeChange: (systemTheme: ResolvedTheme) => void;
}): () => void {
  const handleStorage = (event: StorageEvent) => {
    if (event.key !== THEME_STORAGE_KEY && event.key !== null) return;
    const pref = getStoredThemePreference();
    applyThemePreference(pref);
    callbacks.onPreferenceChange(pref);
  };

  window.addEventListener('storage', handleStorage);

  const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
  const handleMedia = (event: MediaQueryListEvent) => {
    // In Electron, overriding nativeTheme.themeSource mutates Chromium's prefers-color-scheme;
    // ignore forced mutations so toggling back to the real OS theme restores 'system'.
    if (getDesktopApi() && getStoredThemePreference() !== 'system') return;
    // IMPORTANT: Never retroactively delete a stored override on OS scheme change.
    callbacks.onSystemThemeChange(event.matches ? 'dark' : 'light');
  };

  if (typeof mediaQuery.addEventListener === 'function') {
    mediaQuery.addEventListener('change', handleMedia);
  }

  const unsubDesktop = subscribeDesktopNativeTheme((resolved) => {
    callbacks.onSystemThemeChange(resolved);
  });

  return () => {
    window.removeEventListener('storage', handleStorage);
    if (typeof mediaQuery.removeEventListener === 'function') {
      mediaQuery.removeEventListener('change', handleMedia);
    }
    unsubDesktop();
  };
}
