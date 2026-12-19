import { describe, expect, it } from 'vitest';
import { fitHeadlineFontSize, measureAnton } from '../src/components/slides/fit';

describe('measureAnton fallback', () => {
  it('measures uppercase and lowercase identically', () => {
    expect(measureAnton('rock', 100)).toBe(measureAnton('ROCK', 100));
  });

  it('weights wide letters heavier than narrow letters', () => {
    expect(measureAnton('IIII', 100)).toBeLessThan(measureAnton('MMMM', 100));
    expect(measureAnton('MMMM', 100)).toBeGreaterThan(measureAnton('ROCK', 100));
  });

  it('tightens width with negative tracking and scales linearly with font size', () => {
    expect(measureAnton('ALBUMS', 100, -0.02)).toBeLessThan(measureAnton('ALBUMS', 100, 0));
    expect(measureAnton('ALBUMS', 200)).toBeCloseTo(measureAnton('ALBUMS', 100) * 2, 6);
  });
});

describe('fitHeadlineFontSize', () => {
  const base = { maxWidth: 2000, maxHeight: 2000, maxFontSize: 300, lineHeight: 1 };

  it('returns maxFontSize when there is nothing to draw', () => {
    expect(fitHeadlineFontSize([], base)).toBe(300);
    expect(fitHeadlineFontSize(['   ', ''], base)).toBe(300);
  });

  it('limits the size by width for a long single line', () => {
    // Four M glyphs measure 320px at font size 100 in the heuristic fallback.
    const widthAt100 = measureAnton('MMMM', 100);
    const size = fitHeadlineFontSize(['MMMM'], { ...base, maxWidth: 640 });
    expect(size).toBeCloseTo((640 / widthAt100) * 100, 1);
    expect(size).toBeLessThanOrEqual(300);
  });

  it('limits the size by height as lines are stacked', () => {
    const size = fitHeadlineFontSize(['ABCD', 'EFGH', 'IJKL', 'MNOP'], {
      maxWidth: 2000,
      maxHeight: 368,
      maxFontSize: 300,
      lineHeight: 0.92,
    });
    expect(size).toBeLessThanOrEqual(100.1);
    expect(size * 4 * 0.92).toBeLessThanOrEqual(368.4);
  });

  it('never exceeds maxFontSize for short words', () => {
    expect(fitHeadlineFontSize(['I', 'A'], { ...base, maxFontSize: 292 })).toBe(292);
  });

  it('clamps to the minimum font size and rounds down to one decimal', () => {
    expect(fitHeadlineFontSize(['M'.repeat(80)], { ...base, maxWidth: 200 })).toBe(24);
    expect(fitHeadlineFontSize(['M'.repeat(80)], { ...base, maxWidth: 200, minFontSize: 18 })).toBe(18);

    const widthAt100 = measureAnton('MMMM', 100);
    const size = fitHeadlineFontSize(['MMMM'], { ...base, maxWidth: 610 });
    expect(size).toBe(Math.floor((610 / widthAt100) * 100 * 10) / 10);
  });

  it('picks the widest line when lines differ in length', () => {
    const wide = fitHeadlineFontSize(['I', 'MMMMMMMM'], { ...base, maxWidth: 900 });
    const narrow = fitHeadlineFontSize(['I', 'MM'], { ...base, maxWidth: 900 });
    expect(wide).toBeLessThan(narrow);
  });

  it('measures against the chosen bundled display font and falls back for unknown names', () => {
    const options = { ...base, maxWidth: 640, lineHeight: 0.92 };
    const bebas = fitHeadlineFontSize(['MMMM'], { ...options, fontFamily: 'Bebas Neue' });
    const playfair = fitHeadlineFontSize(['MMMM'], { ...options, fontFamily: 'Playfair Display' });
    const unknown = fitHeadlineFontSize(['MMMM'], { ...options, fontFamily: 'Not A Real Font' });
    const anton = fitHeadlineFontSize(['MMMM'], { ...options, fontFamily: 'Anton' });
    expect(bebas).toBeGreaterThan(0);
    expect(playfair).toBeGreaterThan(0);
    expect(unknown).toBe(anton);
  });
});
