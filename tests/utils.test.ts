import { describe, expect, it } from 'vitest';
import { createCoverSlide, createFeaturedSlide, createShowcaseSlide, createTop5Slide } from '../src/lib/factories';
import {
  brandWords,
  padIndex,
  slideFileName,
  slideLabel,
  slideSecondary,
  slugify,
  splitBrandLines,
  splitLines,
} from '../src/lib/utils';
import { slideExportFileName } from '../src/lib/export';

describe('splitLines', () => {
  it('trims lines and drops blanks', () => {
    expect(splitLines('  THE BEST \r\n\n ROCK\n  \nALBUMS ')).toEqual(['THE BEST', 'ROCK', 'ALBUMS']);
    expect(splitLines('   ')).toEqual([]);
  });
});

describe('splitBrandLines', () => {
  it('splits the default three-word brand across two stacked lines', () => {
    expect(splitBrandLines('THE ALBUMS COLLECTOR')).toEqual(['THE ALBUMS', 'COLLECTOR']);
  });

  it('handles one, two, four and five word brands', () => {
    expect(splitBrandLines('COLLECTOR')).toEqual(['COLLECTOR']);
    expect(splitBrandLines('ALBUMS COLLECTOR')).toEqual(['ALBUMS', 'COLLECTOR']);
    expect(splitBrandLines('THE ALBUMS COLLECTOR STUDIO')).toEqual(['THE ALBUMS', 'COLLECTOR STUDIO']);
    expect(splitBrandLines('A B C D E')).toEqual(['A B C', 'D E']);
  });

  it('falls back to the default brand when empty', () => {
    expect(splitBrandLines('   ')).toEqual(['THE ALBUMS', 'COLLECTOR']);
  });
});

describe('brandWords', () => {
  it('highlights the word ALBUMS', () => {
    expect(brandWords('THE ALBUMS COLLECTOR')).toEqual([
      { text: 'THE', accent: false },
      { text: 'ALBUMS', accent: true },
      { text: 'COLLECTOR', accent: false },
    ]);
  });

  it('falls back to the middle word when ALBUMS is missing', () => {
    expect(brandWords('NOISE AND COLOR')).toEqual([
      { text: 'NOISE', accent: false },
      { text: 'AND', accent: true },
      { text: 'COLOR', accent: false },
    ]);
    expect(brandWords('SOLO')).toEqual([{ text: 'SOLO', accent: false }]);
  });
});

describe('slugify and padding', () => {
  it('strips diacritics and punctuation', () => {
    expect(slugify('Café Déjà Vu — Vol. II')).toBe('cafe-deja-vu-vol-ii');
    expect(slugify('***', 'fallback')).toBe('fallback');
    expect(slugify('')).toBe('albums-collector');
  });

  it('pads indexes to two digits', () => {
    expect(padIndex(1)).toBe('01');
    expect(padIndex(10)).toBe('10');
    expect(padIndex(123)).toBe('123');
  });

  it('names exported PNGs sequentially', () => {
    expect(slideExportFileName(0)).toBe('slide-01.png');
    expect(slideExportFileName(9)).toBe('slide-10.png');
    expect(slideExportFileName(99)).toBe('slide-100.png');
  });
});

describe('slide summaries', () => {
  it('derives sidebar labels', () => {
    expect(slideLabel(createCoverSlide())).toBe('THE BEST');
    expect(slideSecondary(createCoverSlide())).toBe('Opening title');

    const showcase = createShowcaseSlide({ title: 'Blue Hours', artist: 'The Paper Tides' });
    expect(slideLabel(showcase)).toBe('Blue Hours');
    expect(slideSecondary(showcase)).toBe('The Paper Tides');

    const featured = createFeaturedSlide({ artist: 'LUMEN PARK', title: 'Neon Weather', genre: 'SYNTH ROCK', country: 'AUSTRALIA' });
    expect(slideLabel(featured)).toBe('LUMEN PARK — Neon Weather');
    expect(slideSecondary(featured)).toBe('SYNTH ROCK · AUSTRALIA');
    expect(slideFileName(featured)).toBe('featured-neon-weather');

    const top5 = createTop5Slide({ heading: 'TOP 5 ALBUMS' });
    expect(slideLabel(top5)).toBe('TOP 5 ALBUMS');
    expect(slideSecondary(top5)).toBe('5 albums · ranked list');
    expect(slideFileName(top5)).toBe('top-5');
  });
});
