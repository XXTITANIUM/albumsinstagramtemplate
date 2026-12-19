import { fitHeadlineFontSize } from '../components/slides/fit';
import { canvasFormatOf, canvasMetrics } from './canvas';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  type CanvasFormat,
  type HypeLevel,
  type ProjectSettings,
  type Slide,
  type TextLayerAlign,
  type TextLayerOverride,
} from '../types/project';
import { chromeKicker, splitBrandLines, splitLines } from './utils';

/* -------------------------------------------------------------------------- */
/* Layout constants shared by the slide templates and the text-layer resolver */
/* -------------------------------------------------------------------------- */

/** Standard chrome positions on the vertical 1080x1350 canvas. */
export const CHROME_LAYOUT = {
  brandMarkLeft: 64,
  brandMarkTop: 56,
  brandMarkSize: 52,
  brandX: 132,
  brandY: 56,
  brandWidth: 430,
  brandFontSize: 23,
  brandLineHeight: 1.12,
  kickerX: 560,
  kickerY: 52,
  kickerWidth: 456,
  kickerLineHeight: 1.05,
  yearY: 84,
  yearFontSize: 56,
  yearLineHeight: 1,
} as const;

/** 1. Cover / title slide layout. */
export const COVER_LAYOUT = {
  textLeft: 96,
  textTop: 190,
  textWidth: 888,
  textHeight: 930,
  horizontalScale: 0.9,
  maxFontSize: 300,
  lineHeight: 0.92,
  trackingEm: -0.012,
} as const;

/** 2. Single album showcase layout. */
export const SHOWCASE_LAYOUT = {
  coverSize: 740,
  coverTop: 250,
  coverLeft: (CANVAS_WIDTH - 740) / 2,
  textX: 90,
  textWidth: 900,
  titleTop: 1020,
  titleLineHeight: 1.12,
  artistGap: 18,
  artistFontSize: 34,
  artistLineHeight: 1.22,
} as const;

/** 3. Editorial portrait layout. */
export const EDITORIAL_LAYOUT = {
  textLeft: 76,
  textRight: 76,
  textWidth: CANVAS_WIDTH - 76 - 76,
  /** Headline block bottom edge in canvas pixels (above the footer). */
  textBottom: 150,
  maxHeadlineHeight: 380,
  horizontalScale: 0.9,
  maxFontSize: 200,
  headlineLineHeight: 0.92,
  trackingEm: -0.012,
  dateFontSize: 22,
  dateLineHeight: 1.25,
  dateBarWidth: 42,
  dateBarGap: 16,
  dateGap: 26,
  footerX: 60,
  footerWidth: 960,
  footerFontSize: 20,
  footerLineHeight: 1.2,
  footerBottom: 84,
} as const;

/** 4. Featured hero layout. */
export const FEATURED_LAYOUT = {
  sideLeft: 56,
  sideRight: 56,
  barBottom: 118,
  coverSize: 164,
  coverGap: 24,
  textLeft: 56 + 164 + 24,
  textWidth: CANVAS_WIDTH - 56 - (56 + 164 + 24),
  artistFontSize: 32,
  artistLineHeight: 1.14,
  titleLineHeight: 1.06,
  artistGap: 8,
  metaFontSize: 18,
  metaLineHeight: 1.15,
  metaRowHeight: 24,
  metaGap: 14,
} as const;

/** 5. Top 5 ranking layout. */
export const TOP5_LAYOUT = {
  sideLeft: 64,
  sideRight: 64,
  contentWidth: CANVAS_WIDTH - 64 - 64,
  shortlistTop: 166,
  shortlistFontSize: 18,
  shortlistLineHeight: 1.2,
  shortlistBarWidth: 42,
  shortlistBarHeight: 4,
  shortlistBarGap: 16,
  shortlistX: 64 + 42 + 16,
  shortlistWidth: CANVAS_WIDTH - 64 - (64 + 42 + 16),
  headingTop: 194,
  headingFontSize: 80,
  headingLineHeight: 1,
  listTopWithHeading: 316,
  rowHeightWithHeading: 186,
  listTopNoHeading: 176,
  rowHeightNoHeading: 216,
  rankWidth: 78,
  rankFontSize: 56,
  coverSize: 118,
  textGap: 24,
  textLeft: 64 + 78 + 118 + 24,
  textWidth: CANVAS_WIDTH - 64 - (64 + 78 + 118 + 24),
  artistFontSize: 25,
  artistLineHeight: 1.16,
  titleFontSize: 34,
  titleLineHeight: 1.16,
  metaFontSize: 17,
  metaLineHeight: 1.15,
  stackHeight: 106,
  titleOffset: 33,
  metaOffset: 82,
} as const;

