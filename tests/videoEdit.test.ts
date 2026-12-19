import { describe, expect, it } from 'vitest';
import {
  DEFAULT_VIDEO_DURATION_MS,
  DEFAULT_VIDEO_DURATION_SECONDS,
  MIN_TRIM_GAP,
  VIDEO_LIMITS,
  carouselVideoFileName,
  clipOutputDuration,
  fadeOpacityAt,
  formatTimecode,
  hasExplicitVideoTrim,
  normalizeVideoEdit,
  patchSlideVideoEdit,
  resolveTrimRange,
  resolveVideoEdit,
  sampleVideoPlayback,
  slideExportDurationSeconds,
  slideMp4FileName,
  slideVideoFileName,
  slideWebmFileName,
  videoEditTransform,
  videoMimeLabel,
} from '../src/lib/videoEdit';
import type { Slide } from '../src/types/project';

const AUDIO_URL = 'data:audio/mpeg;base64,SUQzBAAAAAAA';

function coverSlide(patch: Partial<Slide> = {}): Slide {
  return { id: 'slide-1', type: 'cover', headline: 'TEST', ...patch } as Slide;
}

describe('normalizeVideoEdit', () => {
  it('returns undefined for missing, empty or non-object raw values', () => {
    expect(normalizeVideoEdit(undefined)).toBeUndefined();
    expect(normalizeVideoEdit(null)).toBeUndefined();
    expect(normalizeVideoEdit([])).toBeUndefined();
    expect(normalizeVideoEdit('speed')).toBeUndefined();
    expect(normalizeVideoEdit({})).toBeUndefined();
    expect(normalizeVideoEdit({ speed: 3, fps: 25, fit: 'stretch', loopMode: 'once' })).toBeUndefined();
  });

  it('keeps valid edits and clamps them to their limits', () => {
    expect(
      normalizeVideoEdit({
        trimStart: 20.004,
        trimEnd: 15,
        speed: 1.5,
        fit: 'cover',
        zoom: 9,
        panX: -500,
        panY: 500,
        fadeIn: -4,
        fadeOut: 99,
        loopMode: 'ping-pong',
        fps: 60,
      }),
    ).toEqual({
      trimStart: 20,
      trimEnd: 20.1,
      speed: 1.5,
      fit: 'fill',
      zoom: VIDEO_LIMITS.maxZoom,
      panX: VIDEO_LIMITS.minPan,
      panY: VIDEO_LIMITS.maxPan,
      fadeIn: 0,
      fadeOut: VIDEO_LIMITS.maxFade,
      loopMode: 'boomerang',
      fps: 60,
    });
  });

  it('normalises snake_case and alias fields', () => {
    expect(
      normalizeVideoEdit({
        trim_start: '2.5',
        trimEnd: '12',
        playbackSpeed: '2',
        framing: 'letterbox',
        offsetX: 12.34,
        offsetY: -8.76,
        fade_in: 0.5,
        fadeOut: '1.25',
        playbackMode: 'freeze-frame',
        outputFps: 24,
      }),
    ).toEqual({
      trimStart: 2.5,
      trimEnd: 12,
      speed: 2,
      fit: 'fit',
      panX: 12.3,
      panY: -8.8,
      fadeIn: 0.5,
      fadeOut: 1.25,
      loopMode: 'freeze',
      fps: 24,
    });
  });

  it('repairs inverted or collapsed trim ranges with a minimum gap', () => {
    const range = normalizeVideoEdit({ trimStart: 10, trimEnd: 4 })!;
    expect(range.trimStart).toBe(10);
    expect(range.trimEnd).toBe(10.1);
    expect(range.trimEnd! - range.trimStart!).toBeGreaterThanOrEqual(MIN_TRIM_GAP - 0.001);

    const edge = normalizeVideoEdit({ trimStart: VIDEO_LIMITS.maxTrim, trimEnd: VIDEO_LIMITS.maxTrim })!;
    expect(edge.trimStart).toBe(VIDEO_LIMITS.maxTrim - 0.1);
    expect(edge.trimEnd).toBe(VIDEO_LIMITS.maxTrim);
  });

  it('keeps custom audio data URLs and names only together and rejects non-audio', () => {
    expect(
      normalizeVideoEdit({
        audioDataUrl: AUDIO_URL,
        audioName: '  soundtrack.mp3  ',
        trimStart: 1,
      }),
    ).toEqual({
      trimStart: 1,
      audioDataUrl: AUDIO_URL,
      audioName: 'soundtrack.mp3',
    });

    expect(normalizeVideoEdit({ audioName: 'orphan.mp3' })).toBeUndefined();
    expect(normalizeVideoEdit({ audioDataUrl: 'data:image/png;base64,AAAA' })).toBeUndefined();
    expect(normalizeVideoEdit({ audioDataUrl: 'https://example.com/cover.png' })).toBeUndefined();
    expect(normalizeVideoEdit({ audioDataUrl: 'https://example.com/audio.png?v=2' })).toBeUndefined();
  });
});

