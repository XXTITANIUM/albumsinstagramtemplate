import amberDunes from '../assets/demo/amber-dunes.svg';
import blueHours from '../assets/demo/blue-hours.svg';
import editorialStage from '../assets/demo/editorial-stage.jpg';
import greenRoom from '../assets/demo/green-room.svg';
import heroCrowd from '../assets/demo/hero-crowd.jpg';
import monoWaves from '../assets/demo/mono-waves.svg';
import neonWeather from '../assets/demo/neon-weather.svg';
import orangeDots from '../assets/demo/orange-dots.svg';
import redDusk from '../assets/demo/red-dusk.svg';
import roseStatic from '../assets/demo/rose-static.svg';
import violetNight from '../assets/demo/violet-night.svg';
import type { Project, Slide, SlideType, Top5Item } from '../types/project';
import {
  createCoverSlide,
  createEditorialSlide,
  createFeaturedSlide,
  createShowcaseSlide,
  createTop5Item,
  createTop5Slide,
} from '../lib/factories';

/** Bundled demo artwork. Vite inlines these imports as data URLs for offline export. */
export const DEMO_IMAGES = {
  redDusk,
  orangeDots,
  neonWeather,
  blueHours,
  amberDunes,
  violetNight,
  monoWaves,
  roseStatic,
  greenRoom,
  editorialStage,
  heroCrowd,
} as const;

function demoTop5Items(): Top5Item[] {
  return [
    createTop5Item({
      id: 'album-amber-dunes',
      artist: 'Nora Vale',
      title: 'Amber Dunes',
      coverImage: amberDunes,
      genre: 'DREAM POP',
      country: 'USA',
      hype: 'HIGH',
      projection: 93,
    }),
    createTop5Item({
      id: 'album-blue-hours',
      artist: 'The Paper Tides',
      title: 'Blue Hours',
      coverImage: blueHours,
      genre: 'ART ROCK',
      country: 'UK',
      hype: 'MODERATE',
      projection: 84,
    }),
    createTop5Item({
      id: 'album-violet-night',
      artist: 'Solar Youth',
      title: 'Violet Night',
      coverImage: violetNight,
      genre: 'SYNTH POP',
      country: 'SWEDEN',
      hype: 'HIGH',
      projection: 78,
    }),
    createTop5Item({
      id: 'album-mono-waves',
      artist: 'Static Bloom',
      title: 'Mono Waves',
      coverImage: monoWaves,
      genre: 'POST-PUNK',
      country: 'USA',
      hype: 'LOW',
      projection: 61,
    }),
    createTop5Item({
      id: 'album-green-room',
      artist: 'Juniper Coast',
      title: 'Green Room',
      coverImage: greenRoom,
      genre: 'FOLK ROCK',
      country: 'CANADA',
      hype: 'VERY LOW',
      projection: 34,
    }),
  ];
}

/** Complete, photo-rich sample slides used by the template picker. */
export function createTemplateSamples(): Record<SlideType, Slide> {
  return {
    cover: createCoverSlide({
      id: 'sample-cover',
      headline: 'THE BEST\nROCK\nALBUMS\nOF THE YEAR',
    }),
    showcase: createShowcaseSlide({
      id: 'sample-showcase',
      title: 'American Football',
      artist: 'AMERICAN FOOTBALL',
      coverImage: redDusk,
      watermarkOpacity: 0.16,
    }),
    editorial: createEditorialSlide({
      id: 'sample-editorial',
      dateLabel: 'WEEK 49 · FRIDAY, DECEMBER 4',
      headline: 'NEW ALBUMS\nOUT TODAY',
      backgroundImage: editorialStage,
    }),
    featured: createFeaturedSlide({
      id: 'sample-featured',
      artist: 'LUMEN PARK',
      title: 'Neon Weather',
      coverImage: neonWeather,
      backgroundImage: heroCrowd,
      genre: 'SYNTH ROCK',
      country: 'AUSTRALIA',
      hype: 'HIGH',
      projection: 88,
    }),
    top5: createTop5Slide({
      id: 'sample-top5',
      heading: 'TOP 5 ALBUMS',
      items: demoTop5Items(),
    }),
  };
}

/** The project the studio opens with. It exercises every template and both badge palettes. */
export function createDemoProject(): Project {
  const slides: Slide[] = [
    createCoverSlide({
      id: 'cover-best-rock',
      headline: 'THE BEST\nROCK\nALBUMS\nOF THE YEAR',
    }),
    createShowcaseSlide({
      id: 'showcase-american-football',
      title: 'American Football',
      artist: 'AMERICAN FOOTBALL',
      coverImage: redDusk,
      watermarkOpacity: 0.16,
    }),
    createShowcaseSlide({
      id: 'showcase-vol-ii',
      title: 'Vol. II',
      artist: 'ANGINE DE POITRINE',
      coverImage: orangeDots,
      watermarkOpacity: 0.16,
    }),
    createEditorialSlide({
      id: 'editorial-out-today',
      dateLabel: 'WEEK 49 · FRIDAY, DECEMBER 4',
      headline: 'NEW ALBUMS\nOUT TODAY',
      backgroundImage: editorialStage,
    }),
    createFeaturedSlide({
      id: 'featured-lumen-park',
      artist: 'LUMEN PARK',
      title: 'Neon Weather',
      coverImage: neonWeather,
      backgroundImage: heroCrowd,
      genre: 'SYNTH ROCK',
      country: 'AUSTRALIA',
      hype: 'HIGH',
      projection: 88,
    }),
    createTop5Slide({
      id: 'top5-year-end',
      heading: 'TOP 5 ALBUMS',
      items: demoTop5Items(),
    }),
  ];

  return {
    version: 1,
    name: 'Year in Review 2026',
    settings: {
      year: '2026',
      brandName: 'THE ALBUMS COLLECTOR',
      accentColor: '#6C5CE7',
      headlineFont: 'Anton',
      bodyFont: 'Inter',
    },
    slides,
  };
}

/** Sample album covers for quick-pick in image-heavy generators or tests. */
export const DEMO_ALBUM_COVERS = [
  amberDunes,
  blueHours,
  violetNight,
  monoWaves,
  greenRoom,
  roseStatic,
  neonWeather,
  orangeDots,
  redDusk,
] as const;
