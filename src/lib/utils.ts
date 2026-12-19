import type { Slide } from '../types/project';

export function cn(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(' ');
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function splitLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

/** Split a brand name into the two stacked lines used by the top-left wordmark. */
export function splitBrandLines(brandName: string): string[] {
  const words = String(brandName || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return ['THE ALBUMS', 'COLLECTOR'];
  if (words.length === 1) return [words[0]];
  if (words.length === 2) return words;
  const breakAt = Math.ceil(words.length / 2);
  return [words.slice(0, breakAt).join(' '), words.slice(breakAt).join(' ')];
}

/** Words of the brand name, marking the "ALBUMS" word (or the middle word) as accented. */
export function brandWords(brandName: string): Array<{ text: string; accent: boolean }> {
  const words = String(brandName || 'THE ALBUMS COLLECTOR')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return [{ text: 'THE ALBUMS COLLECTOR', accent: false }];
  const albumsIndex = words.findIndex((word) => word.toUpperCase() === 'ALBUMS');
  const accentIndex = albumsIndex >= 0 ? albumsIndex : words.length > 1 ? 1 : -1;
  return words.map((text, index) => ({ text, accent: index === accentIndex }));
}

export function padIndex(value: number): string {
  return String(value).padStart(2, '0');
}

/**
 * Derive the stacked top-right kicker from the project name. A trailing year
 * (e.g. "Year in Review 2026") is stripped because the Year setting renders on
 * its own line underneath; an empty project name keeps the default kicker.
 */
export function chromeKicker(projectName: string | undefined): string {
  const cleaned = (projectName ?? '')
    .replace(/\s+/g, ' ')
    .replace(/\s*(?:[·•|\-–—:]\s*)?(?:19|20)\d{2}\s*$/u, '')
    .trim();
  return (cleaned || 'Year in Review').toUpperCase();
}

export function slugify(value: string, fallback = 'albums-collector'): string {
  const slug = String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return slug || fallback;
}

export function slideLabel(slide: Slide): string {
  switch (slide.type) {
    case 'cover':
      return splitLines(slide.headline)[0] || 'Cover headline';
    case 'showcase':
      return slide.title.trim() || slide.artist.trim() || 'Album showcase';
    case 'editorial':
      return splitLines(slide.headline).join(' ') || 'Editorial story';
    case 'featured':
      return [slide.artist, slide.title].filter(Boolean).join(' — ') || 'Featured hero';
    case 'top5':
      return slide.heading?.trim() || `${Math.min(slide.items.length, 5)} album ranking`;
    default:
      return 'Slide';
  }
}

export function slideSecondary(slide: Slide): string {
  switch (slide.type) {
    case 'cover':
      return 'Opening title';
    case 'showcase':
      return slide.artist.trim() || 'Artist billing';
    case 'editorial':
      return slide.dateLabel.trim() || 'Release date';
    case 'featured':
      return [slide.genre, slide.country].filter(Boolean).join(' · ') || 'Metadata';
    case 'top5':
      return `${slide.items.length} ${slide.items.length === 1 ? 'album' : 'albums'} · ranked list`;
    default:
      return '';
  }
}

export function slideFileName(slide: Slide): string {
  switch (slide.type) {
    case 'cover':
      return 'cover';
    case 'showcase':
      return `showcase-${slugify(slide.title || slide.artist, 'album')}`;
    case 'editorial':
      return 'editorial';
    case 'featured':
      return `featured-${slugify(slide.title || slide.artist, 'hero')}`;
    case 'top5':
      return 'top-5';
    default:
      return 'slide';
  }
}