/* -------------------------------------------------------------------------- */
/* Layer model                                                                */
/* -------------------------------------------------------------------------- */

export type TextLayerGroup = 'Slide' | 'Chrome';

export interface TextLayerPatch {
  text?: string;
  x?: number;
  y?: number;
  fontSize?: number;
  align?: TextLayerAlign;
  lineHeight?: number;
}

export interface ResolvedTextLayer {
  id: string;
  label: string;
  group: TextLayerGroup;
  /** Current text (override or template default). */
  text: string;
  /** Template / settings derived default text. */
  defaultText: string;
  x: number;
  y: number;
  /** Fixed layer box width in canvas pixels (text alignment is relative to it). */
  width: number;
  fontSize: number;
  align: TextLayerAlign;
  lineHeight: number;
  defaultX: number;
  defaultY: number;
  defaultFontSize: number;
  defaultAlign: TextLayerAlign;
  defaultLineHeight: number;
  /** False for composite metadata rows whose copy comes from the album fields. */
  textEditable: boolean;
  overridden: boolean;
  textOverridden: boolean;
  geometryOverridden: boolean;
  /** Reference 1080×1350 geometry (used to store compact, format-independent overrides). */
  refX: number;
  refY: number;
  refFontSize: number;
  refDefaultX: number;
  refDefaultY: number;
  refDefaultFontSize: number;
}

interface LayerDefault {
  id: string;
  label: string;
  group: TextLayerGroup;
  text: string;
  x: number;
  y: number;
  width: number;
  fontSize: number;
  align: TextLayerAlign;
  lineHeight: number;
  textEditable?: boolean;
}

export const TEXT_LAYER_LIMITS = {
  minFontSize: 8,
  maxFontSize: 400,
  minLineHeight: 0.6,
  maxLineHeight: 2.4,
  maxTextLength: 600,
  minY: -20,
} as const;

