import { describe, expect, it } from 'vitest';
import { createDemoProject } from '../src/data/demo';
import {
  batchAlbumToTop5Item,
  normalizeProject,
  normalizeTop5Item,
  parseBatchMetadataJson,
  parseProjectJson,
  ProjectValidationError,
} from '../src/lib/validate';
import type { Top5Slide } from '../src/types/project';

function album(overrides: Record<string, unknown> = {}) {
  return { artist: 'Nora Vale', title: 'Amber Dunes', ...overrides };
}

describe('normalizeProject', () => {
  it('round-trips the bundled demo project without changing it', () => {
    const demo = createDemoProject();
    const restored = normalizeProject(JSON.parse(JSON.stringify(demo)));
    expect(restored).toEqual(demo);
  });

  it('fills defaults for a minimal project', () => {
    const project = normalizeProject({
      slides: [{ type: 'showcase', title: '  Blue Hours  ', artist: ' the paper tides ' }],
    });
    expect(project.version).toBe(1);
    expect(project.name).toBe('Untitled project');
    expect(project.settings).toEqual({
      year: '2026',
      brandName: 'THE ALBUMS COLLECTOR',
      accentColor: '#6C5CE7',
      headlineFont: 'Anton',
      bodyFont: 'Inter',
    });
    const slide = project.slides[0];
    expect(slide).toMatchObject({
      type: 'showcase',
      title: 'Blue Hours',
      artist: 'THE PAPER TIDES',
      watermarkOpacity: 0.16,
    });
    expect(slide.id.length).toBeGreaterThan(0);
  });

  it('normalises settings (brand casing, short hex, year numbers, fonts)', () => {
    const project = normalizeProject({
      slides: [{ type: 'cover' }],
      settings: {
        year: 2027,
        brandName: '  the albums club ',
        accentColor: '#f0f',
        headlineFont: '  playfair display ',
        bodyFont: 'dm sans',
      },
    });
    expect(project.settings).toEqual({
      year: '2027',
      brandName: 'THE ALBUMS CLUB',
      accentColor: '#FF00FF',
      headlineFont: 'Playfair Display',
      bodyFont: 'DM Sans',
    });
  });

  it('falls back for unknown or malformed font choices', () => {
    const unknown = normalizeProject({
      slides: [{ type: 'cover' }],
      settings: { headlineFont: 'Comic Sans MS', bodyFont: 42 },
    });
    expect(unknown.settings.headlineFont).toBe('Anton');
    expect(unknown.settings.bodyFont).toBe('Inter');

    const aliases = normalizeProject({
      slides: [{ type: 'cover' }],
      settings: { headline_font: 'bebas neue', body_font: 'space grotesk' },
    });
    expect(aliases.settings.headlineFont).toBe('Bebas Neue');
    expect(aliases.settings.bodyFont).toBe('Space Grotesk');
  });

  it('normalises per-slide video sound settings without adding them to old slides', () => {
    const project = normalizeProject({
      slides: [
        {
          type: 'cover',
          backgroundImage: 'data:video/webm;base64,AAAA',
          videoSound: 'true',
          videoVolume: '1.7',
        },
        { type: 'showcase', videoSound: false, videoVolume: '0.35' },
        { type: 'editorial', backgroundImage: 'data:video/webm;base64,AAAA' },
        { type: 'featured', videoSound: 'nonsense', videoVolume: 'loud' },
      ],
    });
    expect(project.slides[0]).toMatchObject({ videoSound: true, videoVolume: 1 });
    expect(project.slides[1]).toMatchObject({ videoSound: false, videoVolume: 0.35 });
    expect('videoSound' in project.slides[2]).toBe(false);
    expect('videoVolume' in project.slides[2]).toBe(false);
    expect('videoSound' in project.slides[3]).toBe(false);
    expect('videoVolume' in project.slides[3]).toBe(false);
  });

  it('normalises canvasFormat presets and keeps vertical implicit', () => {
    const square = normalizeProject({
      slides: [{ type: 'cover' }],
      settings: { canvasFormat: 'square' },
    });
    expect(square.settings.canvasFormat).toBe('square');

    const aliased = normalizeProject({
      slides: [{ type: 'cover' }],
      settings: { canvas_format: '1080x1080' },
    });
    expect(aliased.settings.canvasFormat).toBe('square');

    for (const settings of [
      {},
      { canvasFormat: 'vertical' },
      { canvasFormat: 'portrait' },
      { canvasFormat: 'bogus' },
      { canvasFormat: 42 },
    ]) {
      const project = normalizeProject({ slides: [{ type: 'cover' }], settings });
      expect('canvasFormat' in project.settings).toBe(false);
    }

    const roundTrip = normalizeProject(JSON.parse(JSON.stringify(square)));
    expect(roundTrip).toEqual(square);
  });

  it('normalises per-slide videoEdit values and drops invalid or empty edits', () => {
    const project = normalizeProject({
      slides: [
        {
          type: 'cover',
          videoEdit: {
            trimStart: '2',
            trimEnd: 15,
            speed: 1.5,
            fit: 'crop',
            zoom: 8,
            panX: -999,
            panY: 12.34,
            fadeIn: 0.5,
            fadeOut: 99,
            loopMode: 'pingpong',
            fps: '60',
            audioDataUrl: 'data:audio/wav;base64,AAAA',
            audioName: '  track.wav ',
          },
        },
        {
          type: 'showcase',
          video_edit: { trim_start: 1, trim_end: 4, outputFps: 24 },
        },
        { type: 'editorial', videoEdit: { speed: 3, fps: 25, fit: 'stretch' } },
        { type: 'featured', videoEdit: { audioName: 'orphan.mp3' } },
        { type: 'top5', videoEdit: [] },
      ],
    });

    expect(project.slides[0].videoEdit).toEqual({
      trimStart: 2,
      trimEnd: 15,
      speed: 1.5,
      fit: 'fill',
      zoom: 3,
      panX: -50,
      panY: 12.3,
      fadeIn: 0.5,
      fadeOut: 30,
      loopMode: 'boomerang',
      fps: 60,
      audioDataUrl: 'data:audio/wav;base64,AAAA',
      audioName: 'track.wav',
    });
    expect(project.slides[1].videoEdit).toEqual({
      trimStart: 1,
      trimEnd: 4,
      fps: 24,
    });
    for (const slide of project.slides.slice(2)) {
      expect('videoEdit' in slide).toBe(false);
    }

    const roundTrip = normalizeProject(JSON.parse(JSON.stringify(project)));
    expect(roundTrip).toEqual(project);
  });

  it('keeps an explicitly blank year while defaulting a missing year', () => {
    const blank = normalizeProject({ slides: [{ type: 'cover' }], settings: { year: '' } });
    expect(blank.settings.year).toBe('');
    const spaces = normalizeProject({ slides: [{ type: 'cover' }], settings: { year: '   ' } });
    expect(spaces.settings.year).toBe('');
    const missing = normalizeProject({ slides: [{ type: 'cover' }], settings: {} });
    expect(missing.settings.year).toBe('2026');
  });

  it('regenerates duplicate slide ids', () => {
    const project = normalizeProject({
      slides: [
        { type: 'cover', id: 'same' },
        { type: 'showcase', id: 'same' },
        { type: 'editorial', id: 'unique' },
      ],
    });
    const ids = project.slides.map((slide) => slide.id);
    expect(ids[0]).toBe('same');
    expect(ids[1]).not.toBe('same');
    expect(ids[2]).toBe('unique');
    expect(new Set(ids).size).toBe(3);
  });

  it('normalises Top 5 slides and their albums', () => {
    const project = normalizeProject({
      slides: [
        {
          type: 'top5',
          heading: 'best of the year',
          items: [
            { title: 'A', artist: 'one', hype: 'very_low', projection: '120%' },
            { title: 'B', artist: 'two', hype: 'medium', projection: 'x' },
            { title: 'C', artist: 'three', hype: 'nonsense' },
          ],
        },
      ],
    });
    const slide = project.slides[0] as Top5Slide;
    expect(slide.heading).toBe('best of the year');
    expect(slide.items).toHaveLength(3);
    expect(slide.items[0]).toMatchObject({ title: 'A', artist: 'one', hype: 'VERY LOW', projection: 100, genre: 'ALTERNATIVE', country: 'USA' });
    expect(slide.items[1]).toMatchObject({ hype: 'MODERATE', projection: 50 });
    expect(slide.items[2]).toMatchObject({ hype: 'MODERATE', projection: 50 });
    expect(new Set(slide.items.map((item) => item.id)).size).toBe(3);
  });

  it('expands an empty Top 5 slide into five placeholder albums', () => {
    const project = normalizeProject({ slides: [{ type: 'top5', items: [] }] });
    const slide = project.slides[0] as Top5Slide;
    expect(slide.items).toHaveLength(5);
    expect(slide.heading).toBe('TOP 5 ALBUMS');
  });

  it('keeps an intentionally empty Top 5 heading when loading an autosave or project file', () => {
    const hidden = normalizeProject({
      slides: [{ type: 'top5', heading: '', items: [{ title: 'A', artist: 'One' }] }],
    });
    expect((hidden.slides[0] as Top5Slide).heading).toBe('');
    const blank = normalizeProject({
      slides: [{ type: 'top5', heading: '   ', items: [{ title: 'A', artist: 'One' }] }],
    });
    expect((blank.slides[0] as Top5Slide).heading).toBe('');
  });

  it('keeps showcase and Top 5 backdrop images', () => {
    const project = normalizeProject({
      slides: [
        { type: 'showcase', title: 'A', artist: 'B', coverImage: 'data:cover', backgroundImage: 'data:backdrop' },
        { type: 'top5', items: [{ title: 'A', artist: 'B' }], watermarkOpacity: 0.2 },
      ],
    });
    expect(project.slides[0]).toMatchObject({
      coverImage: 'data:cover',
      backgroundImage: 'data:backdrop',
    });
    expect(project.slides[1].watermarkOpacity).toBe(0.2);
  });

  it('caps imported Top 5 lists at five albums', () => {
    const items = Array.from({ length: 8 }, (_, index) => ({ title: `Album ${index}`, artist: 'Artist' }));
    const project = normalizeProject({ slides: [{ type: 'top5', items }] });
    expect((project.slides[0] as Top5Slide).items).toHaveLength(5);
  });

  it('rejects malformed projects with explanatory errors', () => {
    expect(() => normalizeProject(null)).toThrow(ProjectValidationError);
    expect(() => normalizeProject({ name: 'No slides' })).toThrow(/missing a "slides" array/);
    expect(() => normalizeProject({ slides: [] })).toThrow(/no slides/);
    expect(() => normalizeProject({ slides: [{ type: 'carousel' }] })).toThrow(/unknown template "carousel"/);
    expect(() => normalizeProject({ slides: [{ type: 'cover' }, 'nope'] })).toThrow(/Slide 2 is not a valid object/);
    expect(() => normalizeProject({ slides: Array.from({ length: 81 }, () => ({ type: 'cover' })) })).toThrow(/too many slides/);
  });

  it('reports invalid JSON as a project validation error', () => {
    expect(() => parseProjectJson('{ not json')).toThrow(ProjectValidationError);
    expect(() => parseProjectJson('{ not json')).toThrow(/not valid JSON/);
  });
});

