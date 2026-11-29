import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { ColorConverter } from './ColorConverter';
import { TextDiffCase } from './TextDiffCase';
import { TimestampConverter } from './TimestampConverter';

describe('Time, Color & Text Components', () => {
  it('TimestampConverter converts Unix seconds/ISO and toggles live clock pause', async () => {
    const user = userEvent.setup();
    render(<TimestampConverter initialInput="1700000000" />);

    expect(screen.getByTestId('timestamp-results')).toHaveTextContent('1700000000');
    expect(screen.getByTestId('timestamp-results')).toHaveTextContent(
      '2023-11-14T22:13:20.000Z',
    );
    expect(screen.getByText('2023-11-15 06:13:20')).toBeInTheDocument();

    // Pause live clock
    await user.click(screen.getByRole('button', { name: '暂停实时时钟' }));
    expect(screen.getByRole('button', { name: '继续实时时钟' })).toBeInTheDocument();

    // Invalid input shows error
    fireEvent.change(screen.getByLabelText(/时间戳或日期字符串/), {
      target: { value: 'invalid-date' },
    });
    expect(screen.getByRole('status')).toHaveTextContent(/无法识别/);
  });

  it('ColorConverter syncs HEX/RGB/HSL and updates WCAG contrast ratio with swap', async () => {
    const user = userEvent.setup();
    render(<ColorConverter initialInput="#000000" />);

    expect(screen.getByLabelText('HEX (3/6/8位)')).toHaveValue('#000000');
    expect(screen.getByLabelText('RGB / RGBA')).toHaveValue('rgb(0, 0, 0)');
    expect(screen.getByLabelText('HSL / HSLA')).toHaveValue('hsl(0, 0%, 0%)');

    // Edit RGB input -> syncs HEX
    fireEvent.change(screen.getByLabelText('RGB / RGBA'), {
      target: { value: 'rgb(255, 0, 0)' },
    });
    expect(screen.getByLabelText('HEX (3/6/8位)')).toHaveValue('#ff0000');

    // WCAG contrast check & swap
    expect(screen.getByTestId('wcag-ratio')).toHaveTextContent(/17\.85 : 1/);
    await user.click(screen.getByRole('button', { name: '互换前景色与背景色' }));
    expect(screen.getByLabelText('前景色（文字）')).toHaveValue('#ffffff');
    expect(screen.getByLabelText('背景色')).toHaveValue('#0f172a');
    expect(screen.getByTestId('wcag-ratio')).toHaveTextContent(/17\.85 : 1/);
  });

  it('TextDiffCase computes line diffs and converts naming conventions', async () => {
    const user = userEvent.setup();
    render(<TextDiffCase />);

    // Default sample diff shows added/removed/unchanged stats
    expect(screen.getByTestId('text-diff-stats')).toHaveTextContent('+4 新增行');
    expect(screen.getByTestId('text-diff-stats')).toHaveTextContent('-2 删除行');

    // Switch to naming case converter tab
    await user.click(screen.getByRole('tab', { name: '命名风格转换' }));
    fireEvent.change(screen.getByLabelText(/源标识符或文本/), {
      target: { value: 'XMLHttpRequestHandler' },
    });

    expect(screen.getByTestId('case-item-camel')).toHaveTextContent('xmlHttpRequestHandler');
    expect(screen.getByTestId('case-item-snake')).toHaveTextContent('xml_http_request_handler');
    expect(screen.getByTestId('case-item-screamingSnake')).toHaveTextContent(
      'XML_HTTP_REQUEST_HANDLER',
    );
    expect(screen.getByTestId('case-item-kebab')).toHaveTextContent('xml-http-request-handler');
    expect(screen.getByTestId('case-item-dot')).toHaveTextContent('xml.http.request.handler');
    expect(screen.getByTestId('case-item-title')).toHaveTextContent('Xml Http Request Handler');
  });
});
