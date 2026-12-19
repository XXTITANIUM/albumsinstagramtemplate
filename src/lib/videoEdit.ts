import {
  VIDEO_FPS_OPTIONS,
  VIDEO_SPEEDS,
  type Slide,
  type SlideVideoEdit,
  type VideoFitMode,
  type VideoFormat,
  type VideoFps,
  type VideoLoopMode,
  type VideoSpeed,
} from '../types/project';
import { padIndex } from './utils';

export const DEFAULT_VIDEO_SPEED: VideoSpeed = 1;
export const DEFAULT_VIDEO_FPS: VideoFps = 30;
export const DEFAULT_VIDEO_FIT: VideoFitMode = 'fill';
export const DEFAULT_VIDEO_LOOP: VideoLoopMode = 'loop';
export const DEFAULT_VIDEO_DURATION_MS = 5000;
/** Legacy default export length in seconds (untrimmed / static slides). */
export const DEFAULT_VIDEO_DURATION_SECONDS = DEFAULT_VIDEO_DURATION_MS / 1000;
export const MIN_TRIM_GAP = 0.1;

export const VIDEO_LIMITS = {
  minTrim: 0,
  maxTrim: 60 * 60,
  minSpeed: 0.5,
  maxSpeed: 2,
  minZoom: 1,
  maxZoom: 3,
  minPan: -50,
  maxPan: 50,
  minFade: 0,
  maxFade: 30,
} as const;

export interface ResolvedVideoEdit {
  trimStart: number;
  trimEnd: number | null;
  speed: VideoSpeed;
  fit: VideoFitMode;
  zoom: number;
  panX: number;
  panY: number;
  fadeIn: number;
  fadeOut: number;
  loopMode: VideoLoopMode;
  fps: VideoFps;
  audioDataUrl?: string;
  audioName?: string;
}

export interface TrimRange {
  /** Trim in-point in source-media seconds. */
  start: number;
  /** Trim out-point in source-media seconds. */
  end: number;
  /** Selected source duration (end - start) in media seconds. */
  duration: number;
  /** Known media duration (0 when metadata is unavailable). */
  mediaDuration: number;
}

