import {
  HYPE_LEVELS,
  type BatchImportAlbum,
  type HypeLevel,
  type Project,
  type ProjectSettings,
  type Slide,
  type SlideType,
  type TextLayerOverride,
  type Top5Item,
} from '../types/project';
import { normalizeCanvasFormat } from './canvas';
import { createEmptyTop5Items, makeId } from './factories';
import { normalizeVideoEdit } from './videoEdit';
import {
  clampFontSize,
  clampLayerX,
  clampLayerY,
  clampLineHeight,
  sanitizeLayerText,
} from './textLayers';
import {
  DEFAULT_ACCENT,
  DEFAULT_BRAND,
  DEFAULT_YEAR,
  normalizeHexColor,
} from './style';
import { normalizeBodyFont, normalizeHeadlineFont } from './typography';
import { clamp } from './utils';

export class ProjectValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProjectValidationError';
  }
}

const SLIDE_TYPE_SET = new Set<SlideType>(['cover', 'showcase', 'editorial', 'featured', 'top5']);
const MAX_SLIDES = 80;
const MAX_IMPORT_ITEMS = 60;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asString(value: unknown): string | undefined {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return undefined;
}

function firstString(record: Record<string, unknown>, keys: string[]): string | undefined {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'string' && value.trim().length > 0) return value;
  }
  return undefined;
}

function cleanText(value: unknown, fallback: string, maxLength = 200): string {
  const text = asString(value);
  const trimmed = text === undefined ? '' : text.trim();
  return trimmed.length > 0 ? trimmed.slice(0, maxLength) : fallback;
}

function normalizeImage(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function normalizeHype(value: unknown, fallback: HypeLevel = 'MODERATE'): HypeLevel {
  if (typeof value !== 'string') return fallback;
  const normalized = value
    .trim()
    .toUpperCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ');
  if (normalized === 'VERYLOW') return 'VERY LOW';
  if (normalized === 'MEDIUM' || normalized === 'MID' || normalized === 'AVERAGE') return 'MODERATE';
  return (HYPE_LEVELS as readonly string[]).includes(normalized) ? (normalized as HypeLevel) : fallback;
}

function normalizeProjection(value: unknown, fallback = 50): number {
  if (value === undefined || value === null) return fallback;
  if (typeof value === 'string' && value.trim() === '') return fallback;
  const number = typeof value === 'number' ? value : Number(String(value).replace('%', '').trim());
  if (!Number.isFinite(number)) return fallback;
  return clamp(Math.round(number), 1, 100);
}

function normalizeWatermark(value: unknown, fallback: number): number {
  const number = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.round(clamp(number, 0, 0.6) * 1000) / 1000;
}

function normalizeBoolean(value: unknown): boolean | undefined {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') {
    if (value === 1) return true;
    if (value === 0) return false;
    return undefined;
  }
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1' || normalized === 'on') return true;
    if (normalized === 'false' || normalized === '0' || normalized === 'off') return false;
  }
  return undefined;
}

function normalizeVideoVolume(value: unknown): number | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value === 'string' && value.trim() === '') return undefined;
  const number = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(number)) return undefined;
  return Math.round(clamp(number, 0, 1) * 100) / 100;
}

const TEXT_LAYER_ID_PATTERN =
  /^(headline|title|artist|date|footer|metadata|shortlist|heading|chrome\.(brand|kicker|year)|row\.\d+\.(rank|artist|title|meta))$/;

function normalizeTextOverrides(value: unknown): Record<string, TextLayerOverride> | undefined {
  if (!isRecord(value)) return undefined;
  const overrides: Record<string, TextLayerOverride> = {};
  let kept = 0;
  for (const [layerId, raw] of Object.entries(value)) {
    if (kept >= 80) break;
    if (!TEXT_LAYER_ID_PATTERN.test(layerId) || !isRecord(raw)) continue;
    const override: TextLayerOverride = {};
    if (typeof raw.text === 'string') override.text = sanitizeLayerText(raw.text);
    if (typeof raw.x === 'number' && Number.isFinite(raw.x)) {
      override.x = Math.round(clampLayerX(raw.x, 1080) * 10) / 10;
    }
    if (typeof raw.y === 'number' && Number.isFinite(raw.y)) {
      override.y = Math.round(clampLayerY(raw.y) * 10) / 10;
    }
    if (typeof raw.fontSize === 'number' && Number.isFinite(raw.fontSize)) {
      override.fontSize = clampFontSize(raw.fontSize);
    }
    if (typeof raw.align === 'string') {
      const align = raw.align.trim().toLowerCase();
      if (align === 'left' || align === 'center' || align === 'right') override.align = align;
    }
    if (typeof raw.lineHeight === 'number' && Number.isFinite(raw.lineHeight)) {
      override.lineHeight = clampLineHeight(raw.lineHeight);
    }
    if (Object.keys(override).length > 0) {
      overrides[layerId] = override;
      kept += 1;
    }
  }
  return kept > 0 ? overrides : undefined;
}

