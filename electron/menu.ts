import { Menu, type MenuItemConstructorOptions } from 'electron';
import type { DesktopThemeSource } from './channels';

export interface AppMenuHandlers {
  onShowWindow: () => void;
  onSmartClipboard: () => void;
  onOpenPalette: () => void;
  onNavigateTool: (toolId: string | null) => void;
  onSetTheme: (pref: DesktopThemeSource) => void;
  onCopyMcpConfig: () => void;
}

export function installApplicationMenu(handlers: AppMenuHandlers): void {
  const isMac = process.platform === 'darwin';

  const template: MenuItemConstructorOptions[] = [
    ...(isMac
      ? [
          {
            label: 'DevForge',
            submenu: [
              { role: 'about' as const, label: '关于 DevForge' },
              { type: 'separator' as const },
              { role: 'hide' as const, label: '隐藏 DevForge' },
              { role: 'hideOthers' as const, label: '隐藏其他' },
              { role: 'unhide' as const, label: '显示全部' },
              { type: 'separator' as const },
              { role: 'quit' as const, label: '退出 DevForge' },
            ],
          },
        ]
      : []),
    {
      label: '编辑',
      submenu: [
        { role: 'undo', label: '撤销' },
        { role: 'redo', label: '重做' },
        { type: 'separator' },
        { role: 'cut', label: '剪切' },
        { role: 'copy', label: '拷贝' },
        { role: 'paste', label: '粘贴' },
        { role: 'selectAll', label: '全选' },
      ],
    },
    {
      label: '工具',
      submenu: [
        {
          label: '命令面板',
          accelerator: 'CmdOrCtrl+K',
          click: () => handlers.onOpenPalette(),
        },
        {
          label: '智能识别剪贴板内容',
          accelerator: 'CmdOrCtrl+Shift+V',
          click: () => handlers.onSmartClipboard(),
        },
        { type: 'separator' },
        { label: '首页工作台', click: () => handlers.onNavigateTool(null) },
        { label: 'JSON 工作台', click: () => handlers.onNavigateTool('json-workbench') },
        { label: 'JWT 解析器', click: () => handlers.onNavigateTool('jwt-inspector') },
        { label: 'Base64 / URL', click: () => handlers.onNavigateTool('base64-url') },
        { label: '正则表达式测试器', click: () => handlers.onNavigateTool('regex-tester') },
        { label: 'Cron 解析器', click: () => handlers.onNavigateTool('cron-parser') },
        { label: '时间戳与多时区', click: () => handlers.onNavigateTool('timestamp-converter') },
        { label: '颜色与 WCAG 对比度', click: () => handlers.onNavigateTool('color-converter') },
        { label: '文本 Diff 与命名转换', click: () => handlers.onNavigateTool('text-diff-case') },
        { type: 'separator' },
        {
          label: '复制 MCP Server 配置 JSON',
          click: () => handlers.onCopyMcpConfig(),
        },
      ],
    },
    {
      label: '外观',
      submenu: [
        { label: '跟随系统主题', click: () => handlers.onSetTheme('system') },
        { label: '浅色模式', click: () => handlers.onSetTheme('light') },
        { label: '深色模式', click: () => handlers.onSetTheme('dark') },
        { type: 'separator' },
        { role: 'resetZoom', label: '实际大小' },
        { role: 'zoomIn', label: '放大' },
        { role: 'zoomOut', label: '缩小' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: '切换全屏' },
      ],
    },
    {
      label: '窗口',
      submenu: [
        { label: '显示 DevForge', click: () => handlers.onShowWindow() },
        { role: 'minimize', label: '最小化' },
        { role: 'close', label: '隐藏窗口' },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}
