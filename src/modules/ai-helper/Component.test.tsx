import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../App';
import { AiHelperView } from './AiHelperView';

describe('AI Helper Module & Drawer Integration', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('generates offline Regex/Cron/Mock JSON and forwards payload via onNavigateTool', async () => {
    const user = userEvent.setup();
    const onNavigateTool = vi.fn();
    render(<AiHelperView onNavigateTool={onNavigateTool} />);

    expect(screen.getByTestId('ai-engine-status')).toHaveTextContent('离线模板引擎');

    // Click quick prompt for email regex
    await user.click(screen.getByRole('button', { name: '匹配电子邮箱地址' }));
    expect(await screen.findByTestId('ai-result-output')).toHaveTextContent('@');

    // One-click send to regex-tester
    await user.click(screen.getByRole('button', { name: '发送到正则测试器' }));
    expect(onNavigateTool).toHaveBeenCalledWith(
      'regex-tester',
      expect.stringContaining('@'),
    );

    // Switch to Cron mode and generate
    await user.click(screen.getByRole('tab', { name: '生成 Cron' }));
    await user.click(screen.getByRole('button', { name: '每隔 15 分钟执行一次' }));
    expect(await screen.findByTestId('ai-result-output')).toHaveTextContent('*/15 * * * *');

    await user.click(screen.getByRole('button', { name: '发送到 Cron 解析器' }));
    expect(onNavigateTool).toHaveBeenCalledWith('cron-parser', '*/15 * * * *');
  });

  it('saves and clears BYOK API config in localStorage via settings panel', async () => {
    const user = userEvent.setup();
    render(<AiHelperView />);

    await user.click(screen.getByRole('button', { name: /BYOK API 设置/ }));
    await user.type(screen.getByLabelText(/Base URL/), 'https://api.example.com/v1');
    await user.type(screen.getByLabelText('API Key（仅存本地）'), 'sk-demo-123');
    await user.type(screen.getByLabelText(/模型名称/), 'gpt-4o-mini');
    await user.click(screen.getByRole('button', { name: '保存配置' }));

    expect(screen.getByTestId('ai-engine-status')).toHaveTextContent(
      'BYOK 在线模式（gpt-4o-mini）',
    );

    await user.click(screen.getByRole('button', { name: '清除配置' }));
    expect(screen.getByTestId('ai-engine-status')).toHaveTextContent('离线模板引擎');
  });

  it('toggles docked AI Helper drawer with Cmd+Shift+A and navigates to JSON Workbench', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.queryByTestId('ai-helper-drawer')).not.toBeInTheDocument();

    // Open via Cmd+Shift+A shortcut
    fireEvent.keyDown(window, { key: 'A', metaKey: true, shiftKey: true });
    expect(screen.getByTestId('ai-helper-drawer')).toBeInTheDocument();

    // Generate Mock JSON and send directly into JSON Workbench
    await user.click(screen.getByRole('tab', { name: '生成 Mock JSON' }));
    await user.click(screen.getByRole('button', { name: '电商订单详情数据' }));
    expect(await screen.findByTestId('ai-result-output')).toHaveTextContent(
      'ORD-20261130-00192',
    );

    await user.click(screen.getByRole('button', { name: '发送到 JSON 工作台' }));
    expect(
      screen.getByRole('heading', { level: 1, name: 'JSON 工作台' }),
    ).toBeInTheDocument();

    // Close drawer via close button
    await user.click(screen.getByRole('button', { name: '关闭 AI 助手侧边栏' }));
    expect(screen.queryByTestId('ai-helper-drawer')).not.toBeInTheDocument();
  });

  it('synchronizes BYOK credential clearing across simultaneously mounted AI views', async () => {
    const user = userEvent.setup();
    render(
      <div>
        <AiHelperView />
        <AiHelperView compact />
      </div>,
    );

    await user.click(screen.getByRole('button', { name: /BYOK API 设置/ }));
    await user.type(screen.getByLabelText(/Base URL/), 'https://api.example.com/v1');
    await user.type(screen.getByLabelText('API Key（仅存本地）'), 'sk-sync-key');
    await user.type(screen.getByLabelText(/模型名称/), 'gpt-4o-mini');
    await user.click(screen.getByRole('button', { name: '保存配置' }));

    // Both page and compact drawer reflect configured state immediately
    const badges = screen.getAllByTestId('ai-engine-status');
    expect(badges[0]).toHaveTextContent('BYOK 在线模式');
    expect(badges[1]).toHaveTextContent('BYOK 在线模式');

    // Clear from first view -> both return to offline engine immediately
    await user.click(screen.getByRole('button', { name: '清除配置' }));
    expect(badges[0]).toHaveTextContent('离线模板引擎');
    expect(badges[1]).toHaveTextContent('离线模板引擎');
  });
});
