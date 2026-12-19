import {
  HYPE_LEVELS,
  type CoverSlide,
  type EditorialSlide,
  type FeaturedSlide,
  type HypeLevel,
  type Project,
  type ProjectSettings,
  type ShowcaseSlide,
  type Slide,
  type SlideType,
  type Top5Item,
  type Top5Slide,
} from '../types/project';
import { DEFAULT_ACCENT, DEFAULT_BRAND, DEFAULT_YEAR } from './style';
import { DEFAULT_BODY_FONT, DEFAULT_HEADLINE_FONT } from './typography';
import { clamp } from './utils';

export function makeId(prefix = 'id'): string {
  const cryptoObj = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') {
    return `${prefix}-${cryptoObj.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

export function defaultSettings(): ProjectSettings {
  return {
    year: DEFAULT_YEAR,
    brandName: DEFAULT_BRAND,
    accentColor: DEFAULT_ACCENT,
    headlineFont: DEFAULT_HEADLINE_FONT,
    bodyFont: DEFAULT_BODY_FONT,
  };
}

export function createTop5Item(overrides: Partial<Top5Item> = {}): Top5Item {
  return {
    id: overrides.id ?? makeId('album'),
    title: overrides.title ?? 'Album title',
    artist: overrides.artist ?? 'Artist name',
    coverImage: overrides.coverImage,
    genre: overrides.genre ?? 'ALTERNATIVE',
    country: overrides.country ?? 'USA',
    hype: overrides.hype ?? 'MODERATE',
    projection: clamp(Math.round(overrides.projection ?? 70), 1, 100),
  };
}

export function createEmptyTop5Items(count = 5): Top5Item[] {
  return Array.from({ length: count }, () => createTop5Item());
}

export function createCoverSlide(overrides: Partial<CoverSlide> = {}): CoverSlide {
  return {
    id: overrides.id ?? makeId('slide'),
    type: 'cover',
    headline: overrides.headline ?? 'THE BEST\nROCK\nALBUMS\nOF THE YEAR',
    backgroundImage: overrides.backgroundImage,
    watermarkOpacity: overrides.watermarkOpacity ?? 0.26,
    ...(overrides.textOverrides ? { textOverrides: overrides.textOverrides } : {}),
  };
}

export function createShowcaseSlide(overrides: Partial<ShowcaseSlide> = {}): ShowcaseSlide {
  return {
    id: overrides.id ?? makeId('slide'),
    type: 'showcase',
    title: overrides.title ?? 'New Album',
    artist: overrides.artist ?? 'ARTIST NAME',
    coverImage: overrides.coverImage,
    backgroundImage: overrides.backgroundImage,
    watermarkOpacity: overrides.watermarkOpacity ?? 0.16,
    ...(overrides.textOverrides ? { textOverrides: overrides.textOverrides } : {}),
  };
}

export function createEditorialSlide(overrides: Partial<EditorialSlide> = {}): EditorialSlide {
  return {
    id: overrides.id ?? makeId('slide'),
    type: 'editorial',
    dateLabel: overrides.dateLabel ?? 'WEEK 50 · FRIDAY, DECEMBER 11',
    headline: overrides.headline ?? 'NEW ALBUMS\nOUT TODAY',
    backgroundImage: overrides.backgroundImage,
    watermarkOpacity: overrides.watermarkOpacity ?? 0.16,
    ...(overrides.textOverrides ? { textOverrides: overrides.textOverrides } : {}),
  };
}

export function createFeaturedSlide(overrides: Partial<FeaturedSlide> = {}): FeaturedSlide {
  return {
    id: overrides.id ?? makeId('slide'),
    type: 'featured',
    artist: overrides.artist ?? 'ARTIST NAME',
    title: overrides.title ?? 'New Album',
    coverImage: overrides.coverImage,
    backgroundImage: overrides.backgroundImage,
    genre: overrides.genre ?? 'ALTERNATIVE',
    country: overrides.country ?? 'USA',
    hype: overrides.hype ?? 'MODERATE',
    projection: clamp(Math.round(overrides.projection ?? 72), 1, 100),
    watermarkOpacity: overrides.watermarkOpacity ?? 0.16,
    ...(overrides.textOverrides ? { textOverrides: overrides.textOverrides } : {}),
  };
}

export function createTop5Slide(overrides: Partial<Top5Slide> = {}): Top5Slide {
  const items = (overrides.items ?? createEmptyTop5Items(5)).slice(0, 5);
  return {
    id: overrides.id ?? makeId('slide'),
    type: 'top5',
    heading: overrides.heading ?? 'TOP 5 ALBUMS',
    items: items.length > 0 ? items : createEmptyTop5Items(1),
    backgroundImage: overrides.backgroundImage,
    watermarkOpacity: overrides.watermarkOpacity ?? 0.12,
    ...(overrides.textOverrides ? { textOverrides: overrides.textOverrides } : {}),
  };
}

/** Fresh single-slide project that keeps the current visual settings. */
export function createBlankProject(settings: ProjectSettings = defaultSettings()): Project {
  return {
    version: 1,
    name: 'Untitled project',
    settings: { ...settings },
    slides: [createCoverSlide({ headline: 'YOUR HEADLINE\nGOES HERE' })],
  };
}

export function createSlide(type: SlideType): Slide {
  switch (type) {
    case 'cover':
      return createCoverSlide();
    case 'showcase':
      return createShowcaseSlide();
    case 'editorial':
      return createEditorialSlide();
    case 'featured':
      return createFeaturedSlide();
    case 'top5':
      return createTop5Slide();
    default:
      return createCoverSlide();
  }
}

/** Deep-clone a slide and give it (and its Top 5 items) fresh ids. */
export function duplicateSlide(slide: Slide): Slide {
  const clone = JSON.parse(JSON.stringify(slide)) as Slide;
  clone.id = makeId('slide');
  if (clone.type === 'top5') {
    clone.items = clone.items.map((item) => ({ ...item, id: makeId('album') }));
  }
  return clone;
}

export function isHypeLevel(value: unknown): value is HypeLevel {
  return typeof value === 'string' && (HYPE_LEVELS as readonly string[]).includes(value);
}

export function moveItem<T>(items: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) {
    return items;
  }
  const next = items.slice();
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}
