import { describe, expect, it } from 'vitest';
import { createDemoProject } from '../src/data/demo';
import {
  createCoverSlide,
  createEditorialSlide,
  createFeaturedSlide,
  createShowcaseSlide,
  createTop5Slide,
} from '../src/lib/factories';
import {
  CHROME_LAYOUT,
  COVER_LAYOUT,
  EDITORIAL_LAYOUT,
  FEATURED_LAYOUT,
  SHOWCASE_LAYOUT,
  TEXT_LAYER_LIMITS,
  TOP5_LAYOUT,
  clampFontSize,
  clampLayerX,
  clampLayerY,
  clampLineHeight,
  clearSlideLayerTextOverride,
  clearSlideLayerTextOverrides,
  findTextLayer,
  patchSlideTextLayer,
  resetSlideTextLayerGeometry,
  resolveSlideTextLayers,
  sanitizeLayerText,
  setSlideTextLayerText,
} from '../src/lib/textLayers';
import type { Slide, Top5Slide } from '../src/types/project';

const settings = createDemoProject().settings;

function layer(slide: Slide, id: string, projectName?: string) {
  const resolved = findTextLayer(resolveSlideTextLayers(slide, settings, projectName), id);
  if (!resolved) throw new Error(`Missing text layer ${id}`);
  return resolved;
}

