import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppShell } from '../components/AppShell';
import { ToolRegistry } from '../registry';
import type { ToolPlugin } from '../types';

const MockIcon = () => <span data-testid="mock-icon" />;

function createMockRegistry(): ToolRegistry {
  const jsonPlugin: ToolPlugin = {
    id: 'mock-json',
    name: 'JSON 格式化工具',
    shortName: 'JSON 工具',
    description: '用于测试的 JSON 工具',
    category: 'json',
    icon: MockIcon,
    keywords: ['json', 'format'],
    detect: (text) =>
      text.startsWith('{') ? { score: 90, reason: 'JSON 对象' } : null,
    component: ({ initialInput }) => (
      <div data-testid="json-tool-view">
        JSON View: {initialInput ?? 'empty'}
      </div>
    ),
  };

  const hashPlugin: ToolPlugin = {
    id: 'mock-hash',
    name: 'Hash 计算器',
    description: '计算 SHA-256 摘要',
    category: 'encoding',
    icon: MockIcon,
    keywords: ['sha256', 'hash'],
    component: () => <div data-testid="hash-tool-view">Hash View</div>,
  };

  return new ToolRegistry().registerAll([jsonPlugin, hashPlugin]);
}

describe('AppShell integration', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.head.innerHTML = '<meta name="color-scheme" content="light dark">';
  });

  it('opens Cmd+K palette, filters tools, and navigates via Enter', async () => {
    const user = userEvent.setup();
    render(<AppShell registry={createMockRegistry()} />);

    fireEvent.keyDown(window, { key: 'k', metaKey: true });
    const searchInput = screen.getByLabelText('搜索工具');
    expect(searchInput).toBeVisible();

    await user.type(searchInput, 'sha256');
    expect(screen.getByRole('option', { name: /Hash 计算器/ })).toBeVisible();

    await user.keyboard('{Enter}');
    expect(screen.getByTestId('hash-tool-view')).toBeInTheDocument();
  });

  it('supports favorites, theme toggling, and smart paste tool launch', async () => {
    const user = userEvent.setup();
    render(<AppShell registry={createMockRegistry()} />);

    // Smart paste box on dashboard
    const pasteBox = screen.getByLabelText(/智能剪贴板识别区/);
    fireEvent.change(pasteBox, { target: { value: '{"hello":"world"}' } });

    const suggestBtn = screen.getByRole('button', {
      name: /JSON 格式化工具.*JSON 对象/,
    });
    await user.click(suggestBtn);

    expect(screen.getByTestId('json-tool-view')).toHaveTextContent(
      'JSON View: {"hello":"world"}',
    );

    // Toggle favorite on active tool
    await user.click(screen.getByLabelText('收藏当前工具'));
    expect(screen.getByLabelText('取消收藏当前工具')).toBeInTheDocument();

    // Toggle theme
    await user.click(screen.getByLabelText('切换到深色主题'));
    expect(
      document
        .querySelector<HTMLMetaElement>('meta[name="color-scheme"]')
        ?.content,
    ).toBe('dark');
  });
});
