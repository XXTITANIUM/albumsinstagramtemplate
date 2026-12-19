import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  type CanvasFormat,
  type ProjectSettings,
} from '../types/project';

export const CANVAS_FORMAT_IDS = ['square', 'vertical'] as const;

export interface CanvasPresetInfo {
  id: CanvasFormat;
  label: string;
  width: number;
  height: number;
  aspectLabel: string;
  dimensions: string;
  description: string;
}

/** Top-bar canvas presets. Width is always 1080; height switches between 1080 and 1350. */
export const CANVAS_PRESETS: Record<CanvasFormat, CanvasPresetInfo> = {
  square: {
    id: 'square',
    label: 'Square',
    width: 1080,
    height: 1080,
    aspectLabel: '1:1',
    dimensions: '1080 × 1080',
    description: 'Square 1080 × 1080 feed post',
  },
  vertical: {
    id: 'vertical',
    label: 'Vertical',
    width: 1080,
    height: 1350,
    aspectLabel: '4:5',
    dimensions: '1080 × 1350',
    description: 'Vertical 4:5 1080 × 1350 carousel slide',
  },
};

export const DEFAULT_CANVAS_FORMAT: CanvasFormat = 'vertical';
export const SQUARE_CANVAS_SIZE = 1080;

export interface CanvasMetrics {
  format: CanvasFormat;
  width: number;
  height: number;
  /**
   * Vertical scale relative to the 1080×1350 reference layout (1 for vertical,
   * 0.8 for square). Width never changes, so horizontal geometry is unscaled.
   */
  ratio: number;
  preset: CanvasPresetInfo;
}

export function normalizeCanvasFormat(value: unknown): CanvasFormat | undefined {
  if (typeof value !== 'string') return undefined;
  const normalized = value.trim().toLowerCase().replace(/\s+/g, '');
  if (['square', '1:1', '1x1', '1080x1080', '1080×1080', '1080*1080', 'sq'].includes(normalized)) {
    return 'square';
  }
  if (
    ['vertical', 'portrait', '4:5', '4x5', '1080x1350', '1080×1350', '1080*1350', 'tall'].includes(
      normalized,
    )
  ) {
    return 'vertical';
  }
  return undefined;
}

export function canvasMetrics(format?: CanvasFormat | null): CanvasMetrics {
  const resolved: CanvasFormat = format === 'square' ? 'square' : 'vertical';
  const preset = CANVAS_PRESETS[resolved];
  return {
    format: resolved,
    width: preset.width,
    height: preset.height,
    ratio: preset.height / CANVAS_HEIGHT,
    preset,
  };
}

export function canvasFormatOf(settings: Pick<ProjectSettings, 'canvasFormat'>): CanvasFormat {
  return settings.canvasFormat === 'square' ? 'square' : 'vertical';
}

export function canvasMetricsOf(settings: Pick<ProjectSettings, 'canvasFormat'>): CanvasMetrics {
  return canvasMetrics(canvasFormatOf(settings));
}

/** Width stays fixed at 1080 across presets. Kept for symmetry with canvasMetrics. */
export function canvasWidthFor(_format?: CanvasFormat | null): number {
  return CANVAS_WIDTH;
}

export function canvasHeightFor(format?: CanvasFormat | null): number {
  return format === 'square' ? SQUARE_CANVAS_SIZE : CANVAS_HEIGHT;
}
