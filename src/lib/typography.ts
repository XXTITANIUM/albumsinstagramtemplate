/**
 * Curated typography choices bundled with the studio. Every font is shipped
 * locally via @fontsource (see fonts.ts for the export embedding list), so
 * picking a font works offline in the preview, thumbnails and PNG exports.
 */

export const HEADLINE_FONTS = [
  {
    family: 'Anton',
    label: 'Anton',
    vibe: 'Condensed',
    weight: 400,
    stack: 'Anton, Impact, "Arial Narrow", sans-serif',
  },
  {
    family: 'Bebas Neue',
    label: 'Bebas Neue',
    vibe: 'Tall poster',
    weight: 400,
    stack: '"Bebas Neue", Impact, "Arial Narrow", sans-serif',
  },
  {
    family: 'Oswald',
    label: 'Oswald',
    vibe: 'Editorial',
    weight: 600,
    stack: 'Oswald, "Arial Narrow", sans-serif',
  },
  {
    family: 'Archivo Black',
    label: 'Archivo Black',
    vibe: 'Heavy grotesk',
    weight: 400,
    stack: '"Archivo Black", "Arial Black", sans-serif',
  },
  {
    family: 'Playfair Display',
    label: 'Playfair Display',
    vibe: 'Elegant serif',
    weight: 800,
    stack: '"Playfair Display", Georgia, "Times New Roman", serif',
  },
  {
    family: 'Space Grotesk',
    label: 'Space Grotesk',
    vibe: 'Technical',
    weight: 700,
    stack: '"Space Grotesk", "Trebuchet MS", sans-serif',
  },
] as const;

export const BODY_FONTS = [
  {
    family: 'Inter',
    label: 'Inter',
    vibe: 'Neutral sans',
    stack: 'Inter, system-ui, sans-serif',
  },
  {
    family: 'DM Sans',
    label: 'DM Sans',
    vibe: 'Friendly sans',
    stack: '"DM Sans", Inter, system-ui, sans-serif',
  },
  {
    family: 'Space Grotesk',
    label: 'Space Grotesk',
    vibe: 'Modern sans',
    stack: '"Space Grotesk", Inter, system-ui, sans-serif',
  },
  {
    family: 'Oswald',
    label: 'Oswald',
    vibe: 'Condensed',
    stack: 'Oswald, "Arial Narrow", sans-serif',
  },
] as const;

export type HeadlineFont = (typeof HEADLINE_FONTS)[number]['family'];
export type BodyFont = (typeof BODY_FONTS)[number]['family'];
export type HeadlineFontOption = (typeof HEADLINE_FONTS)[number];
export type BodyFontOption = (typeof BODY_FONTS)[number];

export const DEFAULT_HEADLINE_FONT: HeadlineFont = 'Anton';
export const DEFAULT_BODY_FONT: BodyFont = 'Inter';

function lookupFamily<T extends { family: string; label: string }>(options: readonly T[], value: unknown, fallback: T): T {
  if (typeof value !== 'string') return fallback;
  const needle = value.trim().toLowerCase();
  if (!needle) return fallback;
  return (
    options.find(
      (option) => option.family.toLowerCase() === needle || option.label.toLowerCase() === needle,
    ) ?? fallback
  );
}

/** Resolve any stored value to a bundled headline family, falling back to Anton. */
export function normalizeHeadlineFont(value: unknown): HeadlineFont {
  const fallback = HEADLINE_FONTS[0];
  return lookupFamily(HEADLINE_FONTS, value, fallback).family;
}

/** Resolve any stored value to a bundled body family, falling back to Inter. */
export function normalizeBodyFont(value: unknown): BodyFont {
  const fallback = BODY_FONTS[0];
  return lookupFamily(BODY_FONTS, value, fallback).family;
}

export function headlineFontOption(value: unknown): HeadlineFontOption {
  return lookupFamily(HEADLINE_FONTS, normalizeHeadlineFont(value), HEADLINE_FONTS[0]);
}

export function bodyFontOption(value: unknown): BodyFontOption {
  return lookupFamily(BODY_FONTS, normalizeBodyFont(value), BODY_FONTS[0]);
}

/** CSS font-family stack for headlines, display titles, kickers and rank numbers. */
export function headlineFontStack(value: unknown): string {
  return headlineFontOption(value).stack;
}

/** CSS font-weight paired with the chosen headline font family. */
export function headlineFontWeight(value: unknown): number {
  return headlineFontOption(value).weight;
}

/** CSS font-family stack for body copy, metadata, labels and brand chrome. */
export function bodyFontStack(value: unknown): string {
  return bodyFontOption(value).stack;
}