describe('resolveSlideTextLayers', () => {
  it('resolves stable layer ids for every template plus shared chrome', () => {
    const chrome = ['chrome.brand', 'chrome.kicker', 'chrome.year'];
    expect(resolveSlideTextLayers(createCoverSlide(), settings).map((entry) => entry.id)).toEqual([
      'headline',
      ...chrome,
    ]);
    expect(resolveSlideTextLayers(createShowcaseSlide(), settings).map((entry) => entry.id)).toEqual([
      'title',
      'artist',
      ...chrome,
    ]);
    expect(resolveSlideTextLayers(createEditorialSlide(), settings).map((entry) => entry.id)).toEqual([
      'date',
      'headline',
      'footer',
      ...chrome,
    ]);
    expect(resolveSlideTextLayers(createFeaturedSlide(), settings).map((entry) => entry.id)).toEqual([
      'artist',
      'title',
      'metadata',
      ...chrome,
    ]);

    const top5 = resolveSlideTextLayers(createTop5Slide(), settings, 'Year in Review 2026');
    expect(top5).toHaveLength(2 + 5 * 4 + chrome.length);
    expect(top5.map((entry) => entry.id).slice(0, 2)).toEqual(['shortlist', 'heading']);
    expect(top5.map((entry) => entry.id)).toContain('row.4.meta');
    expect(top5.find((entry) => entry.id === 'chrome.kicker')?.text).toBe('YEAR IN REVIEW');
    expect(top5.find((entry) => entry.id === 'chrome.brand')?.text).toBe('THE ALBUMS\nCOLLECTOR');
    expect(top5.find((entry) => entry.id === 'chrome.year')?.text).toBe('2026');

    const hidden = resolveSlideTextLayers({ ...createTop5Slide(), heading: '   ' }, settings);
    expect(hidden).toHaveLength(5 * 4 + chrome.length);
    expect(hidden.map((entry) => entry.id)).not.toContain('heading');
    expect(hidden.map((entry) => entry.id)).not.toContain('shortlist');
  });

  it('positions chrome and vertical templates on the 1080×1350 canvas', () => {
    const cover = layer(createCoverSlide(), 'headline');
    expect(cover).toMatchObject({
      x: COVER_LAYOUT.textLeft,
      y: COVER_LAYOUT.textTop,
      width: COVER_LAYOUT.textWidth,
      align: 'left',
      lineHeight: COVER_LAYOUT.lineHeight,
      textEditable: true,
    });
    expect(cover.fontSize).toBeGreaterThan(150);
    expect(cover.fontSize).toBeLessThanOrEqual(COVER_LAYOUT.maxFontSize);

    const brand = layer(createCoverSlide(), 'chrome.brand');
    expect(brand).toMatchObject({
      x: CHROME_LAYOUT.brandX,
      y: CHROME_LAYOUT.brandY,
      width: CHROME_LAYOUT.brandWidth,
      fontSize: CHROME_LAYOUT.brandFontSize,
      align: 'left',
      group: 'Chrome',
    });
    const kicker = layer(createCoverSlide(), 'chrome.kicker');
    expect(kicker).toMatchObject({
      x: CHROME_LAYOUT.kickerX,
      y: CHROME_LAYOUT.kickerY,
      width: CHROME_LAYOUT.kickerWidth,
      align: 'right',
    });
    const year = layer(createCoverSlide(), 'chrome.year');
    expect(year).toMatchObject({
      x: CHROME_LAYOUT.kickerX,
      y: CHROME_LAYOUT.yearY,
      fontSize: CHROME_LAYOUT.yearFontSize,
      align: 'right',
    });

    const showcaseTitle = layer(createShowcaseSlide(), 'title');
    const showcaseArtist = layer(createShowcaseSlide(), 'artist');
    expect(showcaseTitle).toMatchObject({
      x: SHOWCASE_LAYOUT.textX,
      y: SHOWCASE_LAYOUT.titleTop,
      width: SHOWCASE_LAYOUT.textWidth,
      align: 'center',
    });
    expect(showcaseArtist.y).toBeGreaterThan(showcaseTitle.y);
    expect(showcaseArtist.align).toBe('center');

    const editorialDate = layer(createEditorialSlide(), 'date');
    const editorialHeadline = layer(createEditorialSlide(), 'headline');
    const editorialFooter = layer(createEditorialSlide(), 'footer');
    expect(editorialDate).toMatchObject({
      x: EDITORIAL_LAYOUT.textLeft + EDITORIAL_LAYOUT.dateBarWidth + EDITORIAL_LAYOUT.dateBarGap,
      fontSize: EDITORIAL_LAYOUT.dateFontSize,
      align: 'left',
    });
    expect(editorialHeadline.x).toBe(EDITORIAL_LAYOUT.textLeft);
    expect(editorialHeadline.width).toBe(EDITORIAL_LAYOUT.textWidth);
    expect(editorialDate.y).toBeLessThan(editorialHeadline.y);
    expect(editorialHeadline.y + editorialHeadline.fontSize * editorialHeadline.lineHeight * 2).toBeGreaterThan(
      1350 - EDITORIAL_LAYOUT.textBottom - 120,
    );
    expect(editorialFooter.y + editorialFooter.fontSize * editorialFooter.lineHeight).toBeLessThanOrEqual(
      1350 - EDITORIAL_LAYOUT.footerBottom + 1,
    );

    const featured = createFeaturedSlide();
    const featuredArtist = layer(featured, 'artist');
    const featuredTitle = layer(featured, 'title');
    const featuredMeta = layer(featured, 'metadata');
    expect(featuredArtist.x).toBe(FEATURED_LAYOUT.textLeft);
    expect(featuredArtist.y).toBeLessThan(featuredTitle.y);
    expect(featuredTitle.y).toBeLessThan(featuredMeta.y);
    expect(featuredMeta.y).toBe(1350 - FEATURED_LAYOUT.barBottom - FEATURED_LAYOUT.metaRowHeight);
    expect(featuredMeta.textEditable).toBe(false);
    expect(featuredMeta.text).toBe('ALTERNATIVE · USA · HYPE MODERATE · PROJECTION 72');

    const top5 = createTop5Slide();
    const top5Layers = resolveSlideTextLayers(top5, settings);
    const heading = top5Layers.find((entry) => entry.id === 'heading');
    expect(heading).toMatchObject({ y: TOP5_LAYOUT.headingTop, x: TOP5_LAYOUT.sideLeft });
    const row0Rank = top5Layers.find((entry) => entry.id === 'row.0.rank');
    const row0Artist = top5Layers.find((entry) => entry.id === 'row.0.artist');
    const row0Title = top5Layers.find((entry) => entry.id === 'row.0.title');
    const row0Meta = top5Layers.find((entry) => entry.id === 'row.0.meta');
    expect(row0Rank?.y).toBe(TOP5_LAYOUT.listTopWithHeading + Math.round((TOP5_LAYOUT.rowHeightWithHeading - 56) / 2));
    expect(row0Artist?.y).toBe(TOP5_LAYOUT.listTopWithHeading + Math.round((TOP5_LAYOUT.rowHeightWithHeading - TOP5_LAYOUT.stackHeight) / 2));
    expect(row0Title?.y).toBe((row0Artist?.y ?? 0) + TOP5_LAYOUT.titleOffset);
    expect(row0Meta?.y).toBe((row0Artist?.y ?? 0) + TOP5_LAYOUT.metaOffset);
    expect(row0Meta?.textEditable).toBe(false);
    const lastMeta = top5Layers.find((entry) => entry.id === 'row.4.meta');
    expect(lastMeta?.y).toBeLessThan(1350);
  });

  it('applies sparse per-element overrides and clamps them on resolve', () => {
    const cover = createCoverSlide();
    const overridden: Slide = {
      ...cover,
      textOverrides: {
        headline: { text: 'HELLO\nWORLD', x: 130, y: 210, fontSize: 180.4, align: 'center', lineHeight: 1.2 },
        'chrome.year': { align: 'center' },
      },
    };
    const headline = layer(overridden, 'headline');
    expect(headline).toMatchObject({
      text: 'HELLO\nWORLD',
      x: 130,
      y: 210,
      fontSize: 180.4,
      align: 'center',
      lineHeight: 1.2,
      overridden: true,
      textOverridden: true,
      geometryOverridden: true,
    });
    const year = layer(overridden, 'chrome.year');
    expect(year).toMatchObject({ align: 'center', overridden: true, geometryOverridden: true });
    expect(year.text).toBe('2026');
    expect(year.textOverridden).toBe(false);

    const clamped: Slide = {
      ...cover,
      textOverrides: {
        headline: { x: -9999, y: 9999, fontSize: 5, align: 'center', lineHeight: 9 },
        'chrome.brand': { x: 9999, y: -500, fontSize: 999, lineHeight: 0.1 },
      },
    };
    expect(layer(clamped, 'headline')).toMatchObject({
      x: clampLayerX(-9999, COVER_LAYOUT.textWidth),
      y: clampLayerY(9999),
      fontSize: TEXT_LAYER_LIMITS.minFontSize,
      align: 'center',
      lineHeight: TEXT_LAYER_LIMITS.maxLineHeight,
    });
    expect(layer(clamped, 'chrome.brand')).toMatchObject({
      x: 1080 - 60,
      y: TEXT_LAYER_LIMITS.minY,
      fontSize: TEXT_LAYER_LIMITS.maxFontSize,
      lineHeight: TEXT_LAYER_LIMITS.minLineHeight,
    });

    const composite = createFeaturedSlide();
    const meta = layer(
      {
        ...composite,
        textOverrides: { metadata: { text: 'HACKED', x: 260 } },
      },
      'metadata',
    );
    expect(meta.text).toBe(layer(composite, 'metadata').text);
    expect(meta.x).toBe(260);
    expect(meta.textEditable).toBe(false);
  });
});

