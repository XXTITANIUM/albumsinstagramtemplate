import {
  DEFAULT_HEADLINE_FONT,
  headlineFontOption,
  normalizeHeadlineFont,
  type HeadlineFont,
} from '../../lib/typography';

let measureContext: CanvasRenderingContext2D | null | undefined;

function getMeasureContext(): CanvasRenderingContext2D | null {
  if (measureContext !== undefined) return measureContext;
  try {
    if (typeof document === 'undefined') {
      measureContext = null;
    } else {
      measureContext = document.createElement('canvas').getContext('2d');
    }
  } catch {
    measureContext = null;
  }
  return measureContext;
}

function estimateUppercaseWidth(text: string, fontSize: number, trackingEm: number): number {
  const characters = text.split('');
  const estimated = characters.reduce((total, char) => {
    if (char === ' ') return total + 0.24;
    if ('IL1.,:;!|'.includes(char)) return total + 0.25;
    if ('MW'.includes(char)) return total + 0.8;
    return total + 0.47;
  }, 0);
  return (estimated + trackingEm * Math.max(0, characters.length - 1)) * fontSize;
}

/**
 * Measure uppercase headline text in the chosen bundled display font at a
 * given size. Falls back to a glyph-width estimate when canvas is unavailable.
 */
export function measureHeadline(
  text: string,
  fontSize: number,
  trackingEm = 0,
  fontFamily: HeadlineFont | string = DEFAULT_HEADLINE_FONT,
): number {
  const upper = text.toUpperCase();
  const option = headlineFontOption(normalizeHeadlineFont(fontFamily));
  const ctx = getMeasureContext();
  if (ctx) {
    try {
      ctx.font = `${option.weight} ${fontSize}px ${option.stack}`;
      const withSpacing = ctx as CanvasRenderingContext2D & { letterSpacing?: string };
      if ('letterSpacing' in ctx) withSpacing.letterSpacing = `${trackingEm * fontSize}px`;
      const width = ctx.measureText(upper).width;
      if (Number.isFinite(width) && width > 0) return width;
    } catch {
      // Fall through to the heuristic below.
    }
  }
  return estimateUppercaseWidth(upper, fontSize, trackingEm);
}

/** Backwards-compatible Anton measurement helper used by existing tests. */
export function measureAnton(text: string, fontSize: number, trackingEm = 0): number {
  return measureHeadline(text, fontSize, trackingEm, 'Anton');
}

export interface HeadlineFitOptions {
  maxWidth: number;
  maxHeight: number;
  maxFontSize: number;
  /** Line height as a multiple of the font size. */
  lineHeight: number;
  /** Letter spacing in em (negative tightens). */
  trackingEm?: number;
  /** Never shrink below this size. Defaults to 24. */
  minFontSize?: number;
  /** Display font to measure; defaults to Anton. */
  fontFamily?: HeadlineFont | string;
}

/**
 * Find the largest headline font size at which every stacked headline line
 * fits the width and the whole block fits the height. Uses the chosen bundled
 * display font so previews and 1080x1350 exports stay identical.
 */
export function fitHeadlineFontSize(lines: string[], options: HeadlineFitOptions): number {
  const visibleLines = lines.filter((line) => line.trim().length > 0);
  if (visibleLines.length === 0) return options.maxFontSize;

  const trackingEm = options.trackingEm ?? 0;
  const fontFamily = normalizeHeadlineFont(options.fontFamily);
  const widestAt100 = Math.max(
    ...visibleLines.map((line) => measureHeadline(line, 100, trackingEm, fontFamily)),
  );

  const byWidth = widestAt100 > 0 ? (options.maxWidth / widestAt100) * 100 : options.maxFontSize;
  const byHeight = options.maxHeight / (visibleLines.length * options.lineHeight);
  const fitted = Math.min(options.maxFontSize, byWidth, byHeight);

  return Math.max(options.minFontSize ?? 24, Math.floor(fitted * 10) / 10);
}
