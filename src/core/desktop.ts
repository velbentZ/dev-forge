import type {
  DesktopResolvedTheme,
  DesktopThemeSource,
  DevForgeDesktopApi,
} from '../../electron/channels';

declare global {
  interface Window {
    devforgeDesktop?: DevForgeDesktopApi;
  }
}

export function getDesktopApi(): DevForgeDesktopApi | null {
  if (typeof window === 'undefined') return null;
  const api = window.devforgeDesktop;
  return api && api.isDesktop === true ? api : null;
}

export function isDesktopMac(): boolean {
  const api = getDesktopApi();
  return Boolean(api && api.platform === 'darwin');
}

export async function readClipboardText(): Promise<string> {
  const api = getDesktopApi();
  if (api) {
    return api.readClipboard();
  }
  if (typeof navigator !== 'undefined' && navigator.clipboard?.readText) {
    return navigator.clipboard.readText();
  }
  throw new Error('Clipboard read API unavailable');
}

export async function writeClipboardText(text: string): Promise<void> {
  const api = getDesktopApi();
  if (api) {
    await api.writeClipboard(text);
    return;
  }
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  throw new Error('Clipboard write API unavailable');
}

export function syncDesktopThemeSource(source: DesktopThemeSource): void {
  const api = getDesktopApi();
  if (api) {
    void api.setThemeSource(source).catch(() => {});
  }
}

export function subscribeDesktopNativeTheme(
  callback: (theme: DesktopResolvedTheme) => void,
): () => void {
  const api = getDesktopApi();
  if (!api) return () => {};
  return api.onNativeThemeChanged(callback);
}