function roundTo(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function clampNumber(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function clampLayerX(x: number, width: number): number {
  const min = -width + 60;
  const max = CANVAS_WIDTH - 60;
  return clampNumber(x, min, max);
}

export function clampLayerY(y: number, canvasHeight: number = CANVAS_HEIGHT): number {
  return clampNumber(y, TEXT_LAYER_LIMITS.minY, canvasHeight - 24);
}

export function sanitizeLayerText(text: string): string {
  return String(text ?? '').slice(0, TEXT_LAYER_LIMITS.maxTextLength);
}

export function clampFontSize(fontSize: number): number {
  return roundTo(
    clampNumber(fontSize, TEXT_LAYER_LIMITS.minFontSize, TEXT_LAYER_LIMITS.maxFontSize),
    1,
  );
}

export function clampLineHeight(lineHeight: number): number {
  return roundTo(
    clampNumber(lineHeight, TEXT_LAYER_LIMITS.minLineHeight, TEXT_LAYER_LIMITS.maxLineHeight),
    2,
  );
}

/** Estimate how many lines a wrapped body-font string needs for default spacing. */
export function estimateWrappedLines(
  text: string,
  fontSize: number,
  width: number,
  averageCharEm = 0.56,
): number {
  const charsPerLine = Math.max(4, Math.floor(width / (fontSize * averageCharEm)));
  return text
    .split(/\r?\n/)
    .reduce((total, line) => total + Math.max(1, Math.ceil(line.trim().length / charsPerLine)), 0);
}

function sourceLines(text: string, fallback: string[]): string[] {
  const lines = splitLines(text);
  return lines.length > 0 ? lines : fallback;
}

function showcaseTitleFontSize(title: string): number {
  return title.length > 44 ? 38 : title.length > 28 ? 46 : 54;
}

function featuredTitleFontSize(title: string): number {
  return title.length > 34 ? 36 : title.length > 24 ? 42 : 50;
}

function chromeKickerFontSize(kicker: string): number {
  return kicker.length > 30 ? 18 : kicker.length > 22 ? 21 : 26;
}

function metadataSummary(
  genre: string,
  country: string,
  hype: HypeLevel,
  projection: number,
): string {
  return `${genre || 'ALTERNATIVE'} · ${country || 'USA'} · HYPE ${hype} · PROJECTION ${projection}`.toUpperCase();
}

/** Template-owned editable text layers with their default geometry. */
function templateLayers(slide: Slide, settings: ProjectSettings): LayerDefault[] {
  switch (slide.type) {
    case 'cover': {
      const lines = sourceLines(slide.headline, ['YOUR HEADLINE']).map((line) => line.toUpperCase());
      const fontSize = fitHeadlineFontSize(lines, {
        maxWidth: COVER_LAYOUT.textWidth / COVER_LAYOUT.horizontalScale,
        maxHeight: COVER_LAYOUT.textHeight,
        maxFontSize: COVER_LAYOUT.maxFontSize,
        lineHeight: COVER_LAYOUT.lineHeight,
        trackingEm: COVER_LAYOUT.trackingEm,
        fontFamily: settings.headlineFont,
      });
      return [
        {
          id: 'headline',
          label: 'Cover headline',
          group: 'Slide',
          text: lines.join('\n'),
          x: COVER_LAYOUT.textLeft,
          y: COVER_LAYOUT.textTop,
          width: COVER_LAYOUT.textWidth,
          fontSize,
          align: 'left',
          lineHeight: COVER_LAYOUT.lineHeight,
        },
      ];
    }
    case 'showcase': {
      const title = slide.title.trim() || 'Untitled album';
      const artist = slide.artist.trim().toUpperCase() || 'ARTIST NAME';
      const titleFontSize = showcaseTitleFontSize(title);
      const titleLines = estimateWrappedLines(title, titleFontSize, SHOWCASE_LAYOUT.textWidth);
      const artistY = Math.round(
        SHOWCASE_LAYOUT.titleTop +
          titleLines * titleFontSize * SHOWCASE_LAYOUT.titleLineHeight +
          SHOWCASE_LAYOUT.artistGap,
      );
      return [
        {
          id: 'title',
          label: 'Album title',
          group: 'Slide',
          text: title,
          x: SHOWCASE_LAYOUT.textX,
          y: SHOWCASE_LAYOUT.titleTop,
          width: SHOWCASE_LAYOUT.textWidth,
          fontSize: titleFontSize,
          align: 'center',
          lineHeight: SHOWCASE_LAYOUT.titleLineHeight,
        },
        {
          id: 'artist',
          label: 'Artist billing',
          group: 'Slide',
          text: artist,
          x: SHOWCASE_LAYOUT.textX,
          y: artistY,
          width: SHOWCASE_LAYOUT.textWidth,
          fontSize: SHOWCASE_LAYOUT.artistFontSize,
          align: 'center',
          lineHeight: SHOWCASE_LAYOUT.artistLineHeight,
        },
      ];
    }
    case 'editorial': {
      const headlineLines = sourceLines(slide.headline, ['NEW ALBUMS', 'OUT TODAY']).map((line) =>
        line.toUpperCase(),
      );
      const fontSize = fitHeadlineFontSize(headlineLines, {
        maxWidth: EDITORIAL_LAYOUT.textWidth / EDITORIAL_LAYOUT.horizontalScale,
        maxHeight: EDITORIAL_LAYOUT.maxHeadlineHeight,
        maxFontSize: EDITORIAL_LAYOUT.maxFontSize,
        lineHeight: EDITORIAL_LAYOUT.headlineLineHeight,
        trackingEm: EDITORIAL_LAYOUT.trackingEm,
        fontFamily: settings.headlineFont,
      });
      const headlineHeight = headlineLines.length * fontSize * EDITORIAL_LAYOUT.headlineLineHeight;
      const headlineY = Math.round(
        CANVAS_HEIGHT - EDITORIAL_LAYOUT.textBottom - headlineHeight,
      );
      const dateY = Math.round(
        headlineY - EDITORIAL_LAYOUT.dateGap - EDITORIAL_LAYOUT.dateFontSize * EDITORIAL_LAYOUT.dateLineHeight,
      );
      const dateText =
        slide.dateLabel.trim().toUpperCase() || 'WEEK 50 · FRIDAY, DECEMBER 11';
      const dateBarSpace = EDITORIAL_LAYOUT.dateBarWidth + EDITORIAL_LAYOUT.dateBarGap;
      const footerY = Math.round(
        CANVAS_HEIGHT -
          EDITORIAL_LAYOUT.footerBottom -
          EDITORIAL_LAYOUT.footerFontSize * EDITORIAL_LAYOUT.footerLineHeight,
      );
      return [
        {
          id: 'date',
          label: 'Date line',
          group: 'Slide',
          text: dateText,
          x: EDITORIAL_LAYOUT.textLeft + dateBarSpace,
          y: dateY,
          width: EDITORIAL_LAYOUT.textWidth - dateBarSpace,
          fontSize: EDITORIAL_LAYOUT.dateFontSize,
          align: 'left',
          lineHeight: EDITORIAL_LAYOUT.dateLineHeight,
        },
        {
          id: 'headline',
          label: 'Editorial headline',
          group: 'Slide',
          text: headlineLines.join('\n'),
          x: EDITORIAL_LAYOUT.textLeft,
          y: headlineY,
          width: EDITORIAL_LAYOUT.textWidth,
          fontSize,
          align: 'left',
          lineHeight: EDITORIAL_LAYOUT.headlineLineHeight,
        },
        {
          id: 'footer',
          label: 'Footer branding',
          group: 'Slide',
          text: settings.brandName.trim() || 'THE ALBUMS COLLECTOR',
          x: EDITORIAL_LAYOUT.footerX,
          y: footerY,
          width: EDITORIAL_LAYOUT.footerWidth,
          fontSize: EDITORIAL_LAYOUT.footerFontSize,
          align: 'center',
          lineHeight: EDITORIAL_LAYOUT.footerLineHeight,
        },
      ];
    }
    case 'featured': {
      const artist = slide.artist.trim().toUpperCase() || 'ARTIST NAME';
      const title = slide.title.trim() || 'Untitled album';
      const titleFontSize = featuredTitleFontSize(title);
      const titleLines = estimateWrappedLines(title, titleFontSize, FEATURED_LAYOUT.textWidth);
      const titleHeight = titleLines * titleFontSize * FEATURED_LAYOUT.titleLineHeight;
      const contentBottom = CANVAS_HEIGHT - FEATURED_LAYOUT.barBottom;
      const metadataY = Math.round(contentBottom - FEATURED_LAYOUT.metaRowHeight);
      const titleY = Math.round(metadataY - FEATURED_LAYOUT.metaGap - titleHeight);
      const artistY = Math.round(
        titleY - FEATURED_LAYOUT.artistGap - FEATURED_LAYOUT.artistFontSize * FEATURED_LAYOUT.artistLineHeight,
      );
      return [
        {
          id: 'artist',
          label: 'Artist name',
          group: 'Slide',
          text: artist,
          x: FEATURED_LAYOUT.textLeft,
          y: artistY,
          width: FEATURED_LAYOUT.textWidth,
          fontSize: FEATURED_LAYOUT.artistFontSize,
          align: 'left',
          lineHeight: FEATURED_LAYOUT.artistLineHeight,
        },
        {
          id: 'title',
          label: 'Album title',
          group: 'Slide',
          text: title,
          x: FEATURED_LAYOUT.textLeft,
          y: titleY,
          width: FEATURED_LAYOUT.textWidth,
          fontSize: titleFontSize,
          align: 'left',
          lineHeight: FEATURED_LAYOUT.titleLineHeight,
        },
        {
          id: 'metadata',
          label: 'Metadata line',
          group: 'Slide',
          text: metadataSummary(slide.genre, slide.country, slide.hype, slide.projection),
          x: FEATURED_LAYOUT.textLeft,
          y: metadataY,
          width: FEATURED_LAYOUT.textWidth,
          fontSize: FEATURED_LAYOUT.metaFontSize,
          align: 'left',
          lineHeight: FEATURED_LAYOUT.metaLineHeight,
          textEditable: false,
        },
      ];
    }
    case 'top5': {
      const items = slide.items.slice(0, 5);
      const heading = (slide.heading ?? '').trim();
      const listTop = heading ? TOP5_LAYOUT.listTopWithHeading : TOP5_LAYOUT.listTopNoHeading;
      const rowHeight = heading ? TOP5_LAYOUT.rowHeightWithHeading : TOP5_LAYOUT.rowHeightNoHeading;
      const layers: LayerDefault[] = [];

      if (heading) {
        layers.push(
          {
            id: 'shortlist',
            label: 'Shortlist label',
            group: 'Slide',
            text: `THE SHORTLIST · ${items.length} ${items.length === 1 ? 'ALBUM' : 'ALBUMS'}`.toUpperCase(),
            x: TOP5_LAYOUT.shortlistX,
            y: TOP5_LAYOUT.shortlistTop,
            width: TOP5_LAYOUT.shortlistWidth,
            fontSize: TOP5_LAYOUT.shortlistFontSize,
            align: 'left',
            lineHeight: TOP5_LAYOUT.shortlistLineHeight,
          },
          {
            id: 'heading',
            label: 'Section heading',
            group: 'Slide',
            text: heading,
            x: TOP5_LAYOUT.sideLeft,
            y: TOP5_LAYOUT.headingTop,
            width: TOP5_LAYOUT.contentWidth,
            fontSize: TOP5_LAYOUT.headingFontSize,
            align: 'left',
            lineHeight: TOP5_LAYOUT.headingLineHeight,
          },
        );
      }

      const stackTop = Math.round((rowHeight - TOP5_LAYOUT.stackHeight) / 2);
      const rankTop = Math.round((rowHeight - TOP5_LAYOUT.rankFontSize) / 2);
      items.forEach((item, index) => {
        const rowTop = listTop + index * rowHeight;
        const artist = item.artist.trim().toUpperCase() || 'ARTIST NAME';
        const title = item.title.trim() || 'Album title';
        layers.push(
          {
            id: `row.${index}.rank`,
            label: `Row ${index + 1} rank`,
            group: 'Slide',
            text: String(index + 1).padStart(2, '0'),
            x: TOP5_LAYOUT.sideLeft,
            y: rowTop + rankTop,
            width: TOP5_LAYOUT.rankWidth,
            fontSize: TOP5_LAYOUT.rankFontSize,
            align: 'left',
            lineHeight: 1,
          },
          {
            id: `row.${index}.artist`,
            label: `Row ${index + 1} artist`,
            group: 'Slide',
            text: artist,
            x: TOP5_LAYOUT.textLeft,
            y: rowTop + stackTop,
            width: TOP5_LAYOUT.textWidth,
            fontSize: TOP5_LAYOUT.artistFontSize,
            align: 'left',
            lineHeight: TOP5_LAYOUT.artistLineHeight,
          },
          {
            id: `row.${index}.title`,
            label: `Row ${index + 1} album title`,
            group: 'Slide',
            text: title,
            x: TOP5_LAYOUT.textLeft,
            y: rowTop + stackTop + TOP5_LAYOUT.titleOffset,
            width: TOP5_LAYOUT.textWidth,
            fontSize: TOP5_LAYOUT.titleFontSize,
            align: 'left',
            lineHeight: TOP5_LAYOUT.titleLineHeight,
          },
          {
            id: `row.${index}.meta`,
            label: `Row ${index + 1} metadata`,
            group: 'Slide',
            text: metadataSummary(item.genre, item.country, item.hype, item.projection),
            x: TOP5_LAYOUT.textLeft,
            y: rowTop + stackTop + TOP5_LAYOUT.metaOffset,
            width: TOP5_LAYOUT.textWidth,
            fontSize: TOP5_LAYOUT.metaFontSize,
            align: 'left',
            lineHeight: TOP5_LAYOUT.metaLineHeight,
            textEditable: false,
          },
        );
      });
      return layers;
    }
    default:
      return [];
  }
}

/** Standard chrome text layers: stacked brand wordmark, project kicker and year. */
function chromeLayers(settings: ProjectSettings, projectName?: string): LayerDefault[] {
  const kicker = chromeKicker(projectName);
  return [
    {
      id: 'chrome.brand',
      label: 'Brand wordmark',
      group: 'Chrome',
      text: splitBrandLines(settings.brandName).join('\n'),
      x: CHROME_LAYOUT.brandX,
      y: CHROME_LAYOUT.brandY,
      width: CHROME_LAYOUT.brandWidth,
      fontSize: CHROME_LAYOUT.brandFontSize,
      align: 'left',
      lineHeight: CHROME_LAYOUT.brandLineHeight,
    },
    {
      id: 'chrome.kicker',
      label: 'Project kicker',
      group: 'Chrome',
      text: kicker,
      x: CHROME_LAYOUT.kickerX,
      y: CHROME_LAYOUT.kickerY,
      width: CHROME_LAYOUT.kickerWidth,
      fontSize: chromeKickerFontSize(kicker),
      align: 'right',
      lineHeight: CHROME_LAYOUT.kickerLineHeight,
    },
    {
      id: 'chrome.year',
      label: 'Year line',
      group: 'Chrome',
      text: settings.year.trim(),
      x: CHROME_LAYOUT.kickerX,
      y: CHROME_LAYOUT.yearY,
      width: CHROME_LAYOUT.kickerWidth,
      fontSize: CHROME_LAYOUT.yearFontSize,
      align: 'right',
      lineHeight: CHROME_LAYOUT.yearLineHeight,
    },
  ];
}

function resolveLayer(
  def: LayerDefault,
  rawOverride: TextLayerOverride | undefined,
  format: CanvasFormat,
): ResolvedTextLayer {
  const { ratio } = canvasMetrics(format);
  const textEditable = def.textEditable !== false;
  const override = rawOverride && typeof rawOverride === 'object' ? rawOverride : undefined;
  // Overrides are stored in the reference 1080×1350 coordinate system so the
  // same slide can switch between vertical and square without losing positions.
  const refX = isFiniteNumber(override?.x) ? clampLayerX(override!.x!, def.width) : def.x;
  const refY = isFiniteNumber(override?.y) ? clampLayerY(override!.y!) : def.y;
  const refFontSize = isFiniteNumber(override?.fontSize)
    ? clampFontSize(override!.fontSize!)
    : def.fontSize;
  const align: TextLayerAlign =
    override?.align === 'left' || override?.align === 'center' || override?.align === 'right'
      ? override.align
      : def.align;
  const lineHeight = isFiniteNumber(override?.lineHeight)
    ? clampLineHeight(override!.lineHeight!)
    : def.lineHeight;
  const text =
    textEditable && typeof override?.text === 'string'
      ? sanitizeLayerText(override.text)
      : def.text;

  const defaultX = roundTo(def.x, 1);
  const defaultY = roundTo(def.y * ratio, 1);
  const defaultFontSize = roundTo(def.fontSize * ratio, 1);
  const defaultLineHeight = roundTo(def.lineHeight, 2);
  const roundedX = roundTo(refX, 1);
  const roundedRefY = roundTo(refY, 1);
  const roundedRefFontSize = roundTo(refFontSize, 1);
  const roundedY = roundTo(refY * ratio, 1);
  const roundedFontSize = roundTo(refFontSize * ratio, 1);
  const roundedLineHeight = roundTo(lineHeight, 2);

  const textOverridden = textEditable && text !== def.text;
  const geometryOverridden =
    Math.abs(roundedX - def.x) > 0.05 ||
    Math.abs(roundedRefY - def.y) > 0.05 ||
    Math.abs(roundedRefFontSize - def.fontSize) > 0.05 ||
    align !== def.align ||
    Math.abs(roundedLineHeight - def.lineHeight) > 0.005;

  return {
    id: def.id,
    label: def.label,
    group: def.group,
    text,
    defaultText: def.text,
    x: roundedX,
    y: roundedY,
    width: def.width,
    fontSize: roundedFontSize,
    align,
    lineHeight: roundedLineHeight,
    defaultX,
    defaultY,
    defaultFontSize,
    defaultAlign: def.align,
    defaultLineHeight,
    textEditable,
    overridden: geometryOverridden || textOverridden,
    textOverridden,
    geometryOverridden,
    refX: roundedX,
    refY: roundedRefY,
    refFontSize: roundedRefFontSize,
    refDefaultX: def.x,
    refDefaultY: def.y,
    refDefaultFontSize: def.fontSize,
  };
}

/**
 * Resolve every text layer for a slide: template geometry + text, chrome
 * layers and per-slide overrides. Used by the renderer, inspector and exporter
 * so the live canvas and exports always agree.
 */
export function resolveSlideTextLayers(
  slide: Slide,
  settings: ProjectSettings,
  projectName?: string,
): ResolvedTextLayer[] {
  const overrides = slide.textOverrides ?? {};
  const format = canvasFormatOf(settings);
  return [
    ...templateLayers(slide, settings),
    ...chromeLayers(settings, projectName),
  ].map((def) => resolveLayer(def, overrides[def.id], format));
}

export function findTextLayer(
  layers: ResolvedTextLayer[],
  layerId: string | null | undefined,
): ResolvedTextLayer | undefined {
  if (!layerId) return undefined;
  return layers.find((layer) => layer.id === layerId);
}

interface LayerValues {
  text: string;
  x: number;
  y: number;
  fontSize: number;
  align: TextLayerAlign;
  lineHeight: number;
}

function writeResolvedLayer(
  slide: Slide,
  layer: ResolvedTextLayer,
  values: LayerValues,
  format: CanvasFormat,
): Slide {
  const { ratio, height } = canvasMetrics(format);
  const x = roundTo(clampLayerX(values.x, layer.width), 1);
  const y = roundTo(clampLayerY(values.y, height), 1);
  const fontSize = clampFontSize(values.fontSize);
  const lineHeight = clampLineHeight(values.lineHeight);
  const align = values.align;
  const text = layer.textEditable ? sanitizeLayerText(values.text) : layer.defaultText;

  // Overrides live in the reference 1080×1350 coordinate system so switching
  // between square and vertical keeps the same relative text position.
  const refX = roundTo(x, 1);
  const refY = roundTo(ratio > 0 ? y / ratio : y, 1);
  const refFontSize = roundTo(ratio > 0 ? fontSize / ratio : fontSize, 1);

  // Sparse override: only store what actually differs from the template
  // defaults, so untouched geometry keeps auto-fitting when copy changes.
  const override: TextLayerOverride = {};
  if (Math.abs(refX - layer.refDefaultX) > 0.05) override.x = refX;
  if (Math.abs(refY - layer.refDefaultY) > 0.05) override.y = refY;
  if (Math.abs(refFontSize - layer.refDefaultFontSize) > 0.05) override.fontSize = refFontSize;
  if (align !== layer.defaultAlign) override.align = align;
  if (Math.abs(lineHeight - layer.defaultLineHeight) > 0.005) override.lineHeight = lineHeight;
  if (layer.textEditable && text !== layer.defaultText) override.text = text;

  const atDefaults = Object.keys(override).length === 0;
  const textOverrides: Record<string, TextLayerOverride> = { ...(slide.textOverrides ?? {}) };
  if (atDefaults) delete textOverrides[layer.id];
  else textOverrides[layer.id] = override;

  if (Object.keys(textOverrides).length === 0) {
    const { textOverrides: _discard, ...rest } = slide;
    return rest as Slide;
  }
  return { ...slide, textOverrides };
}

/** Apply a geometry and/or text patch to one layer, storing normalized overrides. */
export function patchSlideTextLayer(
  slide: Slide,
  settings: ProjectSettings,
  projectName: string | undefined,
  layerId: string,
  patch: TextLayerPatch,
): Slide {
  const layer = findTextLayer(resolveSlideTextLayers(slide, settings, projectName), layerId);
  if (!layer) return slide;

  const format = canvasFormatOf(settings);
  const { height } = canvasMetrics(format);
  const values: LayerValues = {
    text: layer.text,
    x: layer.x,
    y: layer.y,
    fontSize: layer.fontSize,
    align: layer.align,
    lineHeight: layer.lineHeight,
  };

  if (isFiniteNumber(patch.x)) values.x = clampLayerX(patch.x, layer.width);
  if (isFiniteNumber(patch.y)) values.y = clampLayerY(patch.y, height);
  if (isFiniteNumber(patch.fontSize)) values.fontSize = clampFontSize(patch.fontSize);
  if (isFiniteNumber(patch.lineHeight)) values.lineHeight = clampLineHeight(patch.lineHeight);
  if (patch.align === 'left' || patch.align === 'center' || patch.align === 'right') {
    values.align = patch.align;
  }
  if (typeof patch.text === 'string' && layer.textEditable) {
    values.text = sanitizeLayerText(patch.text);
  }

  return writeResolvedLayer(slide, layer, values, format);
}

function mirrorLayerTextToFields(slide: Slide, layerId: string, text: string): Slide {
  switch (slide.type) {
    case 'cover':
      if (layerId === 'headline') return { ...slide, headline: text.slice(0, 400) };
      return slide;
    case 'showcase':
      if (layerId === 'title') return { ...slide, title: text.slice(0, 140) };
      if (layerId === 'artist') return { ...slide, artist: text.toUpperCase().slice(0, 120) };
      return slide;
    case 'editorial':
      if (layerId === 'date') return { ...slide, dateLabel: text.toUpperCase().slice(0, 100) };
      if (layerId === 'headline') return { ...slide, headline: text.slice(0, 400) };
      return slide;
    case 'featured':
      if (layerId === 'artist') return { ...slide, artist: text.toUpperCase().slice(0, 120) };
      if (layerId === 'title') return { ...slide, title: text.slice(0, 140) };
      return slide;
    case 'top5': {
      if (layerId === 'heading') return { ...slide, heading: text.toUpperCase().slice(0, 80) };
      const rowMatch = layerId.match(/^row\.(\d+)\.(artist|title)$/);
      if (!rowMatch) return slide;
      const index = Number(rowMatch[1]);
      if (!Number.isInteger(index) || index < 0 || index >= slide.items.length) return slide;
      const field = rowMatch[2] as 'artist' | 'title';
      const value =
        field === 'artist' ? text.toUpperCase().slice(0, 120) : text.slice(0, 140);
      return {
        ...slide,
        items: slide.items.map((item, itemIndex) =>
          itemIndex === index ? { ...item, [field]: value } : item,
        ),
      };
    }
    default:
      return slide;
  }
}

/**
 * Change a layer's text from either the canvas selection panel or the regular
 * template fields. Layers backed by template fields update the field too (so
 * thumbnails, labels and the template editor stay in sync); the exact text is
 * kept as a text override when it differs from the derived template default.
 */
export function setSlideTextLayerText(
  slide: Slide,
  settings: ProjectSettings,
  projectName: string | undefined,
  layerId: string,
  text: string,
): Slide {
  const layer = findTextLayer(resolveSlideTextLayers(slide, settings, projectName), layerId);
  if (!layer || !layer.textEditable) return slide;
  const sanitized = sanitizeLayerText(text);
  const mirrored = mirrorLayerTextToFields(slide, layerId, sanitized);
  return patchSlideTextLayer(mirrored, settings, projectName, layerId, { text: sanitized });
}

/** Remove only the text part of a layer override, keeping any geometry changes. */
export function clearSlideLayerTextOverride(slide: Slide, layerId: string): Slide {
  const overrides = slide.textOverrides;
  const existing = overrides?.[layerId];
  if (!overrides || !existing || existing.text === undefined) return slide;
  const { text: _discard, ...remainingOverride } = existing;
  const next: Record<string, TextLayerOverride> = { ...overrides };
  if (Object.keys(remainingOverride).length > 0) next[layerId] = remainingOverride;
  else delete next[layerId];
  if (Object.keys(next).length === 0) {
    const { textOverrides: _discarded, ...rest } = slide;
    return rest as Slide;
  }
  return { ...slide, textOverrides: next };
}

/** Clear text overrides for the given layers (used when project settings change). */
export function clearSlideLayerTextOverrides(slide: Slide, layerIds: readonly string[]): Slide {
  return layerIds.reduce((current, layerId) => clearSlideLayerTextOverride(current, layerId), slide);
}

/**
 * Reset a layer's position, font size, alignment and line height to template
 * defaults while preserving any edited text. Removes the override entirely
 * when the layer has no remaining differences.
 */
export function resetSlideTextLayerGeometry(
  slide: Slide,
  settings: ProjectSettings,
  projectName: string | undefined,
  layerId: string,
): Slide {
  const layer = findTextLayer(resolveSlideTextLayers(slide, settings, projectName), layerId);
  if (!layer) return slide;
  return writeResolvedLayer(slide, layer, {
    text: layer.text,
    x: layer.defaultX,
    y: layer.defaultY,
    fontSize: layer.defaultFontSize,
    align: layer.defaultAlign,
    lineHeight: layer.defaultLineHeight,
  }, canvasFormatOf(settings));
}
