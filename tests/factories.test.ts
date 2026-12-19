import { describe, expect, it } from 'vitest';
import { createDemoProject } from '../src/data/demo';
import {
  createBlankProject,
  createCoverSlide,
  createFeaturedSlide,
  createShowcaseSlide,
  createSlide,
  createTop5Item,
  createTop5Slide,
  duplicateSlide,
  moveItem,
} from '../src/lib/factories';
import { SLIDE_TYPES, type Top5Slide } from '../src/types/project';

describe('slide factories', () => {
  it('creates every template with sensible defaults and unique ids', () => {
    const slides = SLIDE_TYPES.map((type) => createSlide(type));
    expect(slides.map((slide) => slide.type)).toEqual([...SLIDE_TYPES]);
    expect(new Set(slides.map((slide) => slide.id)).size).toBe(SLIDE_TYPES.length);

    const top5 = slides[4] as Top5Slide;
    expect(top5.items).toHaveLength(5);
    expect(top5.heading).toBe('TOP 5 ALBUMS');
  });

  it('fills template-specific defaults', () => {
    const cover = createCoverSlide();
    expect(cover.headline.split('\n')).toHaveLength(4);
    expect(cover.watermarkOpacity).toBe(0.26);

    const showcase = createShowcaseSlide();
    expect(showcase.watermarkOpacity).toBe(0.16);
    expect(showcase.title).toBe('New Album');

    const featured = createFeaturedSlide();
    expect(featured.hype).toBe('MODERATE');
    expect(featured.projection).toBe(72);
  });

  it('clamps projection values on Top 5 items', () => {
    expect(createTop5Item({ projection: 250 }).projection).toBe(100);
    expect(createTop5Item({ projection: -20 }).projection).toBe(1);
    expect(createTop5Item({ projection: 73.6 }).projection).toBe(74);
  });

  it('caps Top 5 slides at five items and never leaves an empty list', () => {
    const seven = Array.from({ length: 7 }, (_, index) => createTop5Item({ title: `Album ${index}` }));
    expect(createTop5Slide({ items: seven }).items).toHaveLength(5);
    expect(createTop5Slide({ items: [] }).items).toHaveLength(1);
  });

  it('creates a blank single-slide project that keeps the supplied visual settings', () => {
    const settings = {
      year: '2027',
      brandName: 'THE ALBUMS CLUB',
      accentColor: '#22CFE6',
      headlineFont: 'Playfair Display',
      bodyFont: 'DM Sans',
    } as const;
    const project = createBlankProject(settings);
    expect(project.name).toBe('Untitled project');
    expect(project.settings).toEqual(settings);
    expect(project.settings).not.toBe(settings);
    expect(project.slides).toHaveLength(1);
    expect(project.slides[0]).toMatchObject({ type: 'cover', headline: 'YOUR HEADLINE\nGOES HERE' });
  });
});

describe('duplicateSlide', () => {
  it('deep-clones simple slides with a fresh id', () => {
    const original = createShowcaseSlide({ title: 'Blue Hours', coverImage: 'data:image/png;base64,abc' });
    const clone = duplicateSlide(original);
    expect(clone).not.toBe(original);
    expect(clone.id).not.toBe(original.id);
    expect(clone).toEqual({ ...original, id: clone.id });
  });

  it('preserves per-slide textOverrides on created and duplicated slides', () => {
    const overrides = { headline: { x: 140, text: 'CUSTOM' } };
    const cover = createCoverSlide({ textOverrides: overrides });
    expect(cover.textOverrides).toEqual(overrides);
    expect(duplicateSlide(cover).textOverrides).toEqual(overrides);
  });

  it('gives duplicated Top 5 items fresh ids without touching the original', () => {
    const original = createTop5Slide({ heading: 'BEST OF' });
    const before = JSON.stringify(original);
    const clone = duplicateSlide(original) as Top5Slide;

    expect(clone.id).not.toBe(original.id);
    expect(clone.heading).toBe('BEST OF');
    expect(clone.items).toHaveLength(5);
    clone.items.forEach((item, index) => {
      expect(item.id).not.toBe(original.items[index].id);
      expect(item.title).toBe(original.items[index].title);
    });
    expect(JSON.stringify(original)).toBe(before);
  });
});

describe('moveItem', () => {
  const items = ['a', 'b', 'c', 'd'];

  it('moves an item forward and backward without mutating the source', () => {
    expect(moveItem(items, 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(moveItem(items, 3, 1)).toEqual(['a', 'd', 'b', 'c']);
    expect(items).toEqual(['a', 'b', 'c', 'd']);
  });

  it('returns the original reference for no-op or invalid moves', () => {
    expect(moveItem(items, 1, 1)).toBe(items);
    expect(moveItem(items, -1, 2)).toBe(items);
    expect(moveItem(items, 0, 9)).toBe(items);
  });
});

describe('demo project', () => {
  it('exercises all five templates', () => {
    const project = createDemoProject();
    expect(project.slides).toHaveLength(6);
    expect(new Set(project.slides.map((slide) => slide.type))).toEqual(new Set(SLIDE_TYPES));
    expect(project.settings).toEqual({
      year: '2026',
      brandName: 'THE ALBUMS COLLECTOR',
      accentColor: '#6C5CE7',
      headlineFont: 'Anton',
      bodyFont: 'Inter',
    });
    const top5 = project.slides.find((slide): slide is Top5Slide => slide.type === 'top5');
    expect(top5?.items.map((item) => item.projection)).toEqual([93, 84, 78, 61, 34]);
    expect(top5?.items.map((item) => item.hype)).toEqual([
      'HIGH',
      'MODERATE',
      'HIGH',
      'LOW',
      'VERY LOW',
    ]);
  });
});