describe('resolveVideoEdit', () => {
  it('supplies defaults for untouched slides', () => {
    expect(resolveVideoEdit(undefined)).toEqual({
      trimStart: 0,
      trimEnd: null,
      speed: 1,
      fit: 'fill',
      zoom: 1,
      panX: 0,
      panY: 0,
      fadeIn: 0,
      fadeOut: 0,
      loopMode: 'loop',
      fps: 30,
      audioDataUrl: undefined,
      audioName: undefined,
    });
  });
});

describe('resolveTrimRange', () => {
  it('defaults to the full clip and clamps explicit points', () => {
    expect(resolveTrimRange(undefined, 20)).toEqual({
      start: 0,
      end: 20,
      duration: 20,
      mediaDuration: 20,
    });
    expect(resolveTrimRange({ trimStart: 4, trimEnd: 12.5 }, 20)).toEqual({
      start: 4,
      end: 12.5,
      duration: 8.5,
      mediaDuration: 20,
    });
    expect(resolveTrimRange({ trimStart: 2, trimEnd: 99 }, 20)).toEqual({
      start: 2,
      end: 20,
      duration: 18,
      mediaDuration: 20,
    });
  });

  it('repairs a collapsed range against a known clip length', () => {
    const range = resolveTrimRange({ trimStart: 15, trimEnd: 10 }, 20);
    expect(range.end).toBeCloseTo(15.1, 3);
    expect(range.duration).toBeCloseTo(0.1, 3);

    const atEnd = resolveTrimRange({ trimStart: 25, trimEnd: 30 }, 20);
    expect(atEnd.start).toBeCloseTo(19.9, 3);
    expect(atEnd.end).toBe(20);
    expect(atEnd.duration).toBeCloseTo(0.1, 3);
  });

  it('falls back to a 5-second selection when duration is unknown', () => {
    const range = resolveTrimRange({}, 0);
    expect(range).toEqual({ start: 0, end: 5, duration: 5, mediaDuration: 0 });
    expect(resolveTrimRange({ trimStart: 2, trimEnd: 9 }, Number.NaN)).toEqual({
      start: 2,
      end: 9,
      duration: 7,
      mediaDuration: 0,
    });
  });

  it('computes output duration divided by playback speed', () => {
    expect(DEFAULT_VIDEO_DURATION_MS).toBe(5000);
    expect(DEFAULT_VIDEO_DURATION_SECONDS).toBe(5);
    expect(clipOutputDuration({}, 20)).toBe(20);
    expect(clipOutputDuration({ trimStart: 5, trimEnd: 15 }, 20)).toBe(10);
    expect(clipOutputDuration({ trimStart: 5, trimEnd: 15, speed: 2 }, 20)).toBe(5);
    expect(clipOutputDuration({ trimStart: 5, trimEnd: 15, speed: 0.5 }, 20)).toBe(20);
  });

  it('keeps the 5s default export for untrimmed clips and exports explicit trims', () => {
    expect(hasExplicitVideoTrim(undefined)).toBe(false);
    expect(hasExplicitVideoTrim({ speed: 2, trimEnd: null })).toBe(false);
    expect(hasExplicitVideoTrim({ trimStart: 0.1 })).toBe(true);
    expect(hasExplicitVideoTrim({ trimEnd: 5 })).toBe(true);

    // Untrimmed clips export the legacy 5s loop even when a speed is selected.
    expect(slideExportDurationSeconds(undefined, 20)).toBe(5);
    expect(slideExportDurationSeconds({ speed: 2 }, 20)).toBe(5);
    expect(slideExportDurationSeconds({ trimStart: 0, trimEnd: null }, 2)).toBe(5);

    // Explicit trims export (end - start) / speed.
    expect(slideExportDurationSeconds({ trimStart: 5, trimEnd: 15 }, 20)).toBe(10);
    expect(slideExportDurationSeconds({ trimStart: 5, trimEnd: 15, speed: 2 }, 20)).toBe(5);
    expect(slideExportDurationSeconds({ trimStart: 2 }, 20)).toBe(18);
    expect(slideExportDurationSeconds({ trimStart: 2 }, 20)).toBe(
      clipOutputDuration({ trimStart: 2 }, 20),
    );
    // Unknown media duration falls back to the trim points (or a 5s tail).
    expect(slideExportDurationSeconds({ trimEnd: 12 }, 0)).toBe(12);
    expect(slideExportDurationSeconds({ trimStart: 2 }, 0)).toBe(5);
    expect(slideExportDurationSeconds({ trimStart: 2, speed: 2 }, 0)).toBe(2.5);
  });
});

