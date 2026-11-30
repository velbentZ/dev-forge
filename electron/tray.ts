import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { app, Menu, nativeImage, Tray } from 'electron';
import type { DesktopThemeSource } from './channels';

export interface TrayHandlers {
  onToggleWindow: () => void;
  onSmartClipboard: () => void;
  onOpenPalette: () => void;
  onNavigateTool: (toolId: string | null) => void;
  onSetTheme: (pref: DesktopThemeSource) => void;
  onCopyMcpConfig: () => void;
  onQuit: () => void;
}

function loadTrayIcon(): Electron.NativeImage {
  const candidates = [
    join(process.resourcesPath, 'trayTemplate.png'),
    join(app.getAppPath(), 'build', 'trayTemplate.png'),
    join(process.cwd(), 'build', 'trayTemplate.png'),
  ];
  for (const filePath of candidates) {
    if (existsSync(filePath)) {
      const img = nativeImage.createFromPath(filePath);
      if (!img.isEmpty()) {
        if (process.platform === 'darwin') {
          img.setTemplateImage(true);
        }
        return img;
      }
    }
  }
  return nativeImage.createEmpty();
}

export function createAppTray(handlers: TrayHandlers): Tray {
  const icon = loadTrayIcon();
  const tray = new Tray(icon);
  tray.setToolTip('DevForge — 本地开发者工具箱 (⌘⇧D)');

  // Fallback title on macOS if template PNG hasn't been generated yet
  if (process.platform === 'darwin' && icon.isEmpty()) {
    tray.setTitle('DF');
  }

  const contextMenu = Menu.buildFromTemplate([
    {
      label: '显示 / 隐藏 DevForge (⌘⇧D)',
      click: () => handlers.onToggleWindow(),
    },
    {
      label: '智能识别剪贴板内容',
      click: () => handlers.onSmartClipboard(),
    },
    {
      label: '打开命令面板 (⌘K)',
      click: () => handlers.onOpenPalette(),
    },
    { type: 'separator' },
    {
      label: '快速打开工具',
      submenu: [
        { label: 'JSON 工作台', click: () => handlers.onNavigateTool('json-workbench') },
        { label: 'JWT 解析器', click: () => handlers.onNavigateTool('jwt-inspector') },
        { label: 'Base64 / URL', click: () => handlers.onNavigateTool('base64-url') },
        { label: 'Hash & HMAC', click: () => handlers.onNavigateTool('hash-generator') },
        { label: 'UUID / ULID', click: () => handlers.onNavigateTool('id-generator') },
        { label: '正则测试器', click: () => handlers.onNavigateTool('regex-tester') },
        { label: 'Cron 解析器', click: () => handlers.onNavigateTool('cron-parser') },
        { label: '时间戳与多时区', click: () => handlers.onNavigateTool('timestamp-converter') },
        { label: '颜色与 WCAG', click: () => handlers.onNavigateTool('color-converter') },
        { label: '文本 Diff 与命名', click: () => handlers.onNavigateTool('text-diff-case') },
      ],
    },
    {
      label: '主题外观',
      submenu: [
        { label: '跟随系统', click: () => handlers.onSetTheme('system') },
        { label: '浅色模式', click: () => handlers.onSetTheme('light') },
        { label: '深色模式', click: () => handlers.onSetTheme('dark') },
      ],
    },
    {
      label: '复制 MCP Server 配置',
      click: () => handlers.onCopyMcpConfig(),
    },
    { type: 'separator' },
    {
      label: '退出 DevForge',
      click: () => handlers.onQuit(),
    },
  ]);

  tray.setContextMenu(contextMenu);

  // On non-macOS, left-click toggles window directly
  if (process.platform !== 'darwin') {
    tray.on('click', () => handlers.onToggleWindow());
  }

  return tray;
}