describe('patchSlideTextLayer', () => {
  it('stores only differences and strips the override at defaults', () => {
    const cover = createCoverSlide();
    const defaultHeadline = layer(cover, 'headline');
    const moved = patchSlideTextLayer(cover, settings, undefined, 'headline', {
      x: 140.04,
      y: 220,
      fontSize: 180,
      align: 'center',
      lineHeight: 1.05,
    });
    expect(moved.textOverrides).toEqual({
      headline: {
        x: 140,
        y: 220,
        fontSize: 180,
        align: 'center',
        lineHeight: 1.05,
      },
    });
    expect(layer(moved, 'headline')).toMatchObject({
      x: 140,
      y: 220,
      fontSize: 180,
      align: 'center',
      lineHeight: 1.05,
    });

    const restored = patchSlideTextLayer(moved, settings, undefined, 'headline', {
      x: defaultHeadline.defaultX,
      y: defaultHeadline.defaultY,
      fontSize: defaultHeadline.defaultFontSize,
      align: defaultHeadline.defaultAlign,
      lineHeight: defaultHeadline.defaultLineHeight,
    });
    expect('textOverrides' in restored).toBe(false);

    const withText = patchSlideTextLayer(cover, settings, undefined, 'headline', {
      text: 'FRESH\nLINES',
    });
    expect(withText.textOverrides).toEqual({ headline: { text: 'FRESH\nLINES' } });
    expect(layer(withText, 'headline')).toMatchObject({
      text: 'FRESH\nLINES',
      overridden: true,
      textOverridden: true,
      geometryOverridden: false,
    });
  });

  it('clamps stored values and ignores text patches on composite rows', () => {
    const cover = createCoverSlide();
    const clamped = patchSlideTextLayer(cover, settings, undefined, 'headline', {
      x: -9999,
      y: 9999,
      fontSize: 999,
      lineHeight: 0.01,
    });
    expect(clamped.textOverrides?.headline).toEqual({
      x: clampLayerX(-9999, COVER_LAYOUT.textWidth),
      y: clampLayerY(9999),
      fontSize: TEXT_LAYER_LIMITS.maxFontSize,
      lineHeight: TEXT_LAYER_LIMITS.minLineHeight,
    });

    const featured = createFeaturedSlide();
    const patched = patchSlideTextLayer(featured, settings, undefined, 'metadata', {
      text: 'NOT ALLOWED',
      x: 300,
    });
    expect(patched.textOverrides).toEqual({ metadata: { x: 300 } });
    expect(layer(patched, 'metadata').text).toBe(layer(featured, 'metadata').text);

    const unchanged = patchSlideTextLayer(cover, settings, undefined, 'missing-layer', { x: 10 });
    expect(unchanged).toBe(cover);
  });
});