function normalizeSettings(raw: unknown): ProjectSettings {
  const record = isRecord(raw) ? raw : {};
  const rawYear = asString(record.year);
  // Keep the default vertical preset implicit so project files written before
  // canvas presets existed normalise to the exact same shape.
  const canvasFormat = normalizeCanvasFormat(
    record.canvasFormat ?? record.canvas_format ?? record.canvas ?? record.format,
  );
  return {
    // Explicitly blank years stay blank (hidden on slides); only a missing year defaults.
    year: rawYear === undefined ? DEFAULT_YEAR : rawYear.trim().slice(0, 12),
    brandName: cleanText(record.brandName, DEFAULT_BRAND, 48).toUpperCase(),
    accentColor: normalizeHexColor(record.accentColor, DEFAULT_ACCENT),
    headlineFont: normalizeHeadlineFont(record.headlineFont ?? record.headline_font),
    bodyFont: normalizeBodyFont(record.bodyFont ?? record.body_font),
    ...(canvasFormat === 'square' ? { canvasFormat } : {}),
  };
}

export function normalizeTop5Item(
  raw: unknown,
  index: number,
  options: { freshId?: boolean } = {},
): Top5Item {
  if (!isRecord(raw)) {
    throw new ProjectValidationError(`Album ${index + 1} in the Top 5 slide is not a valid object.`);
  }
  const rawId = asString(raw.id);
  return {
    id: !options.freshId && rawId && rawId.trim() ? rawId.trim() : makeId('album'),
    title: cleanText(firstString(raw, ['title', 'album', 'albumTitle', 'name']), `Album ${index + 1}`, 140),
    artist: cleanText(firstString(raw, ['artist', 'band', 'artistName']), 'Artist name', 120),
    coverImage: normalizeImage(
      firstString(raw, ['coverImage', 'cover_image', 'cover', 'artwork', 'image', 'artworkUrl']),
    ),
    genre: cleanText(firstString(raw, ['genre', 'style']), 'ALTERNATIVE', 40).toUpperCase(),
    country: cleanText(firstString(raw, ['country', 'origin']), 'USA', 40).toUpperCase(),
    hype: normalizeHype(raw.hype ?? raw.hypeLevel),
    projection: normalizeProjection(raw.projection ?? raw.projectionScore ?? raw.score, 50),
  };
}

