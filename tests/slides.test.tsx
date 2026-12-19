import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { chromeKicker } from '../src/components/slides/SlideChrome';
import { SlideCanvas } from '../src/components/slides/SlideCanvas';
import { createDemoProject } from '../src/data/demo';
import { HYPE_BADGES, projectionBadge } from '../src/lib/style';
import type { ProjectSettings, Slide } from '../src/types/project';

const demo = createDemoProject();
const settings = demo.settings;

function render(slide: Slide, index: number, overrides: Partial<ProjectSettings> = {}, interactive = false) {
  return renderToStaticMarkup(
    <SlideCanvas
      slide={slide}
      settings={{ ...settings, ...overrides }}
      index={index}
      total={demo.slides.length}
      interactive={interactive}
      onNavigate={() => undefined}
    />,
  );
}

function byType<T extends Slide['type']>(type: T): Extract<Slide, { type: T }> {
  const slide = demo.slides.find((entry) => entry.type === type);
  if (!slide) throw new Error(`Demo project is missing a ${type} slide.`);
  return slide as Extract<Slide, { type: T }>;
}

describe('SlideCanvas chrome', () => {
  it('renders brand wordmark, year and static pagination on every template', () => {
    for (const [index, slide] of demo.slides.entries()) {
      const html = render(slide, index);
      expect(html).toContain(`data-slide-canvas="${slide.type}"`);
      expect(html).toContain('THE ALBUMS');
      expect(html).toContain('COLLECTOR');
      expect(html).toContain('YEAR IN REVIEW');
      expect(html).toContain('2026');
      // Static chrome must not nest <button> elements inside clickable cards.
      expect(html).not.toContain('<button');
    }
  });

  it('renders 1080×1080 canvases', () => {
    const html = render(demo.slides[0], 0);
    expect(html).toContain('width:1080px');
    expect(html).toContain('height:1080px');
    expect(html).toContain('max-width:100%');
  });

  it('omits navigation arrows and pagination dots when showNavigation is false', () => {
    const html = renderToStaticMarkup(
      <SlideCanvas
        slide={demo.slides[0]}
        settings={settings}
        index={0}
        total={demo.slides.length}
        showNavigation={false}
      />,
    );
    expect(html).not.toContain('M22.5 7.5 L11.5 18 L22.5 28.5');
    expect(html).not.toContain('M13.5 7.5 L24.5 18 L13.5 28.5');
    expect(html).not.toContain('rgba(255, 255, 255, 0.3)');
    expect(html).toContain('THE ALBUMS');
    expect(html).toContain('YEAR IN REVIEW');
  });

  it('uses interactive buttons and an active dot when interactive', () => {
    const html = render(demo.slides[1], 1, {}, true);
    expect(html).toContain('aria-label="Previous slide"');
    expect(html).toContain('aria-label="Next slide"');
    expect(html.match(/aria-label="Go to slide/g)).toHaveLength(demo.slides.length);
    expect(html).toContain('aria-label="Go to slide 2"');
    expect(html).toContain('aria-current="true"');
    expect(html.match(/aria-current="true"/g)).toHaveLength(1);
  });

  it('applies the custom settings to the chrome', () => {
    const html = render(demo.slides[0], 0, { year: '2027', brandName: 'THE ALBUMS EDIT', accentColor: '#F0478F' });
    expect(html).toContain('2027');
    expect(html).toContain('<span>THE ALBUMS</span><span>EDIT</span>');
    expect(html).toContain('#F0478F');
    expect(html).not.toContain('2026');
  });

  it('applies the selected headline and body fonts across the slide', () => {
    const custom = {
      headlineFont: 'Playfair Display' as const,
      bodyFont: 'DM Sans' as const,
    };
    for (const [index, slide] of demo.slides.entries()) {
      const html = render(slide, index, custom);
      expect(html).toContain('Playfair Display');
      expect(html).toContain('DM Sans');
      expect(html).not.toContain('Anton, Impact');
    }

    const oswald = render(demo.slides[0], 0, { headlineFont: 'Oswald' });
    expect(oswald).toContain('Oswald');
    expect(oswald).toContain('font-weight:600');
  });

  it('keeps slide videos muted unless the workspace explicitly allows sound', () => {
    const video = 'data:video/webm;base64,GkXfo0AgQoaBAUL3gQFC8oEE';
    const slide = {
      ...byType('cover'),
      backgroundImage: video,
      videoSound: true,
      videoVolume: 0.4,
    };

    const thumbnail = render(slide, 0);
    expect(thumbnail).toMatch(/<video[^>]*muted=""/);

    const preview = renderToStaticMarkup(
      <SlideCanvas
        slide={slide}
        settings={settings}
        index={0}
        total={demo.slides.length}
        allowVideoSound
      />,
    );
    expect(preview).not.toMatch(/<video[^>]*muted=""/);

    const optedOut = renderToStaticMarkup(
      <SlideCanvas
        slide={{ ...slide, videoSound: false }}
        settings={settings}
        index={0}
        total={demo.slides.length}
        allowVideoSound
      />,
    );
    expect(optedOut).toMatch(/<video[^>]*muted=""/);
  });

  it('uses the project name as the top-right kicker and strips a trailing year', () => {
    expect(chromeKicker('Year in Review 2026')).toBe('YEAR IN REVIEW');
    expect(chromeKicker('Best of 2026')).toBe('BEST OF');
    expect(chromeKicker('   ')).toBe('YEAR IN REVIEW');

    const html = renderToStaticMarkup(
      <SlideCanvas
        slide={demo.slides[0]}
        settings={settings}
        projectName="asd"
        index={0}
        total={demo.slides.length}
      />,
    );
    expect(html).toContain('>ASD<');
    expect(html).toContain('>2026<');
    expect(html).not.toContain('YEAR IN REVIEW');

    const yearBlank = renderToStaticMarkup(
      <SlideCanvas
        slide={demo.slides[0]}
        settings={{ ...settings, year: '' }}
        projectName="Best of the Year"
        index={0}
        total={demo.slides.length}
      />,
    );
    expect(yearBlank).toContain('>BEST OF THE YEAR<');
    expect(yearBlank).not.toContain('2026');
  });
});

describe('CoverSlide', () => {
  it('renders the stacked headline and fits within the canvas', () => {
    const slide = byType('cover');
    const html = render(slide, 0);
    for (const line of ['THE BEST', 'ROCK', 'ALBUMS', 'OF THE YEAR']) {
      expect(html).toContain(`>${line}</div>`);
    }
    const match = html.match(/font-size:([\d.]+)px/);
    expect(match).not.toBeNull();
    expect(Number(match?.[1])).toBeGreaterThan(150);
    expect(Number(match?.[1])).toBeLessThanOrEqual(292);
    expect(html).toContain('scaleX(0.9)');
  });

  it('applies the backdrop photo at the configured watermark opacity', () => {
    const html = render(
      { ...byType('cover'), backgroundImage: 'data:image/png;base64,YmFja2Ryb3A=', watermarkOpacity: 0.32 },
      0,
    );
    expect(html).toContain('data:image/png;base64,YmFja2Ryb3A=');
    expect(html).toContain('opacity:0.32');
    expect(html).toContain('<img');
  });

  it('renders a looping video instead of an image for video backdrops', () => {
    const video = 'data:video/webm;base64,GkXfo0AgQoaBAUL3gQFC8oEE';
    const cover = render(
      { ...byType('cover'), backgroundImage: video, watermarkOpacity: 0.3 },
      0,
    );
    expect(cover).toContain('<video');
    expect(cover).toContain('data-slide-video="watermark"');
    expect(cover).toContain(video);
    expect(cover).toContain('opacity:0.3');

    const editorial = render({ ...byType('editorial'), backgroundImage: video }, 3);
    expect(editorial).toContain('data-slide-video="full-bleed"');

    const featured = render({ ...byType('featured'), backgroundImage: video }, 4);
    expect(featured).toContain('data-slide-video="full-bleed"');

    const showcase = render({ ...byType('showcase'), backgroundImage: video }, 1);
    expect(showcase).toContain('data-slide-video="watermark"');

    const top5 = render({ ...byType('top5'), backgroundImage: video }, 5);
    expect(top5).toContain('data-slide-video="watermark"');
  });
});

describe('ShowcaseSlide', () => {
  it('renders the centred cover, title and accented artist', () => {
    const slide = byType('showcase');
    const html = render(slide, 1, { accentColor: '#22CFE6' });
    expect(html).toContain('American Football');
    expect(html).toContain('AMERICAN FOOTBALL');
    expect(html).toContain('#22CFE6');
    // Demo artwork is bundled and inlined for offline export.
    expect(html).toMatch(/<img[^>]+src="(data:image\/svg\+xml|data:image\/png|data:image\/jpeg)/);
  });

  it('shows a designed placeholder when no cover is provided', () => {
    const html = render({ ...byType('showcase'), coverImage: undefined }, 1);
    expect(html).toContain('Add cover art');
  });

  it('uses a custom backdrop image when provided instead of the cover copy', () => {
    const slide = {
      ...byType('showcase'),
      coverImage: 'data:image/png;base64,Y292ZXI=',
      backgroundImage: 'data:image/png;base64,YmFja2Ryb3A=',
    };
    const html = render(slide, 1);
    expect(html.match(/data:image\/png;base64,YmFja2Ryb3A=/g)).toHaveLength(1);
    expect(html.match(/data:image\/png;base64,Y292ZXI=/g)).toHaveLength(1);

    const fallback = render({ ...slide, backgroundImage: undefined }, 1);
    expect(fallback.match(/data:image\/png;base64,Y292ZXI=/g)).toHaveLength(2);
  });
});

describe('EditorialSlide', () => {
  it('renders the date line, headline and accent-highlighted footer word', () => {
    const slide = byType('editorial');
    const html = render(slide, 3, { accentColor: '#2ED6A1' });
    expect(html).toContain('WEEK 49 · FRIDAY, DECEMBER 4');
    expect(html).toContain('>NEW ALBUMS</div>');
    expect(html).toContain('>OUT TODAY</div>');
    expect(html).toContain('THE');
    expect(html).toContain('COLLECTOR');
    // Footer highlights the word ALBUMS in the accent color.
    const footerAccent = html.match(/<span style="color:(#[0-9A-F]{6})">ALBUMS <\/span>/);
    expect(footerAccent?.[1]).toBe('#2ED6A1');
  });
});

describe('FeaturedSlide', () => {
  it('renders artist, title, metadata line and coloured badges', () => {
    const slide = byType('featured');
    const html = render(slide, 4);
    expect(html).toContain('LUMEN PARK');
    expect(html).toContain('Neon Weather');
    expect(html).toContain('SYNTH ROCK');
    expect(html).toContain('AUSTRALIA');
    expect(html).toContain('>HYPE<');
    expect(html).toContain('>PROJECTION<');
    expect(html).toContain('background-color:#34D399');
    expect(html).toContain('>HIGH<');
    expect(html).toContain('>88<');
  });

  it('switches badge colors with hype and projection', () => {
    const slide = byType('featured');
    const low = render({ ...slide, hype: 'VERY LOW', projection: 34 }, 4);
    expect(low).toContain(HYPE_BADGES['VERY LOW'].background);
    expect(low).toContain(projectionBadge(34).background);
    expect(low).not.toContain(HYPE_BADGES.HIGH.background);

    const moderate = render({ ...slide, hype: 'MODERATE', projection: 55 }, 4);
    expect(moderate).toContain(HYPE_BADGES.MODERATE.background);
    expect(moderate).toContain(projectionBadge(55).background);
    expect(projectionBadge(55).background).toBe('#F4A261');
  });
});

describe('Top5Slide', () => {
  it('renders five ranked albums with artist, title, metadata and badges', () => {
    const slide = byType('top5');
    const html = render(slide, 5);
    expect(html).toContain('TOP 5 ALBUMS');
    expect(html).toContain('THE SHORTLIST');
    expect(html).toContain('5 ALBUMS');
    for (const [index, item] of slide.items.entries()) {
      expect(html).toContain(`>${String(index + 1).padStart(2, '0')}<`);
      expect(html).toContain(item.title);
      expect(html).toContain(item.artist.toUpperCase());
    }
    expect(html).toContain(projectionBadge(93).background);
    expect(html).toContain(projectionBadge(84).background);
    expect(html).toContain(projectionBadge(61).background);
    expect(html).toContain(projectionBadge(34).background);
    expect(html).toContain('VERY LOW');
  });

  it('hides the heading and shifts the list up when heading is empty', () => {
    const withHeading = render(byType('top5'), 5);
    const withoutHeading = render({ ...byType('top5'), heading: '' }, 5);
    expect(withHeading).toContain('TOP 5 ALBUMS');
    expect(withoutHeading).not.toContain('TOP 5 ALBUMS');
    expect(withHeading).toContain('top:240px');
    expect(withoutHeading).toContain('top:144px');
  });
});
