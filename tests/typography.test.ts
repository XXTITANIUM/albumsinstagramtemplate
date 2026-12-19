import { describe, expect, it } from 'vitest';
import {
  BODY_FONTS,
  DEFAULT_BODY_FONT,
  DEFAULT_HEADLINE_FONT,
  HEADLINE_FONTS,
  bodyFontOption,
  bodyFontStack,
  headlineFontOption,
  headlineFontStack,
  headlineFontWeight,
  normalizeBodyFont,
  normalizeHeadlineFont,
} from '../src/lib/typography';

describe('bundled typography options', () => {
  it('offers curated headline and body choices with Anton and Inter as defaults', () => {
    expect(DEFAULT_HEADLINE_FONT).toBe('Anton');
    expect(DEFAULT_BODY_FONT).toBe('Inter');
    expect(HEADLINE_FONTS.map((font) => font.family)).toEqual([
      'Anton',
      'Bebas Neue',
      'Oswald',
      'Archivo Black',
      'Playfair Display',
      'Space Grotesk',
    ]);
    expect(BODY_FONTS.map((font) => font.family)).toEqual([
      'Inter',
      'DM Sans',
      'Space Grotesk',
      'Oswald',
    ]);
  });

  it('normalises stored font names case-insensitively and falls back', () => {
    expect(normalizeHeadlineFont('  playfair display ')).toBe('Playfair Display');
    expect(normalizeHeadlineFont('ARCHIVO BLACK')).toBe('Archivo Black');
    expect(normalizeHeadlineFont('Comic Sans MS')).toBe('Anton');
    expect(normalizeHeadlineFont(undefined)).toBe('Anton');

    expect(normalizeBodyFont('dm sans')).toBe('DM Sans');
    expect(normalizeBodyFont('space grotesk')).toBe('Space Grotesk');
    expect(normalizeBodyFont(42)).toBe('Inter');
    expect(normalizeBodyFont('')).toBe('Inter');
  });

  it('resolves CSS stacks and weights for selected families', () => {
    expect(headlineFontStack('Bebas Neue')).toContain('"Bebas Neue"');
    expect(headlineFontStack('Playfair Display')).toContain('serif');
    expect(headlineFontStack('Unknown')).toBe(headlineFontOption('Anton').stack);
    expect(headlineFontWeight('Oswald')).toBe(600);
    expect(headlineFontWeight('Playfair Display')).toBe(800);
    expect(headlineFontWeight('Anton')).toBe(400);

    expect(bodyFontStack('DM Sans')).toContain('"DM Sans"');
    expect(bodyFontOption('Inter').stack).toContain('Inter');
    expect(bodyFontStack('Unknown')).toBe(bodyFontOption('Inter').stack);
  });
});