describe('setSlideTextLayerText', () => {
  it('mirrors layer edits back to template fields and keeps the exact layer text', () => {
    const cover = createCoverSlide();
    const coverText = setSlideTextLayerText(cover, settings, undefined, 'headline', 'Fresh\nLines');
    expect(coverText.type === 'cover' && coverText.headline).toBe('Fresh\nLines');
    expect(layer(coverText, 'headline')).toMatchObject({
      text: 'Fresh\nLines',
      defaultText: 'FRESH\nLINES',
      textOverridden: true,
      geometryOverridden: false,
    });

    const showcase = createShowcaseSlide();
    const showcaseText = setSlideTextLayerText(showcase, settings, undefined, 'artist', 'the paper tides');
    expect(showcaseText.type === 'showcase' && showcaseText.artist).toBe('THE PAPER TIDES');
    expect(layer(showcaseText, 'artist').text).toBe('the paper tides');

    const showcaseTitle = setSlideTextLayerText(showcase, settings, undefined, 'title', '  Blue Hours  ');
    expect(showcaseTitle.type === 'showcase' && showcaseTitle.title).toBe('  Blue Hours  ');
    expect(layer(showcaseTitle, 'title')).toMatchObject({
      text: '  Blue Hours  ',
      defaultText: 'Blue Hours',
      textOverridden: true,
    });

    const editorial = createEditorialSlide();
    const dateText = setSlideTextLayerText(editorial, settings, undefined, 'date', 'week 1 · friday');
    expect(dateText.type === 'editorial' && dateText.dateLabel).toBe('WEEK 1 · FRIDAY');
    expect(layer(dateText, 'date').text).toBe('week 1 · friday');

    const top5 = createTop5Slide();
    const rowText = setSlideTextLayerText(top5, settings, undefined, 'row.1.title', 'Special Edition');
    expect(rowText.type === 'top5' && (rowText as Top5Slide).items[1].title).toBe('Special Edition');
    expect((rowText as Top5Slide).items[0].title).toBe(top5.items[0].title);
    expect(layer(rowText, 'row.1.title').text).toBe('Special Edition');

    const heading = setSlideTextLayerText(top5, settings, undefined, 'heading', 'best of the year');
    expect(heading.type === 'top5' && heading.heading).toBe('BEST OF THE YEAR');
    expect(layer(heading, 'heading').text).toBe('best of the year');

    const featured = createFeaturedSlide();
    expect(setSlideTextLayerText(featured, settings, undefined, 'metadata', 'NOPE')).toBe(featured);
  });
});

