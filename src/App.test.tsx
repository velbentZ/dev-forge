import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from './App';

describe('App bootstrap', () => {
  it('renders DevForge workbench shell', () => {
    render(<App />);
    expect(screen.getByText('DevForge')).toBeInTheDocument();
    expect(screen.getByText('欢迎使用 DevForge')).toBeInTheDocument();
  });
});
