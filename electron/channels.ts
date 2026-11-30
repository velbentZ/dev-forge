export type DesktopThemeSource = 'system' | 'light' | 'dark';
export type DesktopResolvedTheme = 'light' | 'dark';

export interface DesktopAppInfo {
  version: string;
  cliPath: string;
  isPackaged: boolean;
  platform: string;
  shortcut: string;
}

export const IPC_CHANNELS = {
  READ_CLIPBOARD: 'devforge:clipboard:read',
  WRITE_CLIPBOARD: 'devforge:clipboard:write',
  SET_THEME_SOURCE: 'devforge:theme:set-source',
  GET_NATIVE_THEME: 'devforge:theme:get-native',
  GET_APP_INFO: 'devforge:app:get-info',
  EVENT_SMART_CLIPBOARD: 'devforge:event:smart-clipboard',
  EVENT_OPEN_PALETTE: 'devforge:event:open-palette',
  EVENT_NAVIGATE_TOOL: 'devforge:event:navigate-tool',
  EVENT_NATIVE_THEME: 'devforge:event:native-theme',
  EVENT_SET_THEME_PREF: 'devforge:event:set-theme-pref',
} as const;

export interface DevForgeDesktopApi {
  readonly isDesktop: true;
  readonly platform: string;
  readonly shortcut: string;
  readClipboard: () => Promise<string>;
  writeClipboard: (text: string) => Promise<void>;
  setThemeSource: (source: DesktopThemeSource) => Promise<void>;
  getNativeTheme: () => Promise<DesktopResolvedTheme>;
  getAppInfo: () => Promise<DesktopAppInfo>;
  onSmartClipboard: (callback: (text: string) => void) => () => void;
  onOpenCommandPalette: (callback: () => void) => () => void;
  onNavigateTool: (callback: (toolId: string | null, payload?: string) => void) => () => void;
  onNativeThemeChanged: (callback: (theme: DesktopResolvedTheme) => void) => () => void;
  onThemePreferenceRequested: (callback: (pref: DesktopThemeSource) => void) => () => void;
}