describe('clearing and resetting overrides', () => {
  it('clears text while keeping geometry, and resets geometry while keeping edited text', () => {
    const cover = createCoverSlide();
    const patched = patchSlideTextLayer(cover, settings, undefined, 'headline', {
      x: 150,
      text: 'CUSTOM',
    });
    expect(patched.textOverrides).toEqual({ headline: { x: 150, text: 'CUSTOM' } });

    const textCleared = clearSlideLayerTextOverride(patched, 'headline');
    expect(textCleared.textOverrides).toEqual({ headline: { x: 150 } });
    expect(layer(textCleared, 'headline').text).toBe(layer(cover, 'headline').text);

    const geometryReset = resetSlideTextLayerGeometry(patched, settings, undefined, 'headline');
    expect(geometryReset.textOverrides).toEqual({ headline: { text: 'CUSTOM' } });
    const resolved = layer(geometryReset, 'headline');
    expect(resolved).toMatchObject({
      text: 'CUSTOM',
      x: resolved.defaultX,
      y: resolved.defaultY,
      fontSize: resolved.defaultFontSize,
      align: resolved.defaultAlign,
      lineHeight: resolved.defaultLineHeight,
      geometryOverridden: false,
      textOverridden: true,
    });

    const fullyReset = resetSlideTextLayerGeometry(textCleared, settings, undefined, 'headline');
    expect('textOverrides' in fullyReset).toBe(false);

    const noText = clearSlideLayerTextOverride(textCleared, 'headline');
    expect(noText).toBe(textCleared);
  });

  it('clears text overrides for groups of layers and merges into other overrides', () => {
    const cover = {
      ...createCoverSlide(),
      textOverrides: {
        'chrome.brand': { text: 'EDIT\nBRAND' },
        'chrome.kicker': { x: 540 },
        'chrome.year': { text: '2028', align: 'center' as const },
      },
    };
    expect(clearSlideLayerTextOverrides(cover, ['chrome.brand']).textOverrides).toEqual({
      'chrome.kicker': { x: 540 },
      'chrome.year': { text: '2028', align: 'center' },
    });
    expect(clearSlideLayerTextOverrides(cover, ['chrome.brand', 'chrome.year']).textOverrides).toEqual({
      'chrome.kicker': { x: 540 },
      'chrome.year': { align: 'center' },
    });
    expect(
      'textOverrides' in
        clearSlideLayerTextOverrides(cover, ['chrome.brand', 'chrome.year', 'chrome.kicker']),
    ).toBe(true);
    expect('textOverrides' in clearSlideLayerTextOverride(cover, 'chrome.brand')).toBe(true);
    const cleared = clearSlideLayerTextOverrides(
      {
        ...cover,
        textOverrides: {
          'chrome.brand': { text: 'EDIT\nBRAND' },
          'chrome.kicker': { text: 'NEW KICKER' },
        },
      },
      ['chrome.brand', 'chrome.kicker'],
    );
    expect('textOverrides' in cleared).toBe(false);
  });
});

