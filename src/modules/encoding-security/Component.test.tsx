import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Base64UrlTool } from './Base64UrlTool';
import { encodeUtf8ToBase64 } from './base64UrlEngine';
import { HashGenerator } from './HashGenerator';
import { IdGenerator } from './IdGenerator';
import { JwtInspector } from './JwtInspector';

describe('Encoding & Security Components', () => {
  it('JwtInspector decodes valid JWT and shows error for invalid input', () => {
    const header = encodeUtf8ToBase64(JSON.stringify({ alg: 'HS256', typ: 'JWT' }), {
      urlSafe: true,
      stripPadding: true,
    });
    const payload = encodeUtf8ToBase64(
      JSON.stringify({ sub: 'u_99', name: '测试用户', exp: 1_000_000_000 }),
      { urlSafe: true, stripPadding: true },
    );
    const expiredJwt = `${header.ok ? header.output : ''}.${payload.ok ? payload.output : ''}.sig_abc`;

    render(<JwtInspector initialInput={expiredJwt} />);

    expect(screen.getByTestId('jwt-header-output')).toHaveTextContent('"alg": "HS256"');
    expect(screen.getByTestId('jwt-payload-output')).toHaveTextContent('测试用户');
    expect(screen.getByTestId('jwt-signature-output')).toHaveTextContent('sig_abc');
    expect(screen.getByRole('status')).toHaveTextContent('已过期');

    fireEvent.change(screen.getByLabelText('JWT 令牌输入'), {
      target: { value: 'invalid.token' },
    });
    expect(screen.getByRole('status')).toHaveTextContent(/3 段/);
  });

  it('Base64UrlTool encodes UTF-8, swaps to decode, and parses URL query parameters', async () => {
    const user = userEvent.setup();
    render(<Base64UrlTool />);

    const input = screen.getByLabelText('输入文本');
    const output = screen.getByLabelText('转换结果') as HTMLTextAreaElement;

    fireEvent.change(input, { target: { value: '你好 DevForge' } });
    expect(output.value).toBe('5L2g5aW9IERldkZvcmdl');

    await user.click(screen.getByRole('button', { name: /互换输入\/输出/ }));
    expect(output.value).toBe('你好 DevForge');

    await user.click(screen.getByRole('tab', { name: /URL & Query/ }));
    fireEvent.change(input, {
      target: { value: 'https://devforge.local/api?lang=zh&q=%E6%AD%A3%E5%88%99' },
    });

    expect(screen.getByText('lang')).toBeInTheDocument();
    expect(screen.getByText('正则')).toBeInTheDocument();
  });

  it('HashGenerator computes SHA-256 & HMAC-SHA256 and verifies comparison', async () => {
    const user = userEvent.setup();
    render(<HashGenerator initialInput="abc" />);

    await waitFor(() => {
      expect(screen.getByTestId('hash-output-SHA-256')).toHaveTextContent(
        'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
      );
    });

    // Compare matching uppercase SHA-256
    fireEvent.change(screen.getByLabelText(/粘贴预期摘要/), {
      target: {
        value: 'BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD',
      },
    });
    expect(screen.getByTestId('hash-compare-status')).toHaveTextContent('校验通过');

    // Switch encoding to Base64
    await user.selectOptions(screen.getByLabelText('输出编码格式'), 'base64');
    expect(screen.getByTestId('hash-output-SHA-256')).toHaveTextContent(
      'ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0=',
    );
  });

  it('IdGenerator generates batches of UUID v7, UUID v4, and ULID with formatting', async () => {
    const user = userEvent.setup();
    render(<IdGenerator />);

    expect(screen.getAllByTestId('generated-id-item')).toHaveLength(10);

    fireEvent.change(screen.getByLabelText('生成数量'), { target: { value: '5' } });
    expect(screen.getAllByTestId('generated-id-item')).toHaveLength(5);

    await user.click(screen.getByRole('button', { name: 'UUID v4' }));
    await user.click(screen.getByLabelText('大写'));
    await user.click(screen.getByLabelText('包含连字符 (-)'));
    const firstV4 = screen.getAllByTestId('generated-id-item')[0].textContent ?? '';
    expect(firstV4).toMatch(/^[0-9A-F]{32}$/);

    await user.click(screen.getByRole('button', { name: 'ULID' }));
    const firstUlid = screen.getAllByTestId('generated-id-item')[0].textContent ?? '';
    expect(firstUlid).toMatch(/^[0-7][0-9A-HJKMNP-TV-Z]{25}$/);
  });
});
