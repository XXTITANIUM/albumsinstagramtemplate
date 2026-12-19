import type { BodyFont, HeadlineFont } from '../lib/typography';

export const HYPE_LEVELS = ['VERY LOW', 'LOW', 'MODERATE', 'HIGH'] as const;
export type HypeLevel = (typeof HYPE_LEVELS)[number];

export const SLIDE_TYPES = ['cover', 'showcase', 'editorial', 'featured', 'top5'] as const;
export type SlideType = (typeof SLIDE_TYPES)[number];

export const CANVAS_WIDTH = 1080;
/** Vertical 4:5 editorial format for Instagram carousels. */
export const CANVAS_HEIGHT = 1350;

/** Selectable output canvas presets. Width stays 1080; height switches 1080 ↔ 1350. */
export type CanvasFormat = 'square' | 'vertical';

export const VIDEO_SPEEDS = [0.5, 1, 1.5, 2] as const;
export type VideoSpeed = (typeof VIDEO_SPEEDS)[number];

export const VIDEO_FPS_OPTIONS = [24, 30, 60] as const;
export type VideoFps = (typeof VIDEO_FPS_OPTIONS)[number];

export const VIDEO_FIT_MODES = ['fill', 'fit'] as const;
/** `fill` crops to cover the frame (CSS cover); `fit` letterboxes (CSS contain). */
export type VideoFitMode = (typeof VIDEO_FIT_MODES)[number];

export const VIDEO_LOOP_MODES = ['loop', 'boomerang', 'freeze'] as const;
/** loop = restart, boomerang = ping-pong, freeze = play once and hold the last frame. */
export type VideoLoopMode = (typeof VIDEO_LOOP_MODES)[number];

export type VideoFormat = 'mp4' | 'webm';

/**
 * Per-slide video edit state stored under `slide.videoEdit`. Every field is
 * optional so untouched slides (and older project files) keep their compact
 * shape and default playback behaviour.
 */
export interface SlideVideoEdit {
  /** Trim in-point in seconds (default 0). */
  trimStart?: number;
  /** Trim out-point in seconds (default: the full clip duration). */
  trimEnd?: number;
  speed?: VideoSpeed;
  fit?: VideoFitMode;
  /** Crop zoom factor from 1 to 3. */
  zoom?: number;
  /** Pan offset in percent of the flipped axis (-50 to 50). */
  panX?: number;
  panY?: number;
  /** Fade duration in seconds at the start / end of the selected clip. */
  fadeIn?: number;
  fadeOut?: number;
  loopMode?: VideoLoopMode;
  /** Output frame rate used when recording this slide. */
  fps?: VideoFps;
  /** Optional custom audio track (data URL) that replaces the original video sound. */
  audioDataUrl?: string;
  audioName?: string;
}

/** Horizontal alignment of a text layer inside its box. */
export type TextLayerAlign = 'left' | 'center' | 'right';

/**
 * Per-element override stored in slide JSON under `textOverrides[layerId]`.
 * Missing fields fall back to the template's default geometry/text.
 */
export interface TextLayerOverride {
  /** Replacement copy for text layers (omit to keep the template text). */
  text?: string;
  /** Left edge of the layer box in 1080x1350 canvas pixels. */
  x?: number;
  /** Top edge of the layer box in 1080x1350 canvas pixels. */
  y?: number;
  /** Font size in canvas pixels. */
  fontSize?: number;
  /** Text alignment inside the layer box. */
  align?: TextLayerAlign;
  /** Line height multiplier. */
  lineHeight?: number;
}

export interface ProjectSettings {
  /** Optional — leave blank to hide the year line in slide chrome. */
  year: string;
  brandName: string;
  accentColor: string;
  /** Bundled display font for headlines, kickers, titles and rank numbers. */
  headlineFont: HeadlineFont;
  /** Bundled text font for body copy, metadata, labels and brand chrome. */
  bodyFont: BodyFont;
  /** Canvas preset. Missing means `vertical` (1080×1350) for older projects. */
  canvasFormat?: CanvasFormat;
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
  /** Optional trim, speed, framing, fade, loop, FPS and custom-audio edits for the video. */
  videoEdit?: SlideVideoEdit;
  /**
   * Editable text layer overrides keyed by stable layer id (e.g. `headline`,
   * `title`, `row.0.artist`, `chrome.kicker`). Stored per slide so previews,
   * PNG exports and MP4 exports all render identical text placement.
   */
  textOverrides?: Record<string, TextLayerOverride>;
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
