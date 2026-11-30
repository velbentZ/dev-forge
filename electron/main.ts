import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  app,
  BrowserWindow,
  clipboard,
  globalShortcut,
  ipcMain,
  nativeTheme,
  screen,
  shell,
  type IpcMainInvokeEvent,
  type Tray,
} from 'electron';
import {
  IPC_CHANNELS,
  type DesktopAppInfo,
  type DesktopResolvedTheme,
  type DesktopThemeSource,
} from './channels';
import { installApplicationMenu } from './menu';
import { createAppTray } from './tray';
import { loadWindowState, saveWindowState } from './windowState';

const GLOBAL_SHORTCUT = 'CommandOrControl+Shift+D';

let mainWindow: BrowserWindow | null = null;
let appTray: Tray | null = null;
let isQuitting = false;

function getResolvedNativeTheme(): DesktopResolvedTheme {
  return nativeTheme.shouldUseDarkColors ? 'dark' : 'light';
}

function getBundledCliPath(): string {
  if (app.isPackaged) {
    const packagedPath = join(process.resourcesPath, 'cli', 'devforge.mjs');
    if (existsSync(packagedPath)) return packagedPath;
  }
  return join(app.getAppPath(), 'dist-cli', 'devforge.mjs');
}

function getEntryIndexFileUrl(): URL {
  return pathToFileURL(join(app.getAppPath(), 'dist', 'index.html'));
}

function getAllowedDevOrigin(): string | null {
  const devUrl = process.env.DEVFORGE_DEV_URL;
  if (!devUrl) return null;
  try {
    return new URL(devUrl).origin;
  } catch {
    return null;
  }
}

export function isAllowedAppUrl(rawUrl: string): boolean {
  try {
    const target = new URL(rawUrl);
    const devOrigin = getAllowedDevOrigin();
    if (devOrigin) {
      return target.origin === devOrigin;
    }
    const entry = getEntryIndexFileUrl();
    return target.protocol === 'file:' && target.pathname === entry.pathname;
  } catch {
    return false;
  }
}

function isAllowedExternalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function assertTrustedSender(event: IpcMainInvokeEvent): void {
  const frame = event.senderFrame;
  const expectedMainFrame = mainWindow && !mainWindow.isDestroyed()
    ? mainWindow.webContents.mainFrame
    : null;
  if (!frame || !expectedMainFrame || frame !== expectedMainFrame || !isAllowedAppUrl(frame.url)) {
    throw new Error('Unauthorized IPC sender');
  }
}

function showAndFocusWindow(): BrowserWindow {
  if (!mainWindow || mainWindow.isDestroyed()) {
    mainWindow = createMainWindow();
  }
  if (mainWindow.isMinimized()) {
    mainWindow.restore();
  }
  mainWindow.show();
  mainWindow.focus();
  if (process.platform === 'darwin') {
    app.focus({ steal: true });
  }
  return mainWindow;
}

function toggleMainWindow(): void {
  if (!mainWindow || mainWindow.isDestroyed()) {
    showAndFocusWindow();
    return;
  }
  if (mainWindow.isVisible() && mainWindow.isFocused()) {
    mainWindow.hide();
  } else {
    showAndFocusWindow();
  }
}

function sendWhenReady(channel: string, ...args: unknown[]): void {
  const win = showAndFocusWindow();
  const dispatch = () => {
    if (!win.isDestroyed()) {
      win.webContents.send(channel, ...args);
    }
  };
  if (win.webContents.isLoading()) {
    win.webContents.once('did-finish-load', dispatch);
  } else {
    dispatch();
  }
}

async function triggerSmartClipboard(): Promise<void> {
  try {
    const text = await clipboard.readText();
    if (!text.trim()) {
      showAndFocusWindow();
      return;
    }
    sendWhenReady(IPC_CHANNELS.EVENT_SMART_CLIPBOARD, text);
  } catch (err) {
    console.error('[DevForge] Failed to read clipboard:', err);
    showAndFocusWindow();
  }
}

async function copyMcpConfigToClipboard(): Promise<void> {
  const cfg = {
    mcpServers: {
      devforge: {
        command: 'node',
        args: [getBundledCliPath(), 'mcp'],
      },
    },
  };
  try {
    await clipboard.writeText(JSON.stringify(cfg, null, 2));
  } catch (err) {
    console.error('[DevForge] Failed to copy MCP config:', err);
  }
}