describe('fadeOpacityAt', () => {
  it('fades in and out and clamps to [0, 1]', () => {
    expect(fadeOpacityAt({}, 0, 10)).toBe(1);
    expect(fadeOpacityAt({ fadeIn: 2, fadeOut: 4 }, 0, 10)).toBe(0);
    expect(fadeOpacityAt({ fadeIn: 2, fadeOut: 4 }, 1, 10)).toBe(0.5);
    expect(fadeOpacityAt({ fadeIn: 2, fadeOut: 4 }, 5, 10)).toBe(1);
    expect(fadeOpacityAt({ fadeIn: 2, fadeOut: 4 }, 8, 10)).toBe(0.5);
    expect(fadeOpacityAt({ fadeIn: 2, fadeOut: 4 }, 10, 10)).toBe(0);
    expect(fadeOpacityAt({ fadeIn: 6, fadeOut: 6 }, 5, 10)).toBeCloseTo(5 / 6, 3);
  });
});

describe('sampleVideoPlayback', () => {
  const edit = { trimStart: 2, trimEnd: 6, speed: 2, fadeIn: 1, fadeOut: 1 };
  // Trimmed source length 4s at 2× = 2s output.

  it('samples looping clips and wraps at the output duration', () => {
    expect(sampleVideoPlayback(edit, 20, 0)).toMatchObject({
      mediaTime: 2,
      localPlaybackSeconds: 0,
      direction: 1,
      opacity: 0,
      finished: false,
    });
    expect(sampleVideoPlayback(edit, 20, 0.5)).toMatchObject({
      mediaTime: 3,
      localPlaybackSeconds: 0.5,
      direction: 1,
      opacity: 0.5,
      finished: false,
    });
    expect(sampleVideoPlayback(edit, 20, 2.5)).toMatchObject({
      mediaTime: 3,
      localPlaybackSeconds: 0.5,
      direction: 1,
      opacity: 0.5,
      finished: false,
    });
  });

  it('reverses direction on boomerang cycles', () => {
    expect(sampleVideoPlayback({ ...edit, loopMode: 'boomerang' }, 20, 1)).toMatchObject({
      mediaTime: 4,
      direction: 1,
    });
    expect(sampleVideoPlayback({ ...edit, loopMode: 'boomerang' }, 20, 2.5)).toMatchObject({
      mediaTime: 5,
      direction: -1,
    });
    expect(sampleVideoPlayback({ ...edit, loopMode: 'boomerang' }, 20, 4.25)).toMatchObject({
      mediaTime: 2.5,
      direction: 1,
    });
  });

  it('holds the last frame for freeze-frame mode', () => {
    expect(sampleVideoPlayback({ ...edit, loopMode: 'freeze' }, 20, 0.5)).toMatchObject({
      mediaTime: 3,
      direction: 1,
      finished: false,
    });
    const held = sampleVideoPlayback({ ...edit, loopMode: 'freeze' }, 20, 4);
    expect(held).toMatchObject({
      mediaTime: 6,
      localPlaybackSeconds: 2,
      direction: 0,
      finished: true,
    });
  });
});