describe('canvas format scaling for text layers', () => {
  const squareSettings = { ...settings, canvasFormat: 'square' as const };
  const resolveFor = (slide: Slide, config = squareSettings, id = 'headline') =>
    findTextLayer(resolveSlideTextLayers(slide, config, undefined), id)!;

  it('scales vertical geometry by 0.8 for square while keeping x and width', () => {
    const cover = createCoverSlide();
    const vertical = resolveFor(cover, settings);
    const square = resolveFor(cover);
    expect(square.x).toBe(vertical.x);
    expect(square.width).toBe(vertical.width);
    expect(square.lineHeight).toBe(vertical.lineHeight);
    expect(square.defaultY).toBe(190 * 0.8);
    expect(square.y).toBeCloseTo(vertical.y * 0.8, 1);
    expect(square.defaultFontSize).toBeCloseTo(vertical.defaultFontSize * 0.8, 1);
    expect(square.fontSize).toBeCloseTo(vertical.fontSize * 0.8, 1);
    expect(square.refX).toBe(vertical.refX);
    expect(square.refY).toBe(vertical.refY);
    expect(square.refFontSize).toBe(vertical.refFontSize);
    expect(square.overridden).toBe(false);

    for (const template of [
      createShowcaseSlide(),
      createEditorialSlide(),
      createFeaturedSlide(),
      createTop5Slide(),
    ]) {
      for (const verticalLayer of resolveSlideTextLayers(template, settings)) {
        const squareLayer = resolveSlideTextLayers(template, squareSettings).find(
          (entry) => entry.id === verticalLayer.id,
        );
        expect(squareLayer).toBeDefined();
        expect(squareLayer!.x).toBe(verticalLayer.x);
        expect(squareLayer!.y).toBeCloseTo(verticalLayer.y * 0.8, 1);
        expect(squareLayer!.fontSize).toBeCloseTo(verticalLayer.fontSize * 0.8, 1);
      }
    }
  });

  it('stores edits in reference coordinates so presets round-trip', () => {
    const cover = createCoverSlide();
    const patchedSquare = patchSlideTextLayer(cover, squareSettings, undefined, 'headline', {
      x: 130,
      y: 168,
      fontSize: 80,
    });
    expect(patchedSquare.textOverrides).toEqual({
      headline: { x: 130, y: 210, fontSize: 100 },
    });
    expect(resolveFor(patchedSquare)).toMatchObject({ x: 130, y: 168, fontSize: 80 });
    expect(resolveFor(patchedSquare, settings)).toMatchObject({
      x: 130,
      y: 210,
      fontSize: 100,
    });

    const patchedVertical = patchSlideTextLayer(cover, settings, undefined, 'headline', {
      y: 220,
      fontSize: 140,
    });
    expect(patchedVertical.textOverrides).toEqual({ headline: { y: 220, fontSize: 140 } });
    expect(resolveFor(patchedVertical)).toMatchObject({ y: 176, fontSize: 112 });

    const reset = resetSlideTextLayerGeometry(patchedSquare, squareSettings, undefined, 'headline');
    expect('textOverrides' in reset).toBe(false);
    expect(resolveFor(reset)).toMatchObject({ y: 152, defaultY: 152 });
  });

  it('clamps square Y edits to the 1080px canvas and normalises back to reference space', () => {
    const cover = createCoverSlide();
    const clamped = patchSlideTextLayer(cover, squareSettings, undefined, 'headline', {
      y: 9999,
    });
    expect(clamped.textOverrides).toEqual({ headline: { y: 1320 } });
    expect(resolveFor(clamped).y).toBe(1056);
    expect(resolveFor(clamped, settings).y).toBe(1320);
  });
});

describe('text layer limits', () => {
  it('clamps geometry, typography and text length', () => {
    expect(clampLayerX(-9999, COVER_LAYOUT.textWidth)).toBe(-COVER_LAYOUT.textWidth + 60);
    expect(clampLayerX(9999, COVER_LAYOUT.textWidth)).toBe(1080 - 60);
    expect(clampLayerY(-9999)).toBe(TEXT_LAYER_LIMITS.minY);
    expect(clampLayerY(9999)).toBe(1350 - 24);
    expect(clampFontSize(5)).toBe(TEXT_LAYER_LIMITS.minFontSize);
    expect(clampFontSize(999)).toBe(TEXT_LAYER_LIMITS.maxFontSize);
    expect(clampFontSize(120.44)).toBe(120.4);
    expect(clampLineHeight(0.1)).toBe(TEXT_LAYER_LIMITS.minLineHeight);
    expect(clampLineHeight(9)).toBe(TEXT_LAYER_LIMITS.maxLineHeight);
    expect(clampLineHeight(1.234)).toBe(1.23);
    expect(sanitizeLayerText('x'.repeat(700))).toHaveLength(TEXT_LAYER_LIMITS.maxTextLength);
    expect(sanitizeLayerText('')).toBe('');
  });
});
