import { describe, expect, it } from 'vitest';
import { isVideoSrc, videoMimeForFile } from '../src/lib/media';

describe('isVideoSrc', () => {
  it('detects video data URLs and video file URLs', () => {
    expect(isVideoSrc('data:video/mp4;base64,AAAA')).toBe(true);
    expect(isVideoSrc('data:video/webm;base64,AAAA')).toBe(true);
    expect(isVideoSrc('https://example.com/clip.mp4')).toBe(true);
    expect(isVideoSrc('clip.webm?token=1')).toBe(true);
  });

  it('treats images and empty values as non-video', () => {
    expect(isVideoSrc(undefined)).toBe(false);
    expect(isVideoSrc('')).toBe(false);
    expect(isVideoSrc('data:image/png;base64,AAAA')).toBe(false);
    expect(isVideoSrc('https://example.com/cover.jpg')).toBe(false);
  });
});

describe('videoMimeForFile', () => {
  it('maps supported video extensions even when the browser reports no video MIME', () => {
    expect(videoMimeForFile({ name: 'clip.M4V', type: '' })).toBe('video/mp4');
    expect(videoMimeForFile({ name: 'clip.mov', type: 'application/octet-stream' })).toBe('video/quicktime');
    expect(videoMimeForFile({ name: 'clip.ogg', type: 'audio/ogg' })).toBe('video/ogg');
    expect(videoMimeForFile({ name: 'upload', type: 'video/webm' })).toBe('video/webm');
  });

  it('rejects unsupported video and non-video files', () => {
    expect(videoMimeForFile({ name: 'clip.avi', type: 'video/x-msvideo' })).toBeNull();
    expect(videoMimeForFile({ name: 'cover.jpg', type: 'image/jpeg' })).toBeNull();
  });
});
