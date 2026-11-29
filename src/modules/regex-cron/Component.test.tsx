import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { CronParser } from './CronParser';
import { RegexTester } from './RegexTester';

describe('Regex & Cron Components', () => {
  it('RegexTester highlights matches, displays capture groups, toggles flags and cheat sheet', async () => {
    const user = userEvent.setup();
    render(<RegexTester />);

    // Default log preset matches 3 lines with named groups
    expect(screen.getByRole('status')).toHaveTextContent('匹配到 3 项');
    expect(screen.getByText('level=INFO')).toBeInTheDocument();
    expect(screen.getByText('level=ERROR')).toBeInTheDocument();

    // Toggle cheat sheet
    await user.click(screen.getByRole('button', { name: /正则速查表/ }));
    expect(screen.getByText('常用正则语法速查')).toBeInTheDocument();

    // Invalid regex displays error
    fireEvent.change(screen.getByLabelText('正则表达式'), {
      target: { value: '([unclosed' },
    });
    expect(screen.getByRole('status')).toHaveTextContent(/语法错误/);

    // Switch preset to Email
    await user.click(screen.getByRole('button', { name: '电子邮箱' }));
    expect(screen.getByRole('status')).toHaveTextContent('匹配到 2 项');
    expect(screen.getByTestId('regex-highlight-preview')).toHaveTextContent(
      'dev@devforge.io',
    );
  });

  it('CronParser parses 5-field and 6-field expressions with Chinese semantics and next runs', async () => {
    const user = userEvent.setup();
    render(<CronParser initialInput="0 9 * * 1-5" />);

    expect(screen.getByTestId('cron-semantic-output')).toHaveTextContent(/周一至周五/);
    expect(screen.getByTestId('cron-semantic-output')).toHaveTextContent(/09:00/);
    expect(screen.getByTestId('cron-next-runs').querySelectorAll('li')).toHaveLength(10);

    // Change run count to 5
    await user.selectOptions(screen.getByLabelText('预测触发次数'), '5');
    expect(screen.getByTestId('cron-next-runs').querySelectorAll('li')).toHaveLength(5);

    // 6-field expression with seconds
    fireEvent.change(screen.getByLabelText(/Cron 表达式/), {
      target: { value: '*/15 * * * * *' },
    });
    expect(screen.getByTestId('cron-semantic-output')).toHaveTextContent('6 段式');

    // Invalid cron shows error
    fireEvent.change(screen.getByLabelText(/Cron 表达式/), {
      target: { value: '99 * * * *' },
    });
    expect(screen.getByTestId('cron-semantic-output')).toHaveTextContent(/超出范围|无效|错误/);
  });
});
