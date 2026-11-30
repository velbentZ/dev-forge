import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Rectangle } from 'electron';

export interface WindowBoundsState {
  width: number;
  height: number;
  x?: number;
  y?: number;
}

const DEFAULT_WIDTH = 1240;
const DEFAULT_HEIGHT = 820;
const MIN_WIDTH = 920;
const MIN_HEIGHT = 620;

export function getWindowStatePath(userDataDir: string): string {
  return join(userDataDir, 'window-state.json');
}

export function clampWindowBounds(
  saved: Partial<WindowBoundsState> | null,
  workAreas: readonly Rectangle[],
): WindowBoundsState {
  const width =
    typeof saved?.width === 'number' && Number.isFinite(saved.width)
      ? Math.max(MIN_WIDTH, Math.round(saved.width))
      : DEFAULT_WIDTH;
  const height =
    typeof saved?.height === 'number' && Number.isFinite(saved.height)
      ? Math.max(MIN_HEIGHT, Math.round(saved.height))
      : DEFAULT_HEIGHT;

  if (
    typeof saved?.x !== 'number' ||
    typeof saved?.y !== 'number' ||
    !Number.isFinite(saved.x) ||
    !Number.isFinite(saved.y) ||
    workAreas.length === 0
  ) {
    return { width, height };
  }

  const visible = workAreas.some((area) => {
    const right = saved.x! + width;
    const bottom = saved.y! + height;
    return (
      right > area.x + 80 &&
      saved.x! < area.x + area.width - 80 &&
      bottom > area.y + 80 &&
      saved.y! < area.y + area.height - 80
    );
  });

  if (!visible) {
    return { width, height };
  }

  return { width, height, x: Math.round(saved.x), y: Math.round(saved.y) };
}

export function loadWindowState(
  userDataDir: string,
  workAreas: readonly Rectangle[],
): WindowBoundsState {
  try {
    const raw = readFileSync(getWindowStatePath(userDataDir), 'utf8');
    const parsed = JSON.parse(raw) as Partial<WindowBoundsState>;
    return clampWindowBounds(parsed, workAreas);
  } catch {
    return clampWindowBounds(null, workAreas);
  }
}

export function saveWindowState(userDataDir: string, bounds: WindowBoundsState): void {
  try {
    writeFileSync(getWindowStatePath(userDataDir), JSON.stringify(bounds, null, 2), 'utf8');
  } catch {
    // Non-fatal persistence failure
  }
}