function normalizeSlide(raw: unknown, index: number, usedIds: Set<string>): Slide {
  if (!isRecord(raw)) {
    throw new ProjectValidationError(`Slide ${index + 1} is not a valid object.`);
  }

  const rawType = (asString(raw.type) ?? asString(raw.template) ?? '').trim().toLowerCase();
  if (!SLIDE_TYPE_SET.has(rawType as SlideType)) {
    throw new ProjectValidationError(
      `Slide ${index + 1} has an unknown template "${rawType || 'missing'}". Use cover, showcase, editorial, featured or top5.`,
    );
  }
  const type = rawType as SlideType;

  let id = asString(raw.id)?.trim() ?? '';
  if (!id || usedIds.has(id)) id = makeId('slide');
  usedIds.add(id);

  const backgroundImage = normalizeImage(raw.backgroundImage ?? raw.background_image ?? raw.background);
  const slide: Slide = (() => {
    switch (type) {
      case 'cover':
        return {
          id,
          type: 'cover' as const,
          headline: cleanText(raw.headline, 'THE BEST\nROCK\nALBUMS\nOF THE YEAR', 400),
          backgroundImage,
          watermarkOpacity: normalizeWatermark(raw.watermarkOpacity, 0.26),
        };
      case 'showcase':
        return {
          id,
          type: 'showcase' as const,
          title: cleanText(raw.title ?? raw.album, 'New Album', 140),
          artist: cleanText(raw.artist, 'ARTIST NAME', 120).toUpperCase(),
          coverImage: normalizeImage(
            firstString(raw, ['coverImage', 'cover_image', 'cover', 'artwork', 'image']),
          ),
          backgroundImage,
          watermarkOpacity: normalizeWatermark(raw.watermarkOpacity, 0.16),
        };
      case 'editorial':
        return {
          id,
          type: 'editorial' as const,
          dateLabel: cleanText(raw.dateLabel ?? raw.date, 'WEEK 50 · FRIDAY, DECEMBER 11', 100).toUpperCase(),
          headline: cleanText(raw.headline, 'NEW ALBUMS\nOUT TODAY', 400),
          backgroundImage,
          watermarkOpacity: normalizeWatermark(raw.watermarkOpacity, 0.16),
        };
      case 'featured':
        return {
          id,
          type: 'featured' as const,
          artist: cleanText(raw.artist, 'ARTIST NAME', 120).toUpperCase(),
          title: cleanText(raw.title ?? raw.album, 'New Album', 140),
          coverImage: normalizeImage(
            firstString(raw, ['coverImage', 'cover_image', 'cover', 'artwork', 'image']),
          ),
          backgroundImage,
          genre: cleanText(raw.genre, 'ALTERNATIVE', 40).toUpperCase(),
          country: cleanText(raw.country, 'USA', 40).toUpperCase(),
          hype: normalizeHype(raw.hype ?? raw.hypeLevel),
          projection: normalizeProjection(raw.projection ?? raw.projectionScore ?? raw.score, 72),
          watermarkOpacity: normalizeWatermark(raw.watermarkOpacity, 0.16),
        };
      case 'top5': {
        const rawItems = Array.isArray(raw.items) ? raw.items.slice(0, 5) : [];
        const items = rawItems.map((item, itemIndex) => normalizeTop5Item(item, itemIndex));
        const rawHeading = asString(raw.heading);
        return {
          id,
          type: 'top5' as const,
          // Missing heading → default; explicit "" or whitespace stays empty so it can hide the heading.
          heading: rawHeading === undefined ? 'TOP 5 ALBUMS' : rawHeading.trim().slice(0, 80),
          items: items.length > 0 ? items : createEmptyTop5Items(5),
          backgroundImage,
          watermarkOpacity: normalizeWatermark(raw.watermarkOpacity, 0.12),
        };
      }
    }
  })();

  // Preserve explicit per-slide video sound settings while keeping older project
  // files (which omit them) byte-for-byte equivalent after normalisation.
  const videoSound = normalizeBoolean(raw.videoSound ?? raw.video_sound);
  const videoVolume = normalizeVideoVolume(raw.videoVolume ?? raw.video_volume);
  const videoEdit = normalizeVideoEdit(raw.videoEdit ?? raw.video_edit);
  const textOverrides = normalizeTextOverrides(raw.textOverrides ?? raw.text_overrides);
  return {
    ...slide,
    ...(videoSound !== undefined ? { videoSound } : {}),
    ...(videoVolume !== undefined ? { videoVolume } : {}),
    ...(videoEdit ? { videoEdit } : {}),
    ...(textOverrides ? { textOverrides } : {}),
  };
}

/** Validate and normalise arbitrary parsed JSON into a usable project. */
export function normalizeProject(raw: unknown): Project {
  if (!isRecord(raw)) {
    throw new ProjectValidationError('A project file must contain a JSON object.');
  }
  const rawSlides = raw.slides ?? raw.deck;
  if (!Array.isArray(rawSlides)) {
    throw new ProjectValidationError('The project file is missing a "slides" array.');
  }
  if (rawSlides.length === 0) {
    throw new ProjectValidationError('The project has no slides. Add at least one slide first.');
  }
  if (rawSlides.length > MAX_SLIDES) {
    throw new ProjectValidationError(`The project has too many slides (maximum ${MAX_SLIDES}).`);
  }

  const usedIds = new Set<string>();
  const slides = rawSlides.map((slide, index) => normalizeSlide(slide, index, usedIds));

  return {
    version: 1,
    name: cleanText(raw.name, 'Untitled project', 80),
    settings: normalizeSettings(raw.settings),
    slides,
  };
}

