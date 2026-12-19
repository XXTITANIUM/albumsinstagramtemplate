import type { BodyFont, HeadlineFont } from '../lib/typography';

export const HYPE_LEVELS = ['VERY LOW', 'LOW', 'MODERATE', 'HIGH'] as const;
export type HypeLevel = (typeof HYPE_LEVELS)[number];

export const SLIDE_TYPES = ['cover', 'showcase', 'editorial', 'featured', 'top5'] as const;
export type SlideType = (typeof SLIDE_TYPES)[number];

export const CANVAS_WIDTH = 1080;
export const CANVAS_HEIGHT = 1080;

export interface ProjectSettings {
  /** Optional — leave blank to hide the year line in slide chrome. */
  year: string;
  brandName: string;
  accentColor: string;
  /** Bundled display font for headlines, kickers, titles and rank numbers. */
  headlineFont: HeadlineFont;
  /** Bundled text font for body copy, metadata, labels and brand chrome. */
  bodyFont: BodyFont;
}

export interface SlideBase {
  id: string;
  /** Optional photo or video (image/video data URL) used by photo-led templates or as a backdrop. */
  backgroundImage?: string;
  /** 0 disables the blurred backdrop watermark. */
  watermarkOpacity?: number;
  /** Play this slide's background video with its audio track in the live workspace preview. */
  videoSound?: boolean;
  /** Video playback volume from 0 to 1 (only audible when videoSound is enabled). */
  videoVolume?: number;
}

/** 1. Cover / title slide with an oversized stacked headline. */
export interface CoverSlide extends SlideBase {
  type: 'cover';
  headline: string;
}

/** 2. Single album showcase with a centred cover and blurred backdrop. */
export interface ShowcaseSlide extends SlideBase {
  type: 'showcase';
  title: string;
  artist: string;
  coverImage?: string;
}

/** 3. Full-bleed editorial portrait / new release announcement. */
export interface EditorialSlide extends SlideBase {
  type: 'editorial';
  dateLabel: string;
  headline: string;
}

/** 4. Full-bleed featured hero with bottom info bar. */
export interface FeaturedSlide extends SlideBase {
  type: 'featured';
  artist: string;
  title: string;
  coverImage?: string;
  genre: string;
  country: string;
  hype: HypeLevel;
  projection: number;
}

export interface Top5Item {
  id: string;
  title: string;
  artist: string;
  coverImage?: string;
  genre: string;
  country: string;
  hype: HypeLevel;
  projection: number;
}

/** 5. Compact ranked list of five albums. */
export interface Top5Slide extends SlideBase {
  type: 'top5';
  heading?: string;
  items: Top5Item[];
}

export type Slide = CoverSlide | ShowcaseSlide | EditorialSlide | FeaturedSlide | Top5Slide;

export interface Project {
  version: 1;
  name: string;
  settings: ProjectSettings;
  slides: Slide[];
}

export interface BatchImportAlbum {
  artist: string;
  title: string;
  coverImage?: string;
  backgroundImage?: string;
  genre?: string;
  country?: string;
  hype?: HypeLevel;
  projection?: number;
}

export type BatchImportMode = 'showcases' | 'top5' | 'replace-top5';
