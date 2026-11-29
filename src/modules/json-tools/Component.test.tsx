import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { JsonWorkbenchComponent } from './Component';

describe('JsonWorkbenchComponent', () => {
  it('formats, minifies, sorts keys, and locates syntax errors', async () => {
    const user = userEvent.setup();
    render(<JsonWorkbenchComponent initialInput='{"b":1,"a":2}' />);

    const output = screen.getByLabelText('输出结果') as HTMLTextAreaElement;
    expect(output.value).toContain('"b": 1');

    // Sort keys ascending
    await user.selectOptions(screen.getByLabelText('键排序'), 'asc');
    expect(output.value.indexOf('"a"')).toBeLessThan(output.value.indexOf('"b"'));

    // Minify
    await user.click(screen.getByRole('button', { name: '压缩' }));
    expect(output.value).toBe('{"a":2,"b":1}');

    // Invalid JSON displays syntax error with line/column
    const input = screen.getByLabelText('输入 JSON');
    fireEvent.change(input, { target: { value: '{\n  "a": 1,\n}' } });
    expect(screen.getByRole('status')).toHaveTextContent(/语法错误/);
  });

  it('switches to Structural Diff and JSONPath Query tabs', async () => {
    const user = userEvent.setup();
    render(<JsonWorkbenchComponent />);

    // Structural Diff tab
    await user.click(screen.getByRole('tab', { name: /结构化 Diff/ }));
    expect(screen.getByText('$.port')).toBeInTheDocument();
    expect(screen.getByText('$.offline')).toBeInTheDocument();

    // JSONPath Query tab
    await user.click(screen.getByRole('tab', { name: /JSONPath 查询/ }));
    expect(screen.getByTestId('jsonpath-output')).toHaveTextContent(
      'Clean Architecture',
    );

    const exprInput = screen.getByLabelText('JSONPath 表达式');
    fireEvent.change(exprInput, {
      target: { value: '$.store.books[?(@.price > 50)].title' },
    });
    expect(screen.getByTestId('jsonpath-output')).toHaveTextContent(
      'Designing Data-Intensive Applications',
    );
    expect(screen.getByTestId('jsonpath-output')).not.toHaveTextContent(
      'Refactoring',
    );
  });
});