export function parseProjectJson(text: string): Project {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new ProjectValidationError('That file is not valid JSON.');
  }
  return normalizeProject(parsed);
}

export function looksLikeProject(value: unknown): boolean {
  return isRecord(value) && Array.isArray(value.slides);
}

function looksLikeAlbum(value: unknown): boolean {
  return (
    isRecord(value) &&
    (firstString(value, ['title', 'album', 'albumTitle', 'name']) !== undefined ||
      firstString(value, ['artist', 'band', 'artistName']) !== undefined)
  );
}

/**
 * Parse the flexible batch metadata format. Accepts a bare array or
 * `{ albums: [...] }`, `{ items: [...] }` or `{ releases: [...] }`.
 */
export function parseBatchMetadataJson(text: string): BatchImportAlbum[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new ProjectValidationError('The pasted text is not valid JSON.');
  }

  if (looksLikeProject(parsed)) {
    throw new ProjectValidationError(
      'This is a full project file. Use “Load project” in the toolbar to open it instead.',
    );
  }

  let rawItems: unknown[];
  if (Array.isArray(parsed)) {
    rawItems = parsed;
  } else if (isRecord(parsed)) {
    const listKey = ['albums', 'items', 'releases', 'metadata'].find((key) => Array.isArray(parsed[key]));
    if (listKey) {
      rawItems = parsed[listKey] as unknown[];
    } else if (isRecord(parsed.album)) {
      rawItems = [parsed.album];
    } else if (looksLikeAlbum(parsed)) {
      rawItems = [parsed];
    } else {
      throw new ProjectValidationError(
        'Expected an array of albums, or an object with an "albums" array. Each album needs "artist" and "title".',
      );
    }
  } else {
    throw new ProjectValidationError('Batch metadata must be a JSON array or object.');
  }

  if (rawItems.length === 0) {
    throw new ProjectValidationError('The batch contains no albums.');
  }
  if (rawItems.length > MAX_IMPORT_ITEMS) {
    throw new ProjectValidationError(`A batch can contain at most ${MAX_IMPORT_ITEMS} albums.`);
  }

  return rawItems.map((raw, index) => {
    if (!isRecord(raw)) {
      throw new ProjectValidationError(`Album ${index + 1} is not a valid object.`);
    }
    const title = firstString(raw, ['title', 'album', 'albumTitle', 'name'])?.trim();
    const artist = firstString(raw, ['artist', 'band', 'artistName'])?.trim();
    if (!title || !artist) {
      throw new ProjectValidationError(
        `Album ${index + 1} needs both an "artist" and a "title" (or "album").`,
      );
    }
    const coverImage = normalizeImage(
      firstString(raw, ['coverImage', 'cover_image', 'cover', 'artwork', 'artworkUrl', 'image']),
    );
    const backgroundImage = normalizeImage(
      firstString(raw, ['backgroundImage', 'background_image', 'background', 'photo', 'backdrop']),
    );
    return {
      artist: artist.toUpperCase().slice(0, 120),
      title: title.slice(0, 140),
      coverImage,
      backgroundImage,
      genre: cleanText(firstString(raw, ['genre', 'style']), 'ALTERNATIVE', 40).toUpperCase(),
      country: cleanText(firstString(raw, ['country', 'origin']), 'USA', 40).toUpperCase(),
      hype: normalizeHype(raw.hype ?? raw.hypeLevel),
      projection: normalizeProjection(raw.projection ?? raw.projectionScore ?? raw.score, 50),
    } satisfies BatchImportAlbum;
  });
}

/** Batch albums become Top 5 items with fresh ids. */
export function batchAlbumToTop5Item(album: BatchImportAlbum): Top5Item {
  return {
    id: makeId('album'),
    title: album.title,
    artist: album.artist,
    coverImage: album.coverImage,
    genre: album.genre ?? 'ALTERNATIVE',
    country: album.country ?? 'USA',
    hype: album.hype ?? 'MODERATE',
    projection: album.projection ?? 50,
  };
}