export interface VideoEditPatch {
  trimStart?: number;
  trimEnd?: number | null;
  speed?: VideoSpeed;
  fit?: VideoFitMode;
  zoom?: number;
  panX?: number;
  panY?: number;
  fadeIn?: number;
  fadeOut?: number;
  loopMode?: VideoLoopMode;
  fps?: VideoFps;
  audioDataUrl?: string | null;
  audioName?: string | null;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function round(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function clampNumber(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function coerceNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

function coerceVideoSpeed(value: unknown): VideoSpeed | undefined {
  const number = coerceNumber(value);
  if (number === undefined) return undefined;
  return (VIDEO_SPEEDS as readonly number[]).includes(number) ? (number as VideoSpeed) : undefined;
}

function coerceVideoFps(value: unknown): VideoFps | undefined {
  const number = typeof value === 'number' ? value : coerceNumber(value);
  if (number === undefined) return undefined;
  return (VIDEO_FPS_OPTIONS as readonly number[]).includes(number) ? (number as VideoFps) : undefined;
}

function coerceFitMode(value: unknown): VideoFitMode | undefined {
  if (typeof value !== 'string') return undefined;
  const normalized = value.trim().toLowerCase();
  if (normalized === 'fill' || normalized === 'cover' || normalized === 'crop') return 'fill';
  if (normalized === 'fit' || normalized === 'contain' || normalized === 'letterbox') return 'fit';
  return undefined;
}

function coerceLoopMode(value: unknown): VideoLoopMode | undefined {
  if (typeof value !== 'string') return undefined;
  const normalized = value.trim().toLowerCase().replace(/[_\s-]+/g, '');
  if (normalized === 'loop' || normalized === 'repeat') return 'loop';
  if (normalized === 'boomerang' || normalized === 'pingpong' || normalized === 'reverse')
    return 'boomerang';
  if (normalized === 'freeze' || normalized === 'freezeframe' || normalized === 'hold') return 'freeze';
  return undefined;
}

/**
 * Validate and normalise raw video edit JSON. Returns `undefined` when nothing
 * valid remains so untouched slides never gain an empty `videoEdit` object.
 */
export function normalizeVideoEdit(raw: unknown): SlideVideoEdit | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const record = raw as Record<string, unknown>;
  const edit: SlideVideoEdit = {};

  const trimStart = coerceNumber(record.trimStart ?? record.trim_start ?? record.start);
  if (trimStart !== undefined) {
    edit.trimStart = round(clampNumber(trimStart, VIDEO_LIMITS.minTrim, VIDEO_LIMITS.maxTrim), 2);
  }
  const trimEnd = coerceNumber(record.trimEnd ?? record.trim_end ?? record.end);
  if (trimEnd !== undefined) {
    edit.trimEnd = round(clampNumber(trimEnd, VIDEO_LIMITS.minTrim, VIDEO_LIMITS.maxTrim), 2);
  }
  if (edit.trimStart !== undefined && edit.trimEnd !== undefined && edit.trimEnd <= edit.trimStart) {
    edit.trimEnd = round(
      Math.min(VIDEO_LIMITS.maxTrim, edit.trimStart + Math.max(MIN_TRIM_GAP, 0.1)),
      2,
    );
    if (edit.trimEnd <= edit.trimStart) edit.trimStart = Math.max(0, round(edit.trimEnd - MIN_TRIM_GAP, 2));
  }

  const speed = coerceVideoSpeed(record.speed ?? record.playbackSpeed);
  if (speed !== undefined) edit.speed = speed;

  const fit = coerceFitMode(record.fit ?? record.fitMode ?? record.framing);
  if (fit !== undefined) edit.fit = fit;

  const zoom = coerceNumber(record.zoom);
  if (zoom !== undefined) {
    edit.zoom = round(clampNumber(zoom, VIDEO_LIMITS.minZoom, VIDEO_LIMITS.maxZoom), 2);
  }

  const panX = coerceNumber(record.panX ?? record.pan_x ?? record.offsetX);
  if (panX !== undefined) {
    edit.panX = round(clampNumber(panX, VIDEO_LIMITS.minPan, VIDEO_LIMITS.maxPan), 1);
  }
  const panY = coerceNumber(record.panY ?? record.pan_y ?? record.offsetY);
  if (panY !== undefined) {
    edit.panY = round(clampNumber(panY, VIDEO_LIMITS.minPan, VIDEO_LIMITS.maxPan), 1);
  }

  const fadeIn = coerceNumber(record.fadeIn ?? record.fade_in);
  if (fadeIn !== undefined) {
    edit.fadeIn = round(clampNumber(fadeIn, VIDEO_LIMITS.minFade, VIDEO_LIMITS.maxFade), 2);
  }
  const fadeOut = coerceNumber(record.fadeOut ?? record.fade_out);
  if (fadeOut !== undefined) {
    edit.fadeOut = round(clampNumber(fadeOut, VIDEO_LIMITS.minFade, VIDEO_LIMITS.maxFade), 2);
  }

  const loopMode = coerceLoopMode(record.loopMode ?? record.loop_mode ?? record.playbackMode);
  if (loopMode !== undefined) edit.loopMode = loopMode;

  const fps = coerceVideoFps(record.fps ?? record.outputFps ?? record.frameRate);
  if (fps !== undefined) edit.fps = fps;

  const audioDataUrl = record.audioDataUrl ?? record.audio_data_url ?? record.customAudio;
  if (
    typeof audioDataUrl === 'string' &&
    audioDataUrl.trim().length > 0 &&
    (audioDataUrl.startsWith('data:audio/') || /\.(mp3|wav|m4a|aac|ogg|oga|flac)(?:[?#].*)?$/i.test(audioDataUrl))
  ) {
    // Cap the embedded audio payload so a corrupt file cannot balloon storage.
    if (audioDataUrl.length <= 45_000_000) edit.audioDataUrl = audioDataUrl;
  }
  if (edit.audioDataUrl) {
    const audioName = record.audioName ?? record.audio_name ?? record.audioFileName;
    if (typeof audioName === 'string' && audioName.trim()) {
      edit.audioName = audioName.trim().slice(0, 140);
    }
  }

  return Object.keys(edit).length > 0 ? edit : undefined;
}

/** Fill in playback defaults for live preview and export. */
export function resolveVideoEdit(raw: SlideVideoEdit | undefined | null): ResolvedVideoEdit {
  const edit = normalizeVideoEdit(raw);
  return {
    trimStart: edit?.trimStart ?? 0,
    trimEnd: edit?.trimEnd ?? null,
    speed: edit?.speed ?? DEFAULT_VIDEO_SPEED,
    fit: edit?.fit ?? DEFAULT_VIDEO_FIT,
    zoom: edit?.zoom ?? 1,
    panX: edit?.panX ?? 0,
    panY: edit?.panY ?? 0,
    fadeIn: edit?.fadeIn ?? 0,
    fadeOut: edit?.fadeOut ?? 0,
    loopMode: edit?.loopMode ?? DEFAULT_VIDEO_LOOP,
    fps: edit?.fps ?? DEFAULT_VIDEO_FPS,
    audioDataUrl: edit?.audioDataUrl,
    audioName: edit?.audioName,
  };
}

export function resolveVideoEditFromSlide(
  slide: Pick<Slide, 'videoEdit'> | null | undefined,
): ResolvedVideoEdit {
  return resolveVideoEdit(slide?.videoEdit);
}

/**
 * Resolve the effective [start, end] trim range against a clip's duration.
 * Missing trim points default to 0 and the full media duration.
 */
export function resolveTrimRange(
  edit: SlideVideoEdit | ResolvedVideoEdit | undefined | null,
  mediaDuration: number,
): TrimRange {
  const resolved = isResolvedEdit(edit) ? edit : resolveVideoEdit(edit);
  const duration = isFiniteNumber(mediaDuration) && mediaDuration > 0 ? mediaDuration : 0;

  if (duration <= 0) {
    const start = Math.max(0, resolved.trimStart);
    const end = Math.max(start + MIN_TRIM_GAP, resolved.trimEnd ?? start + 5);
    return { start, end, duration: end - start, mediaDuration: 0 };
  }

  const minGap = Math.min(MIN_TRIM_GAP, duration);
  let start = clampNumber(resolved.trimStart, 0, Math.max(0, duration - minGap));
  let end = resolved.trimEnd === null ? duration : clampNumber(resolved.trimEnd, 0, duration);
  if (end <= start + 0.001) {
    // Out-point at/before in-point: extend to the end, or nudge start back.
    end = Math.min(duration, start + minGap);
    if (end <= start + 0.001) {
      start = Math.max(0, duration - minGap);
      end = duration;
    }
  }
  return { start, end, duration: Math.max(0, end - start), mediaDuration: duration };
}

function isResolvedEdit(
  value: SlideVideoEdit | ResolvedVideoEdit | undefined | null,
): value is ResolvedVideoEdit {
  return Boolean(value && 'loopMode' in value && typeof value.zoom === 'number' && 'fit' in value);
}

/** Output length of the selected trim at the chosen speed (seconds). */
export function clipOutputDuration(
  edit: SlideVideoEdit | ResolvedVideoEdit | undefined | null,
  mediaDuration: number,
): number {
  const resolved = isResolvedEdit(edit) ? edit : resolveVideoEdit(edit);
  const range = resolveTrimRange(resolved, mediaDuration);
  return range.duration / resolved.speed;
}

/** True when the user selected an explicit trim range (in-point or out-point). */
export function hasExplicitVideoTrim(
  edit: SlideVideoEdit | ResolvedVideoEdit | undefined | null,
): boolean {
  const resolved = isResolvedEdit(edit) ? edit : resolveVideoEdit(edit);
  return resolved.trimStart > 0 || resolved.trimEnd !== null;
}

/**
 * Output length in seconds of an individual slide video export when no
 * explicit duration is requested. Static slides and untrimmed video slides
 * keep the legacy 5-second export; an explicit trim exports exactly the
 * selected range divided by the playback speed.
 */
export function slideExportDurationSeconds(
  edit: SlideVideoEdit | ResolvedVideoEdit | undefined | null,
  mediaDuration: number,
): number {
  const resolved = isResolvedEdit(edit) ? edit : resolveVideoEdit(edit);
  if (!hasExplicitVideoTrim(resolved)) return DEFAULT_VIDEO_DURATION_SECONDS;
  return Math.max(MIN_TRIM_GAP, clipOutputDuration(resolved, mediaDuration));
}

/** Fade multiplier for a point in playback time (seconds) of the output clip. */
export function fadeOpacityAt(
  edit: Pick<SlideVideoEdit, 'fadeIn' | 'fadeOut'> | ResolvedVideoEdit,
  localPlaybackSeconds: number,
  outputDurationSeconds: number,
): number {
  const fadeIn = Math.max(0, edit.fadeIn ?? 0);
  const fadeOut = Math.max(0, edit.fadeOut ?? 0);
  let opacity = 1;
  if (fadeIn > 0) opacity = Math.min(opacity, clampNumber(localPlaybackSeconds / fadeIn, 0, 1));
  if (fadeOut > 0 && outputDurationSeconds > 0) {
    const remaining = outputDurationSeconds - localPlaybackSeconds;
    opacity = Math.min(opacity, clampNumber(remaining / fadeOut, 0, 1));
  }
  return clampNumber(opacity, 0, 1);
}

/**
 * Deterministic playback mapping for a looping / boomerang / freeze-frame
 * preview at `elapsedOutputSeconds` after playback starts.
 */
export interface PlaybackSample {
  /** Media time in source seconds. */
  mediaTime: number;
  /** Playback position in output seconds (one-way, 0..outputDuration). */
  localPlaybackSeconds: number;
  /** 1 = forward, -1 = boomerang reverse, 0 = frozen. */
  direction: 1 | -1 | 0;
  /** Fade opacity multiplier. */
  opacity: number;
  /** True once a freeze-frame or single pass has reached the end. */
  finished: boolean;
}

export function sampleVideoPlayback(
  edit: SlideVideoEdit | ResolvedVideoEdit | undefined | null,
  mediaDuration: number,
  elapsedOutputSeconds: number,
): PlaybackSample {
  const resolved = isResolvedEdit(edit) ? edit : resolveVideoEdit(edit);
  const range = resolveTrimRange(resolved, mediaDuration);
  const outputDuration = Math.max(0.001, range.duration / resolved.speed);
  const elapsed = Math.max(0, elapsedOutputSeconds);

  if (resolved.loopMode === 'freeze') {
    const local = Math.min(elapsed, outputDuration);
    return {
      mediaTime: range.start + local * resolved.speed,
      localPlaybackSeconds: local,
      direction: local >= outputDuration ? 0 : 1,
      opacity: fadeOpacityAt(resolved, local, outputDuration),
      finished: elapsed >= outputDuration,
    };
  }

  if (resolved.loopMode === 'boomerang') {
    const cycle = outputDuration * 2;
    const phase = elapsed % cycle;
    const reverse = phase > outputDuration;
    const local = reverse ? cycle - phase : phase;
    return {
      mediaTime: range.start + local * resolved.speed,
      localPlaybackSeconds: local,
      direction: reverse ? -1 : 1,
      opacity: fadeOpacityAt(resolved, local, outputDuration),
      finished: false,
    };
  }

  const local = elapsed % outputDuration;
  return {
    mediaTime: range.start + local * resolved.speed,
    localPlaybackSeconds: local,
    direction: 1,
    opacity: fadeOpacityAt(resolved, local, outputDuration),
    finished: false,
  };
}

/** Compose the template's static transform with the user's pan + zoom framing. */
export function videoEditTransform(
  edit: SlideVideoEdit | ResolvedVideoEdit | undefined | null,
  baseTransform?: string,
): string | undefined {
  const resolved = isResolvedEdit(edit) ? edit : resolveVideoEdit(edit);
  const parts: string[] = [];
  if (baseTransform && baseTransform !== 'none') parts.push(baseTransform);
  if (resolved.panX !== 0 || resolved.panY !== 0) {
    parts.push(`translate(${resolved.panX}%, ${resolved.panY}%)`);
  }
  if (resolved.zoom !== 1) parts.push(`scale(${resolved.zoom})`);
  return parts.length > 0 ? parts.join(' ') : undefined;
}

/** `mm:ss` timecode, adding tenths only for fractional values. */
export function formatTimecode(seconds: number): string {
  if (!isFiniteNumber(seconds) || seconds < 0) return '00:00';
  const totalTenths = Math.round(seconds * 10);
  const wholeSeconds = Math.floor(totalTenths / 10);
  const minutes = Math.floor(wholeSeconds / 60);
  const secs = wholeSeconds % 60;
  const tenths = totalTenths % 10;
  const base = `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  return tenths === 0 ? base : `${base}.${tenths}`;
}

/** Sequential per-slide video names: slide-01.mp4 / slide-01.webm. */
export function slideVideoFileName(index: number, format: VideoFormat = 'mp4'): string {
  return `slide-${padIndex(index + 1)}.${format}`;
}

/** Backwards-compatible MP4 file naming helper. */
export function slideMp4FileName(index: number): string {
  return slideVideoFileName(index, 'mp4');
}

export function slideWebmFileName(index: number): string {
  return slideVideoFileName(index, 'webm');
}

export function carouselVideoFileName(format: VideoFormat = 'mp4'): string {
  return `carousel.${format}`;
}

export function videoMimeLabel(format: VideoFormat): string {
  return format === 'webm' ? 'WebM' : 'MP4';
}

/** Merge a patch into a slide's sparse `videoEdit`, dropping cleared keys. */
export function patchSlideVideoEdit(slide: Slide, patch: VideoEditPatch): Slide {
  const next: Record<string, unknown> = { ...(slide.videoEdit ?? {}) };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) continue;
    if (value === null) {
      delete next[key];
      continue;
    }
    next[key] = value;
  }
  const normalized = normalizeVideoEdit(next);
  if (!normalized) {
    const { videoEdit: _discard, ...rest } = slide;
    return rest as Slide;
  }
  return { ...slide, videoEdit: normalized };
}

export function isSlideMuted(slide: Pick<Slide, 'videoSound'>): boolean {
  return !slide.videoSound;
}

/**
 * Resolve a usable finite duration from a video element. MediaRecorder WebM
 * files often report `Infinity` until Chromium is forced to scan for cues.
 */
export function ensureFiniteVideoDuration(
  video: HTMLVideoElement,
  timeoutMs = 4000,
): Promise<number> {
  const current = video.duration;
  if (Number.isFinite(current) && current > 0) return Promise.resolve(current);

  return new Promise((resolve) => {
    let settled = false;
    let timer = 0;
    const cleanup = () => {
      window.clearTimeout(timer);
      video.removeEventListener('durationchange', onDuration);
      video.removeEventListener('loadedmetadata', onDuration);
      video.removeEventListener('error', onError);
    };
    const finish = (value: number) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(Number.isFinite(value) && value > 0 ? value : 0);
    };
    const onDuration = () => {
      const duration = video.duration;
      if (Number.isFinite(duration) && duration > 0) finish(duration);
    };
    const onError = () => finish(0);
    video.addEventListener('durationchange', onDuration);
    video.addEventListener('loadedmetadata', onDuration);
    video.addEventListener('error', onError);
    timer = window.setTimeout(() => finish(video.duration), timeoutMs);
    try {
      // Seeking far past the end makes Chromium resolve the real duration.
      if (video.readyState >= 1) video.currentTime = 1e101;
    } catch {
      // The caller falls back to its timeout when seeking is unsupported.
    }
  });
}

/** Probe a video data/object URL for its duration (used by the trimmer UI). */
export function probeVideoDuration(src: string, timeoutMs = 8000): Promise<number> {
  if (typeof document === 'undefined' || !src) return Promise.resolve(0);
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    let settled = false;
    let timer = 0;
    const cleanup = () => {
      window.clearTimeout(timer);
      video.removeEventListener('loadedmetadata', onMeta);
      video.removeEventListener('durationchange', onDuration);
      video.removeEventListener('error', onError);
      video.removeAttribute('src');
      try {
        video.load();
      } catch {
        // Ignore teardown errors on detached elements.
      }
    };
    const finish = (value: number) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(Number.isFinite(value) && value > 0 ? value : 0);
    };
    const onMeta = () => {
      const duration = video.duration;
      if (Number.isFinite(duration) && duration > 0) {
        finish(duration);
        return;
      }
      try {
        video.currentTime = 1e101;
      } catch {
        // Wait for the timeout fallback.
      }
    };
    const onDuration = () => {
      const duration = video.duration;
      if (Number.isFinite(duration) && duration > 0) finish(duration);
    };
    const onError = () => finish(0);
    video.addEventListener('loadedmetadata', onMeta);
    video.addEventListener('durationchange', onDuration);
    video.addEventListener('error', onError);
    timer = window.setTimeout(() => finish(video.duration), timeoutMs);
    video.src = src;
    try {
      video.load();
    } catch {
      finish(0);
    }
  });
}