function createMainWindow(): BrowserWindow {
  const workAreas = screen.getAllDisplays().map((d) => d.workArea);
  const bounds = loadWindowState(app.getPath('userData'), workAreas);

  const win = new BrowserWindow({
    width: bounds.width,
    height: bounds.height,
    x: bounds.x,
    y: bounds.y,
    minWidth: 920,
    minHeight: 620,
    title: 'DevForge',
    show: false,
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#0f172a' : '#f8fafc',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    trafficLightPosition: process.platform === 'darwin' ? { x: 14, y: 14 } : undefined,
    webPreferences: {
      preload: join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  // Security: lock navigation & redirects strictly to bundled entry or exact dev origin
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedExternalUrl(url)) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  const guardNavigation = (event: Electron.Event, targetUrl: string) => {
    if (isAllowedAppUrl(targetUrl)) return;
    event.preventDefault();
    if (isAllowedExternalUrl(targetUrl)) {
      void shell.openExternal(targetUrl);
    }
  };
  win.webContents.on('will-navigate', guardNavigation);
  win.webContents.on('will-redirect', guardNavigation);

  const persistBounds = () => {
    if (win.isDestroyed() || win.isMinimized() || win.isFullScreen()) return;
    const rect = win.getBounds();
    saveWindowState(app.getPath('userData'), rect);
  };
  win.on('resize', persistBounds);
  win.on('move', persistBounds);

  win.once('ready-to-show', () => {
    win.show();
  });

  win.on('close', (event) => {
    if (!isQuitting && process.platform === 'darwin') {
      event.preventDefault();
      win.hide();
    }
  });

  const devServerUrl = process.env.DEVFORGE_DEV_URL;
  if (devServerUrl) {
    void win.loadURL(devServerUrl);
  } else {
    void win.loadFile(join(app.getAppPath(), 'dist', 'index.html'));
  }

  return win;
}

function registerIpcHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.READ_CLIPBOARD, async (event) => {
    assertTrustedSender(event);
    return clipboard.readText();
  });
  ipcMain.handle(IPC_CHANNELS.WRITE_CLIPBOARD, async (event, text: unknown) => {
    assertTrustedSender(event);
    if (typeof text !== 'string') {
      throw new TypeError('Clipboard payload must be a string');
    }
    await clipboard.writeText(text);
  });
  ipcMain.handle(IPC_CHANNELS.SET_THEME_SOURCE, (event, source: unknown) => {
    assertTrustedSender(event);
    if (source === 'system' || source === 'light' || source === 'dark') {
      nativeTheme.themeSource = source;
    }
  });
  ipcMain.handle(IPC_CHANNELS.GET_NATIVE_THEME, (event) => {
    assertTrustedSender(event);
    return getResolvedNativeTheme();
  });
  ipcMain.handle(
    IPC_CHANNELS.GET_APP_INFO,
    (event): DesktopAppInfo => {
      assertTrustedSender(event);
      return {
        version: app.getVersion(),
        cliPath: getBundledCliPath(),
        isPackaged: app.isPackaged,
        platform: process.platform,
        shortcut: GLOBAL_SHORTCUT,
      };
    },
  );
}

const singleInstanceLock = app.requestSingleInstanceLock();
if (!singleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    showAndFocusWindow();
  });

  app.on('before-quit', () => {
    isQuitting = true;
  });

  app.on('will-quit', () => {
    globalShortcut.unregisterAll();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });

  app.on('activate', () => {
    showAndFocusWindow();
  });

  void app.whenReady().then(() => {
    registerIpcHandlers();
    mainWindow = createMainWindow();

    const setThemeFromChrome = (pref: DesktopThemeSource) => {
      nativeTheme.themeSource = pref;
      sendWhenReady(IPC_CHANNELS.EVENT_SET_THEME_PREF, pref);
    };

    installApplicationMenu({
      onShowWindow: () => showAndFocusWindow(),
      onSmartClipboard: () => {
        void triggerSmartClipboard();
      },
      onOpenPalette: () => sendWhenReady(IPC_CHANNELS.EVENT_OPEN_PALETTE),
      onNavigateTool: (toolId) => sendWhenReady(IPC_CHANNELS.EVENT_NAVIGATE_TOOL, toolId),
      onSetTheme: setThemeFromChrome,
      onCopyMcpConfig: () => {
        void copyMcpConfigToClipboard();
      },
    });

    appTray = createAppTray({
      onToggleWindow: () => toggleMainWindow(),
      onSmartClipboard: () => {
        void triggerSmartClipboard();
      },
      onOpenPalette: () => sendWhenReady(IPC_CHANNELS.EVENT_OPEN_PALETTE),
      onNavigateTool: (toolId) => sendWhenReady(IPC_CHANNELS.EVENT_NAVIGATE_TOOL, toolId),
      onSetTheme: setThemeFromChrome,
      onCopyMcpConfig: () => {
        void copyMcpConfigToClipboard();
      },
      onQuit: () => {
        isQuitting = true;
        app.quit();
      },
    });

    nativeTheme.on('updated', () => {
      const resolved = getResolvedNativeTheme();
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.setBackgroundColor(resolved === 'dark' ? '#0f172a' : '#f8fafc');
        // Only broadcast OS system theme updates when not overriding themeSource
        if (nativeTheme.themeSource === 'system') {
          mainWindow.webContents.send(IPC_CHANNELS.EVENT_NATIVE_THEME, resolved);
        }
      }
    });

    globalShortcut.register(GLOBAL_SHORTCUT, () => {
      toggleMainWindow();
    });

    void appTray;
  });
}