describe('per-slide textOverrides normalization', () => {
  it('keeps known layer overrides with clamped values and drops noise', () => {
    const project = normalizeProject({
      slides: [
        {
          type: 'cover',
          textOverrides: {
            headline: {
              text: '  Hello\nWorld  ',
              x: -9999,
              y: 9999,
              fontSize: 5,
              align: 'CENTER',
              lineHeight: 0.1,
              extra: 1,
            },
            'chrome.year': { align: 'right', text: '' },
            'row.0.artist': { x: 140.26, fontSize: 42.04, lineHeight: 1.234 },
            'row.99.title': { text: 'Ghost row' },
            'chrome.brand': {},
            'chrome.kicker': { x: 'bad', y: null, fontSize: null, align: 'justify' },
            unknown: { x: 10 },
            'row.x.rank': { x: 10 },
            metadata: 'nope',
          },
        },
      ],
    });
    expect(project.slides[0].textOverrides).toEqual({
      headline: { text: '  Hello\nWorld  ', x: -1020, y: 1326, fontSize: 8, align: 'center', lineHeight: 0.6 },
      'chrome.year': { text: '', align: 'right' },
      'row.0.artist': { x: 140.3, fontSize: 42, lineHeight: 1.23 },
      'row.99.title': { text: 'Ghost row' },
    });
  });

  it('accepts snake_case, caps the text length, caps entries and omits empty maps', () => {
    const aliased = normalizeProject({
      slides: [{ type: 'showcase', text_overrides: { title: { x: 100.04, text: 'x'.repeat(700) } } }],
    });
    const override = aliased.slides[0].textOverrides?.title;
    expect(override?.x).toBe(100);
    expect(override?.text).toHaveLength(600);

    const many = Object.fromEntries(
      Array.from({ length: 100 }, (_, index) => [`row.${index}.artist`, { x: 100 + index }]),
    );
    const capped = normalizeProject({ slides: [{ type: 'top5', textOverrides: many }] });
    expect(Object.keys(capped.slides[0].textOverrides ?? {})).toHaveLength(80);

    const empty = normalizeProject({
      slides: [
        { type: 'cover' },
        { type: 'cover', textOverrides: { 'chrome.kicker': { align: 'justify' } } },
        { type: 'cover', textOverrides: [] },
      ],
    });
    for (const slide of empty.slides) {
      expect('textOverrides' in slide).toBe(false);
    }
  });
});

