import { contextBridge, ipcRenderer } from 'electron';
import {
  IPC_CHANNELS,
  type DesktopAppInfo,
  type DesktopResolvedTheme,
  type DesktopThemeSource,
  type DevForgeDesktopApi,
} from './channels';

const GLOBAL_SHORTCUT = 'CommandOrControl+Shift+D';

function subscribe<T extends unknown[]>(
  channel: string,
  listener: (...args: T) => void,
): () => void {
  const wrapped = (_event: Electron.IpcRendererEvent, ...args: unknown[]) => {
    listener(...(args as T));
  };
  ipcRenderer.on(channel, wrapped);
  return () => {
    ipcRenderer.removeListener(channel, wrapped);
  };
}

const desktopApi: DevForgeDesktopApi = {
  isDesktop: true,
  platform: process.platform,
  shortcut: GLOBAL_SHORTCUT,
  readClipboard: () => ipcRenderer.invoke(IPC_CHANNELS.READ_CLIPBOARD) as Promise<string>,
  writeClipboard: (text: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.WRITE_CLIPBOARD, String(text)) as Promise<void>,
  setThemeSource: (source: DesktopThemeSource) =>
    ipcRenderer.invoke(IPC_CHANNELS.SET_THEME_SOURCE, source) as Promise<void>,
  getNativeTheme: () =>
    ipcRenderer.invoke(IPC_CHANNELS.GET_NATIVE_THEME) as Promise<DesktopResolvedTheme>,
  getAppInfo: () =>
    ipcRenderer.invoke(IPC_CHANNELS.GET_APP_INFO) as Promise<DesktopAppInfo>,
  onSmartClipboard: (callback) =>
    subscribe<[string]>(IPC_CHANNELS.EVENT_SMART_CLIPBOARD, callback),
  onOpenCommandPalette: (callback) =>
    subscribe<[]>(IPC_CHANNELS.EVENT_OPEN_PALETTE, callback),
  onNavigateTool: (callback) =>
    subscribe<[string | null, string?]>(IPC_CHANNELS.EVENT_NAVIGATE_TOOL, callback),
  onNativeThemeChanged: (callback) =>
    subscribe<[DesktopResolvedTheme]>(IPC_CHANNELS.EVENT_NATIVE_THEME, callback),
  onThemePreferenceRequested: (callback) =>
    subscribe<[DesktopThemeSource]>(IPC_CHANNELS.EVENT_SET_THEME_PREF, callback),
};

contextBridge.exposeInMainWorld('devforgeDesktop', desktopApi);