describe('videoEditTransform and timing helpers', () => {
  it('composes base transform with pan and zoom', () => {
    expect(videoEditTransform({}, 'scale(1.32)')).toBe('scale(1.32)');
    expect(videoEditTransform({}, undefined)).toBeUndefined();
    expect(videoEditTransform({ zoom: 1.5 }, 'scale(1.32)')).toBe('scale(1.32) scale(1.5)');
    expect(videoEditTransform({ panX: 10, panY: -5, zoom: 2 })).toBe(
      'translate(10%, -5%) scale(2)',
    );
  });

  it('formats mm:ss timecodes with optional tenths', () => {
    expect(formatTimecode(0)).toBe('00:00');
    expect(formatTimecode(15)).toBe('00:15');
    expect(formatTimecode(65.5)).toBe('01:05.5');
    expect(formatTimecode(3599.9)).toBe('59:59.9');
    expect(formatTimecode(-3)).toBe('00:00');
    expect(formatTimecode(Number.NaN)).toBe('00:00');
  });
});

describe('video naming helpers', () => {
  it('names slide and carousel files by container format', () => {
    expect(slideVideoFileName(0)).toBe('slide-01.mp4');
    expect(slideVideoFileName(0, 'mp4')).toBe('slide-01.mp4');
    expect(slideVideoFileName(9, 'webm')).toBe('slide-10.webm');
    expect(slideMp4FileName(2)).toBe('slide-03.mp4');
    expect(slideWebmFileName(2)).toBe('slide-03.webm');
    expect(carouselVideoFileName()).toBe('carousel.mp4');
    expect(carouselVideoFileName('webm')).toBe('carousel.webm');
    expect(videoMimeLabel('mp4')).toBe('MP4');
    expect(videoMimeLabel('webm')).toBe('WebM');
  });
});

describe('patchSlideVideoEdit', () => {
  it('merges normalized edits and strips empty videoEdit objects', () => {
    const cover = coverSlide();
    const withAudio = patchSlideVideoEdit(cover, {
      trimStart: 1.25,
      trimEnd: 8,
      speed: 2,
      audioDataUrl: AUDIO_URL,
      audioName: 'track.mp3',
    });
    expect(withAudio.videoEdit).toEqual({
      trimStart: 1.25,
      trimEnd: 8,
      speed: 2,
      audioDataUrl: AUDIO_URL,
      audioName: 'track.mp3',
    });

    const withoutAudio = patchSlideVideoEdit(withAudio, {
      audioDataUrl: null,
      audioName: null,
    });
    expect(withoutAudio.videoEdit).toEqual({ trimStart: 1.25, trimEnd: 8, speed: 2 });

    const endCleared = patchSlideVideoEdit(withoutAudio, { trimEnd: null });
    expect(endCleared.videoEdit).toEqual({ trimStart: 1.25, speed: 2 });

    const audioOnly = patchSlideVideoEdit(cover, {
      audioDataUrl: AUDIO_URL,
      audioName: 'track.mp3',
    });
    expect(audioOnly.videoEdit).toEqual({ audioDataUrl: AUDIO_URL, audioName: 'track.mp3' });
    const stripped = patchSlideVideoEdit(audioOnly, { audioDataUrl: null, audioName: null });
    expect('videoEdit' in stripped).toBe(false);
    expect(stripped).toEqual(cover);
  });
});
