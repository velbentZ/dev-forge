// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { clampWindowBounds } from '../windowState';

describe('Electron window bounds state', () => {
  const display = [{ x: 0, y: 0, width: 1440, height: 900 }];

  it('falls back to sensible defaults when no state is saved', () => {
    expect(clampWindowBounds(null, display)).toEqual({ width: 1240, height: 820 });
  });

  it('enforces minimum width and height while preserving visible coordinates', () => {
    expect(clampWindowBounds({ width: 400, height: 300, x: 120, y: 80 }, display)).toEqual({
      width: 920,
      height: 620,
      x: 120,
      y: 80,
    });
  });

  it('drops off-screen coordinates so the window recenters on an available display', () => {
    expect(clampWindowBounds({ width: 1200, height: 800, x: 4000, y: 2000 }, display)).toEqual({
      width: 1200,
      height: 800,
    });
  });
});
