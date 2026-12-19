import { describe, expect, it } from 'vitest';
import {
  MP4_AUDIO_BITS_PER_SECOND,
  MP4_DURATION_MS,
  MP4_FPS,
  MP4_VIDEO_BITS_PER_SECOND,
  mp4AudioSettings,
  parseCssMatrix,
  pickMp4MimeType,
  resolveTransformOrigin,
  slideMp4FileName,
} from '../src/lib/videoExport';

describe('MP4 export naming and constants', () => {
  it('names MP4 files sequentially like PNG exports', () => {
    expect(slideMp4FileName(0)).toBe('slide-01.mp4');
    expect(slideMp4FileName(9)).toBe('slide-10.mp4');
    expect(slideMp4FileName(99)).toBe('slide-100.mp4');
  });

  it('exports 5 seconds at 30 fps in 1080×1350 video', () => {
    expect(MP4_FPS).toBe(30);
    expect(MP4_DURATION_MS).toBe(5000);
    expect(MP4_VIDEO_BITS_PER_SECOND).toBeGreaterThanOrEqual(4_000_000);
    expect(MP4_AUDIO_BITS_PER_SECOND).toBeGreaterThan(0);
  });
});

describe('pickMp4MimeType', () => {
  it('prefers H.264 + AAC MP4', () => {
    expect(pickMp4MimeType(() => true)).toBe('video/mp4;codecs=avc1.42E01E,mp4a.40.2');
  });

  it('falls back through supported candidates', () => {
    expect(pickMp4MimeType((mime) => mime === 'video/mp4')).toBe('video/mp4');
    expect(pickMp4MimeType((mime) => mime.includes('avc1.640028'))).toBe(
      'video/mp4;codecs=avc1.640028,mp4a.40.2',
    );
  });

  it('returns null when MP4 recording is unsupported', () => {
    expect(pickMp4MimeType(() => false)).toBeNull();
  });
});

describe('mp4AudioSettings', () => {
  it('stays silent unless the slide enables video sound', () => {
    expect(mp4AudioSettings({})).toEqual({ audible: false, volume: 1 });
    expect(mp4AudioSettings({ videoVolume: 0.4 })).toEqual({ audible: false, volume: 0.4 });
  });

  it('captures enabled video sound at the selected volume', () => {
    expect(mp4AudioSettings({ videoSound: true })).toEqual({ audible: true, volume: 1 });
    expect(mp4AudioSettings({ videoSound: true, videoVolume: 0.35 })).toEqual({
      audible: true,
      volume: 0.35,
    });
  });

  it('clamps volume and treats zero volume as silent', () => {
    expect(mp4AudioSettings({ videoSound: true, videoVolume: 0 })).toEqual({
      audible: false,
      volume: 0,
    });
    expect(mp4AudioSettings({ videoSound: true, videoVolume: 2.5 })).toEqual({
      audible: true,
      volume: 1,
    });
    expect(mp4AudioSettings({ videoSound: true, videoVolume: -1 })).toEqual({
      audible: false,
      volume: 0,
    });
    expect(mp4AudioSettings({ videoSound: true, videoVolume: Number.NaN })).toEqual({
      audible: true,
      volume: 1,
    });
  });
});

describe('CSS transform parsing for video layers', () => {
  it('parses 2D matrices and ignores none/invalid values', () => {
    expect(parseCssMatrix('matrix(1.32, 0, 0, 1.32, 0, 0)')).toEqual([1.32, 0, 0, 1.32, 0, 0]);
    expect(parseCssMatrix('none')).toEqual([1, 0, 0, 1, 0, 0]);
    expect(parseCssMatrix(undefined)).toEqual([1, 0, 0, 1, 0, 0]);
    expect(parseCssMatrix('matrix(1, 2)')).toEqual([1, 0, 0, 1, 0, 0]);
  });

  it('maps the 2D components of matrix3d', () => {
    const values = [1.2, 0.1, 0, 0, -0.1, 0.8, 0, 0, 0, 0, 1, 0, 12, 34, 0, 1];
    expect(parseCssMatrix(`matrix3d(${values.join(', ')})`)).toEqual([1.2, 0.1, -0.1, 0.8, 12, 34]);
  });

  it('resolves pixel and percentage transform origins against the 1080×1350 canvas', () => {
    expect(resolveTransformOrigin('540px 540px')).toEqual([540, 540]);
    expect(resolveTransformOrigin('50% 50%')).toEqual([540, 675]);
    expect(resolveTransformOrigin('25% 10px')).toEqual([270, 10]);
    expect(resolveTransformOrigin(undefined)).toEqual([540, 675]);
  });
});
