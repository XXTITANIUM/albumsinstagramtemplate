import { afterEach, describe, expect, it, vi } from 'vitest';
import { getExportPixelRatio, MAX_EXPORT_PIXEL_RATIO } from '../src/lib/export';
import { CANVAS_HEIGHT, CANVAS_WIDTH } from '../src/types/project';

describe('export sizing', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('uses a fixed 1080×1350 vertical canvas', () => {
    expect(CANVAS_WIDTH).toBe(1080);
    expect(CANVAS_HEIGHT).toBe(1350);
  });

  it('supersamples at the display device pixel ratio, capped at 2×', () => {
    expect(getExportPixelRatio()).toBe(1);

    vi.stubGlobal('window', { devicePixelRatio: 1.25 });
    expect(getExportPixelRatio()).toBe(1.25);

    vi.stubGlobal('window', { devicePixelRatio: 1.5 });
    expect(getExportPixelRatio()).toBe(1.5);

    vi.stubGlobal('window', { devicePixelRatio: 2 });
    expect(getExportPixelRatio()).toBe(2);

    vi.stubGlobal('window', { devicePixelRatio: 3 });
    expect(getExportPixelRatio()).toBe(MAX_EXPORT_PIXEL_RATIO);

    vi.stubGlobal('window', { devicePixelRatio: 0.75 });
    expect(getExportPixelRatio()).toBe(1);
  });
});