describe('normalizeTop5Item', () => {
  it('keeps an existing id unless freshId is requested', () => {
    expect(normalizeTop5Item({ id: 'album-1', title: 'A', artist: 'B' }, 0).id).toBe('album-1');
    expect(normalizeTop5Item({ id: 'album-1', title: 'A', artist: 'B' }, 0, { freshId: true }).id).not.toBe('album-1');
  });

  it('throws for non-object entries', () => {
    expect(() => normalizeTop5Item('nope', 2)).toThrow(/Album 3 in the Top 5 slide/);
  });
});

describe('parseBatchMetadataJson', () => {
  it('accepts a bare array and normalises every field', () => {
    const albums = parseBatchMetadataJson(
      JSON.stringify([
        album({
          genre: 'dream pop',
          country: 'usa',
          hype: 'very-low',
          projection: 99.6,
          artworkUrl: 'data:image/png;base64,AAA',
        }),
      ]),
    );
    expect(albums).toEqual([
      {
        artist: 'NORA VALE',
        title: 'Amber Dunes',
        coverImage: 'data:image/png;base64,AAA',
        backgroundImage: undefined,
        genre: 'DREAM POP',
        country: 'USA',
        hype: 'VERY LOW',
        projection: 100,
      },
    ]);
  });

  it('accepts { albums }, { items } and { releases } wrappers', () => {
    for (const key of ['albums', 'items', 'releases']) {
      const parsed = parseBatchMetadataJson(JSON.stringify({ [key]: [album(), album({ title: 'Blue Hours' })] }));
      expect(parsed.map((entry) => entry.title)).toEqual(['Amber Dunes', 'Blue Hours']);
    }
  });

  it('accepts a single album object or { album } wrapper', () => {
    expect(parseBatchMetadataJson(JSON.stringify(album())).map((a) => a.title)).toEqual(['Amber Dunes']);
    expect(parseBatchMetadataJson(JSON.stringify({ album: album({ band: 'Solo Act', artist: undefined }) }))[0].artist).toBe(
      'SOLO ACT',
    );
  });

  it('supports field aliases and defaults', () => {
    const [entry] = parseBatchMetadataJson(
      JSON.stringify([
        {
          band: 'Lumen Park',
          albumTitle: 'Neon Weather',
          cover: 'data:cover',
          background_image: 'data:bg',
          style: 'synth rock',
          origin: 'australia',
          hypeLevel: 'high',
          score: 88,
        },
      ]),
    );
    expect(entry).toMatchObject({
      artist: 'LUMEN PARK',
      title: 'Neon Weather',
      coverImage: 'data:cover',
      backgroundImage: 'data:bg',
      genre: 'SYNTH ROCK',
      country: 'AUSTRALIA',
      hype: 'HIGH',
      projection: 88,
    });

    const [minimal] = parseBatchMetadataJson(JSON.stringify([{ artist: 'A', title: 'B' }]));
    expect(minimal).toMatchObject({ genre: 'ALTERNATIVE', country: 'USA', hype: 'MODERATE', projection: 50 });
    expect(minimal.coverImage).toBeUndefined();
  });

  it('rejects bad input with helpful messages', () => {
    expect(() => parseBatchMetadataJson('nope')).toThrow(/not valid JSON/);
    expect(() => parseBatchMetadataJson('[]')).toThrow(/contains no albums/);
    expect(() => parseBatchMetadataJson(JSON.stringify({ albums: [] }))).toThrow(/contains no albums/);
    expect(() => parseBatchMetadataJson('[1, 2]')).toThrow(/Album 1 is not a valid object/);
    expect(() => parseBatchMetadataJson(JSON.stringify([album(), { artist: 'No Title' }]))).toThrow(
      /Album 2 needs both an "artist" and a "title"/,
    );
    expect(() => parseBatchMetadataJson(JSON.stringify({ foo: 'bar' }))).toThrow(/Expected an array of albums/);
    expect(() => parseBatchMetadataJson(JSON.stringify(Array.from({ length: 61 }, () => album())))).toThrow(
      /at most 60 albums/,
    );
  });

  it('points users to Load project when given a full project file', () => {
    expect(() => parseBatchMetadataJson(JSON.stringify(createDemoProject()))).toThrow(/full project file/i);
  });
});

describe('batchAlbumToTop5Item', () => {
  it('maps imported albums into ranked items with fresh ids', () => {
    const items = parseBatchMetadataJson(
      JSON.stringify([album({ coverImage: 'data:a' }), album({ title: 'Blue Hours' })]),
    ).map(batchAlbumToTop5Item);
    expect(items[0]).toMatchObject({
      title: 'Amber Dunes',
      artist: 'NORA VALE',
      coverImage: 'data:a',
      genre: 'ALTERNATIVE',
      country: 'USA',
      hype: 'MODERATE',
      projection: 50,
    });
    expect(items[0].id).not.toBe(items[1].id);
  });
});
