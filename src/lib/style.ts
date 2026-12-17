import type { HypeLevel, SlideType } from '../types/project';

export const ACCENT_PRESETS = [
  { name: 'Electric Violet', value: '#6C5CE7' },
  { name: 'Indigo', value: '#5B5FFF' },
  { name: 'Orchid', value: '#C04BF2' },
  { name: 'Hot Pink', value: '#F0478F' },
  { name: 'Coral', value: '#FF6B5E' },
  { name: 'Cyan', value: '#22CFE6' },
  { name: 'Mint', value: '#2ED6A1' },
];

export const DEFAULT_ACCENT = '#6C5CE7';
export const DEFAULT_BRAND = 'THE ALBUMS COLLECTOR';
export const DEFAULT_YEAR = '2026';

export const HYPE_BADGES: Record<HypeLevel, { background: string; color: string }> = {
  'VERY LOW': { background: '#E63946', color: '#FFFFFF' },
  LOW: { background: '#F4A261', color: '#211208' },
  MODERATE: { background: '#E76F51', color: '#1C0E08' },
  HIGH: { background: '#34D399', color: '#052E22' },
};

const PROJECTION_GREEN = { background: '#34D399', color: '#052E22' };
const PROJECTION_ORANGE = { background: '#F4A261', color: '#211208' };
const PROJECTION_RED = { background: '#E63946', color: '#FFFFFF' };

/** Projection score pill: low scores are red, mid scores orange, strong scores green. */
export function projectionBadge(score: number): { background: string; color: string } {
  if (score >= 70) return PROJECTION_GREEN;
  if (score >= 40) return PROJECTION_ORANGE;
  return PROJECTION_RED;
}

export function normalizeHexColor(value: unknown, fallback = DEFAULT_ACCENT): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  const short = /^#?([0-9a-f]{3})$/i.exec(trimmed);
  if (short) {
    return `#${short[1]
      .split('')
      .map((c) => c + c)
      .join('')
      .toUpperCase()}`;
  }
  const long = /^#?([0-9a-f]{6})$/i.exec(trimmed);
  if (long) return `#${long[1].toUpperCase()}`;
  const rgb = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/i.exec(trimmed);
  if (rgb) {
    const toHex = (n: string) =>
      Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, '0');
    return `#${toHex(rgb[1])}${toHex(rgb[2])}${toHex(rgb[3])}`.toUpperCase();
  }
  return fallback;
}

/** "108 92 231" for Tailwind's `rgb(var(--accent-rgb) / <alpha-value>)` colour token. */
export function hexToRgbTriplet(hex: string): string {
  const normalized = normalizeHexColor(hex);
  const r = parseInt(normalized.slice(1, 3), 16);
  const g = parseInt(normalized.slice(3, 5), 16);
  const b = parseInt(normalized.slice(5, 7), 16);
  return `${r} ${g} ${b}`;
}

/** Hex + alpha (0..1) as rgba(), handy for inline gradients inside slide canvases. */
export function withAlpha(hex: string, alpha: number): string {
  const normalized = normalizeHexColor(hex);
  const r = parseInt(normalized.slice(1, 3), 16);
  const g = parseInt(normalized.slice(3, 5), 16);
  const b = parseInt(normalized.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

interface TemplateInfo {
  label: string;
  eyebrow: string;
  description: string;
  number: string;
}

export const TEMPLATE_INFO: Record<SlideType, TemplateInfo> = {
  cover: {
    label: 'Cover / Title',
    eyebrow: 'Opening slide',
    description: 'Oversized stacked headline, arc glow and standard chrome.',
    number: '01',
  },
  showcase: {
    label: 'Single Album',
    eyebrow: 'Album showcase',
    description: 'Centred cover, blurred backdrop watermark, title and artist billing.',
    number: '02',
  },
  editorial: {
    label: 'Editorial Release',
    eyebrow: 'Full-bleed story',
    description: 'Full-bleed portrait, date line, huge headline and footer branding.',
    number: '03',
  },
  featured: {
    label: 'Featured Hero',
    eyebrow: 'Hero feature',
    description: 'Full-bleed band photo with cover thumbnail, metadata and score pills.',
    number: '04',
  },
  top5: {
    label: 'Top 5 Ranking',
    eyebrow: 'Compact list',
    description: 'Five ranked albums with watermarked backdrop, hype and projection pills.',
    number: '05',
  },
};
