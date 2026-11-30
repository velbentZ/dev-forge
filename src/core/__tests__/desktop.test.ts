import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getDesktopApi,
  isDesktopMac,
  readClipboardText,
  syncDesktopThemeSource,
  writeClipboardText,
} from '../desktop';
import type { DevForgeDesktopApi } from '../../../electron/channels';

function makeMockDesktopApi(overrides: Partial<DevForgeDesktopApi> = {}): DevForgeDesktopApi {
  return {
    isDesktop: true,
    platform: 'darwin',
    shortcut: 'CommandOrControl+Shift+D',
    readClipboard: vi.fn(async () => 'from-native-clipboard'),
    writeClipboard: vi.fn(async () => {}),
    setThemeSource: vi.fn(async () => {}),
    getNativeTheme: vi.fn(async () => 'dark' as const),
    getAppInfo: vi.fn(async () => ({
      version: '2.0.0',
      cliPath: '/app/devforge.mjs',
      isPackaged: true,
      platform: 'darwin',
      shortcut: 'CommandOrControl+Shift+D',
    })),
    onSmartClipboard: vi.fn(() => () => {}),
    onOpenCommandPalette: vi.fn(() => () => {}),
    onNavigateTool: vi.fn(() => () => {}),
    onNativeThemeChanged: vi.fn(() => () => {}),
    onThemePreferenceRequested: vi.fn(() => () => {}),
    ...overrides,
  };
}

describe('desktop bridge (src/core/desktop.ts)', () => {
  afterEach(() => {
    delete window.devforgeDesktop;
  });

  it('gracefully returns null / false when running in a standard browser', () => {
    expect(getDesktopApi()).toBeNull();
    expect(isDesktopMac()).toBe(false);
  });

  it('delegates clipboard and theme calls to window.devforgeDesktop when present', async () => {
    const api = makeMockDesktopApi();
    window.devforgeDesktop = api;

    expect(getDesktopApi()).toBe(api);
    expect(isDesktopMac()).toBe(true);

    expect(await readClipboardText()).toBe('from-native-clipboard');
    await writeClipboardText('hello desktop');
    expect(api.writeClipboard).toHaveBeenCalledWith('hello desktop');

    syncDesktopThemeSource('dark');
    expect(api.setThemeSource).toHaveBeenCalledWith('dark');
  });
});
