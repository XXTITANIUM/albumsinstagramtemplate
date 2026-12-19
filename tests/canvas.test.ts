import { describe, expect, it } from 'vitest';
import {
  CANVAS_FORMAT_IDS,
  CANVAS_PRESETS,
  DEFAULT_CANVAS_FORMAT,
  canvasFormatOf,
  canvasHeightFor,
  canvasMetrics,
  canvasMetricsOf,
  canvasWidthFor,
  normalizeCanvasFormat,
} from '../src/lib/canvas';

describe('canvas presets', () => {
  it('defines Square 1080×1080 and Vertical 1080×1350 presets', () => {
    expect(CANVAS_FORMAT_IDS).toEqual(['square', 'vertical']);
    expect(DEFAULT_CANVAS_FORMAT).toBe('vertical');
    expect(CANVAS_PRESETS.square).toMatchObject({
      id: 'square',
      label: 'Square',
      width: 1080,
      height: 1080,
      aspectLabel: '1:1',
      dimensions: '1080 × 1080',
    });
    expect(CANVAS_PRESETS.vertical).toMatchObject({
      id: 'vertical',
      label: 'Vertical',
      width: 1080,
      height: 1350,
      aspectLabel: '4:5',
      dimensions: '1080 × 1350',
    });
  });

  it('derives metrics and vertical-layout scale for each preset', () => {
    expect(canvasMetrics('square')).toMatchObject({
      format: 'square',
      width: 1080,
      height: 1080,
      ratio: 0.8,
      preset: CANVAS_PRESETS.square,
    });
    expect(canvasMetrics('vertical')).toMatchObject({
      format: 'vertical',
      width: 1080,
      height: 1350,
      ratio: 1,
      preset: CANVAS_PRESETS.vertical,
    });
    expect(canvasMetrics().format).toBe('vertical');
    expect(canvasWidthFor('square')).toBe(1080);
    expect(canvasHeightFor('square')).toBe(1080);
    expect(canvasHeightFor(undefined)).toBe(1350);
  });

  it('treats a missing or unknown canvasFormat as vertical for old projects', () => {
    expect(canvasFormatOf({})).toBe('vertical');
    expect(canvasFormatOf({ canvasFormat: 'vertical' })).toBe('vertical');
    expect(canvasFormatOf({ canvasFormat: 'square' })).toBe('square');
    expect(canvasMetricsOf({})).toMatchObject({ width: 1080, height: 1350 });
    expect(canvasMetricsOf({ canvasFormat: 'square' })).toMatchObject({
      width: 1080,
      height: 1080,
    });
  });

  it('normalises friendly canvas format aliases and rejects noise', () => {
    for (const value of ['square', ' Square ', '1:1', '1x1', '1080x1080', '1080×1080', '1080*1080', 'sq']) {
      expect(normalizeCanvasFormat(value)).toBe('square');
    }
    for (const value of [
      'vertical',
      'portrait',
      '4:5',
      '4x5',
      '1080x1350',
      '1080×1350',
      '1080*1350',
      'tall',
    ]) {
      expect(normalizeCanvasFormat(value)).toBe('vertical');
    }
    for (const value of [undefined, null, 42, '', 'landscape', '16:9']) {
      expect(normalizeCanvasFormat(value)).toBeUndefined();
    }
  });
});
