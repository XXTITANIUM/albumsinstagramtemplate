import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  type ProjectSettings,
  type Slide,
} from '../types/project';
import {
  EXPORT_BACKGROUND,
  renderSlideOverlayToCanvas,
  renderSlideToCanvas,
} from './export';
import { padIndex } from './utils';

/** Output frame rate of the 1080×1350 MP4 export. */
export const MP4_FPS = 30;
/** Real-time length of the exported clip in milliseconds. */
export const MP4_DURATION_MS = 5000;
export const MP4_VIDEO_BITS_PER_SECOND = 8_000_000;
export const MP4_AUDIO_BITS_PER_SECOND = 128_000;

const MP4_MIME_CANDIDATES = [
  'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
  'video/mp4;codecs=avc1.42001f,mp4a.40.2',
  'video/mp4;codecs=avc1.4D401F,mp4a.40.2',
  'video/mp4;codecs=avc1.640028,mp4a.40.2',
  'video/mp4;codecs=avc1,mp4a.40.2',
  'video/mp4',
] as const;

const VIDEO_DECODE_ERROR =
  'A background video could not be decoded for MP4 export. Try an MP4 (H.264) or WebM clip.';

/** Sequential MP4 file names mirror the PNG exports: slide-01.mp4, slide-02.mp4, … */
export function slideMp4FileName(index: number): string {
  return `slide-${padIndex(index + 1)}.mp4`;
}

/** Pick the first H.264 + AAC MP4 MIME type supported by this Chromium build. */
export function pickMp4MimeType(
  supports: (mimeType: string) => boolean = (mimeType) =>
    typeof MediaRecorder !== 'undefined' &&
    typeof MediaRecorder.isTypeSupported === 'function' &&
    MediaRecorder.isTypeSupported(mimeType),
): string | null {
  for (const mimeType of MP4_MIME_CANDIDATES) {
    if (supports(mimeType)) return mimeType;
  }
  return null;
}

export interface Mp4AudioSettings {
  /** True when the slide's backdrop video should contribute audible audio. */
  audible: boolean;
  /** Normalised gain from 0 to 1. */
  volume: number;
}

/** Resolve whether an MP4 export should capture a slide's video sound and at what gain. */
export function mp4AudioSettings(
  slide: Pick<Slide, 'videoSound' | 'videoVolume'>,
): Mp4AudioSettings {
  const raw = slide.videoVolume;
  const volume =
    typeof raw === 'number' && Number.isFinite(raw) ? Math.min(1, Math.max(0, raw)) : 1;
  return { audible: Boolean(slide.videoSound) && volume > 0, volume };
}

export type Matrix2D = [number, number, number, number, number, number];

const IDENTITY_MATRIX: Matrix2D = [1, 0, 0, 1, 0, 0];

/** Parse a computed CSS `matrix(...)` / `matrix3d(...)` transform into a 2D affine matrix. */
export function parseCssMatrix(transform: string | null | undefined): Matrix2D {
  const value = (transform ?? '').trim();
  const matrix2d = value.match(/^matrix\(([^)]+)\)$/);
  if (matrix2d) {
    const parts = matrix2d[1].split(',').map((part) => Number.parseFloat(part.trim()));
    if (parts.length === 6 && parts.every(Number.isFinite)) {
      return [parts[0], parts[1], parts[2], parts[3], parts[4], parts[5]];
    }
  }
  const matrix3d = value.match(/^matrix3d\(([^)]+)\)$/);
  if (matrix3d) {
    const parts = matrix3d[1].split(',').map((part) => Number.parseFloat(part.trim()));
    if (parts.length === 16 && parts.every(Number.isFinite)) {
      return [parts[0], parts[1], parts[4], parts[5], parts[12], parts[13]];
    }
  }
  return [...IDENTITY_MATRIX];
}

function parseCssLength(value: string | undefined, basis: number, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number.parseFloat(value);
  if (!Number.isFinite(parsed)) return fallback;
  return value.trim().endsWith('%') ? (parsed / 100) * basis : parsed;
}

/** Resolve a computed `transform-origin` against the 1080×1350 slide box. */
export function resolveTransformOrigin(
  origin: string | null | undefined,
): [number, number] {
  const parts = (origin ?? '').trim().split(/\s+/);
  return [
    parseCssLength(parts[0], CANVAS_WIDTH, CANVAS_WIDTH / 2),
    parseCssLength(parts[1], CANVAS_HEIGHT, CANVAS_HEIGHT / 2),
  ];
}

interface VideoFrameStyle {
  opacity: number;
  filter: string;
  matrix: Matrix2D;
  originX: number;
  originY: number;
}

function readVideoFrameStyle(video: HTMLVideoElement): VideoFrameStyle {
  const computed = window.getComputedStyle(video);
  const opacityRaw = Number.parseFloat(computed.opacity);
  const opacity = Number.isFinite(opacityRaw) ? Math.min(1, Math.max(0, opacityRaw)) : 1;
  const [originX, originY] = resolveTransformOrigin(computed.transformOrigin);
  return {
    opacity,
    filter: computed.filter && computed.filter !== 'none' ? computed.filter : 'none',
    matrix: parseCssMatrix(computed.transform),
    originX,
    originY,
  };
}

function readSlideBaseColor(node: HTMLElement): string {
  const candidates = [
    node.querySelector<HTMLElement>('[data-slide-base]'),
    node.querySelector<HTMLElement>('[data-slide-canvas]'),
  ];
  for (const candidate of candidates) {
    if (!candidate) continue;
    const color = window.getComputedStyle(candidate).backgroundColor;
    if (color && color !== 'transparent' && color !== 'rgba(0, 0, 0, 0)') return color;
  }
  return EXPORT_BACKGROUND;
}

function createCaptureVideo(src: string): HTMLVideoElement {
  const video = document.createElement('video');
  video.src = src;
  video.loop = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.muted = true;
  video.setAttribute('aria-hidden', 'true');
  video.tabIndex = -1;
  // Must stay attached and decoded off-screen; `display:none` can pause decoding.
  video.style.cssText = `position:fixed;left:-16000px;top:0;width:${CANVAS_WIDTH}px;height:${CANVAS_HEIGHT}px;pointer-events:none;`;
  document.body.appendChild(video);
  return video;
}

function waitForCaptureVideo(video: HTMLVideoElement, timeoutMs = 30_000): Promise<void> {
  const isReady = () => video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0;
  if (isReady()) return Promise.resolve();
  if (video.error) return Promise.reject(new Error(VIDEO_DECODE_ERROR));

  return new Promise((resolve, reject) => {
    let settled = false;
    let timer = 0;
    const cleanup = () => {
      window.clearTimeout(timer);
      video.removeEventListener('loadeddata', onReady);
      video.removeEventListener('canplay', onReady);
      video.removeEventListener('error', onError);
    };
    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (error) reject(error);
      else resolve();
    };
    const onReady = () => {
      if (isReady()) finish();
    };
    const onError = () => finish(new Error(VIDEO_DECODE_ERROR));
    timer = window.setTimeout(
      () => finish(new Error('The background video timed out while preparing the MP4 export.')),
      timeoutMs,
    );
    video.addEventListener('loadeddata', onReady);
    video.addEventListener('canplay', onReady);
    video.addEventListener('error', onError);
  });
}

async function ensureAudioRunning(context: AudioContext): Promise<void> {
  const state = () => context.state as AudioContextState;
  if (state() === 'running') return;
  let timer = 0;
  await Promise.race([
    context.resume().catch(() => undefined),
    new Promise<void>((resolve) => {
      timer = window.setTimeout(resolve, 3000);
    }),
  ]);
  window.clearTimeout(timer);
  if (state() !== 'running') {
    throw new Error('Audio capture was blocked. Click Export MP4 again to record the video.');
  }
}

async function startCaptureVideoPlayback(video: HTMLVideoElement): Promise<void> {
  try {
    await video.play();
  } catch {
    if (!video.muted) {
      // Autoplay with sound was rejected: keep the moving picture and record
      // the silent-track fallback instead of failing the whole export.
      video.muted = true;
      try {
        await video.play();
        return;
      } catch {
        // Fall through to the shared error below.
      }
    }
    throw new Error('The background video could not play for the MP4 export.');
  }
}

function drawVideoCover(context: CanvasRenderingContext2D, video: HTMLVideoElement): boolean {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (vw <= 0 || vh <= 0) return false;
  let sx = 0;
  let sy = 0;
  let sw = vw;
  let sh = vh;
  const videoAspect = vw / vh;
  const targetAspect = CANVAS_WIDTH / CANVAS_HEIGHT;
  if (videoAspect > targetAspect) {
    // Wider than 4:5 — crop the sides.
    sw = vh * targetAspect;
    sx = (vw - sw) / 2;
  } else if (videoAspect < targetAspect) {
    // Taller than 4:5 — crop the top and bottom.
    sh = vw / targetAspect;
    sy = (vh - sh) / 2;
  }
  // `object-fit: cover` centred in the 1080×1350 slide box.
  context.drawImage(video, sx, sy, sw, sh, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  return true;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('Could not read the exported video.'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Record the mounted 1080×1350 slide as a 5-second H.264/AAC MP4 data URL.
 *
 * The DOM (fonts, images, gradients, text and chrome) is rasterised once with
 * html-to-image into a transparent overlay; backdrop videos are composited
 * live underneath frame-by-frame with their real CSS scale, blur, filter,
 * opacity and object-fit, then encoded in real time with MediaRecorder. A
 * silent audio track is always present (MediaRecorder's MP4 muxer needs one),
 * and audible video sound is routed through WebAudio at the slide's
 * `videoVolume` only when `videoSound` is enabled. The stage renderer used for
 * PNG exports is never unmuted or disturbed.
 */
export async function renderSlideToMp4(
  node: HTMLElement,
  slide: Slide,
  typography: Pick<ProjectSettings, 'headlineFont' | 'bodyFont'>,
): Promise<string> {
  const mimeType = pickMp4MimeType();
  if (!mimeType) {
    throw new Error('MP4 export is not supported by this version of Chromium.');
  }

  let audioContext: AudioContext | null = null;
  let audioDestination: MediaStreamAudioDestinationNode | null = null;
  let silentOscillator: OscillatorNode | null = null;
  let captureVideo: HTMLVideoElement | null = null;
  let stream: MediaStream | null = null;
  let recorder: MediaRecorder | null = null;
  let rafId = 0;

  try {
    // Create and resume the audio graph before the heavy rasterisation awaits
    // so it starts under the export button's user gesture.
    audioContext = new AudioContext();
    audioDestination = audioContext.createMediaStreamDestination();
    const silentGain = audioContext.createGain();
    silentGain.gain.value = 0;
    silentOscillator = audioContext.createOscillator();
    silentOscillator.frequency.value = 440;
    silentOscillator.connect(silentGain);
    silentGain.connect(audioDestination);
    silentOscillator.start();
    await ensureAudioRunning(audioContext);

    const sourceVideo =
      node.querySelector<HTMLVideoElement>('video[data-slide-video]') ??
      node.querySelector<HTMLVideoElement>('video');
    const source = sourceVideo?.currentSrc || sourceVideo?.src || '';
    const hasVideo = Boolean(sourceVideo && source);

    let fullFrame: HTMLCanvasElement | null = null;
    let overlayCanvas: HTMLCanvasElement | null = null;
    let baseColor = EXPORT_BACKGROUND;
    let videoStyle: VideoFrameStyle | null = null;

    if (hasVideo && sourceVideo) {
      overlayCanvas = await renderSlideOverlayToCanvas(node, typography);
      baseColor = readSlideBaseColor(node);
      videoStyle = readVideoFrameStyle(sourceVideo);
      captureVideo = createCaptureVideo(source);
      await waitForCaptureVideo(captureVideo);

      const { audible, volume } = mp4AudioSettings(slide);
      captureVideo.volume = 1;
      captureVideo.muted = true;
      if (audible) {
        try {
          const mediaSource = audioContext.createMediaElementSource(captureVideo);
          const gain = audioContext.createGain();
          gain.gain.value = volume;
          mediaSource.connect(gain);
          gain.connect(audioDestination);
          captureVideo.muted = false;
        } catch {
          captureVideo.muted = true;
        }
      }
    } else {
      fullFrame = await renderSlideToCanvas(node, typography);
    }

    const output = document.createElement('canvas');
    output.width = CANVAS_WIDTH;
    output.height = CANVAS_HEIGHT;
    const context = output.getContext('2d');
    if (!context) throw new Error('Could not create the MP4 export canvas.');
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';

    const drawFrame = (): boolean => {
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.globalAlpha = 1;
      context.filter = 'none';
      if (fullFrame) {
        context.drawImage(fullFrame, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
        return true;
      }
      if (!captureVideo || !overlayCanvas || !videoStyle) return false;
      if (captureVideo.readyState < 2 || captureVideo.videoWidth <= 0) return false;

      context.fillStyle = baseColor;
      context.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      context.save();
      context.globalAlpha = videoStyle.opacity;
      if (videoStyle.filter !== 'none') context.filter = videoStyle.filter;
      const [a, b, c, d, e, f] = videoStyle.matrix;
      context.translate(videoStyle.originX, videoStyle.originY);
      context.transform(a, b, c, d, e, f);
      context.translate(-videoStyle.originX, -videoStyle.originY);
      const drewVideo = drawVideoCover(context, captureVideo);
      context.restore();
      if (!drewVideo) return false;

      context.drawImage(overlayCanvas, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      return true;
    };

    drawFrame();
    stream = output.captureStream(MP4_FPS);
    for (const track of audioDestination.stream.getAudioTracks()) {
      stream.addTrack(track);
    }
    const videoTrack = stream.getVideoTracks()[0] as
      | (MediaStreamTrack & { requestFrame?: () => void })
      | undefined;
    if (!videoTrack) throw new Error('Could not capture the MP4 video stream.');

    recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: MP4_VIDEO_BITS_PER_SECOND,
      audioBitsPerSecond: MP4_AUDIO_BITS_PER_SECOND,
    });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) chunks.push(event.data);
    };
    const stopped = new Promise<void>((resolve, reject) => {
      recorder!.onstop = () => resolve();
      recorder!.onerror = (event) => {
        const error = (event as Event & { error?: DOMException | null }).error;
        reject(new Error(error?.message || 'The MP4 recorder failed.'));
      };
    });
    // Avoid an unhandled rejection if the recorder fails while we are still
    // starting playback; the awaited `stopped` below still rejects normally.
    void stopped.catch(() => undefined);

    recorder.start();
    if (captureVideo) await startCaptureVideoPlayback(captureVideo);

    const startedAt = performance.now();
    let lastPaint = Number.NEGATIVE_INFINITY;
    await new Promise<void>((resolve, reject) => {
      let safetyTimer = 0;
      let settled = false;
      const fail = (error: Error) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(safetyTimer);
        reject(error);
      };
      safetyTimer = window.setTimeout(
        () => fail(new Error('The MP4 export timed out.')),
        30_000,
      );
      const tick = (now: number) => {
        if (settled) return;
        if (recorder?.state === 'inactive') {
          fail(new Error('The MP4 recorder stopped unexpectedly.'));
          return;
        }
        if (captureVideo?.error) {
          fail(new Error(VIDEO_DECODE_ERROR));
          return;
        }
        if (now - lastPaint >= 1000 / MP4_FPS - 2) {
          lastPaint = now;
          if (drawFrame()) videoTrack.requestFrame?.();
        }
        if (now - startedAt >= MP4_DURATION_MS) {
          settled = true;
          window.clearTimeout(safetyTimer);
          resolve();
          return;
        }
        rafId = window.requestAnimationFrame(tick);
      };
      rafId = window.requestAnimationFrame(tick);
    });

    recorder.stop();
    await stopped;

    if (chunks.length === 0) {
      throw new Error('The MP4 export did not produce any video data.');
    }
    const blob = new Blob(chunks, { type: 'video/mp4' });
    if (blob.size === 0) {
      throw new Error('The MP4 export did not produce any video data.');
    }
    return await blobToDataUrl(blob);
  } finally {
    if (rafId) window.cancelAnimationFrame(rafId);
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        // The recorder is already tearing down.
      }
    }
    if (captureVideo) {
      try {
        captureVideo.pause();
      } catch {
        // Pausing is best-effort during cleanup.
      }
      captureVideo.removeAttribute('src');
      captureVideo.load();
      captureVideo.remove();
    }
    if (silentOscillator) {
      try {
        silentOscillator.stop();
      } catch {
        // Already stopped.
      }
      try {
        silentOscillator.disconnect();
      } catch {
        // Already disconnected.
      }
    }
    if (stream) {
      for (const track of stream.getTracks()) track.stop();
    }
    if (audioDestination) {
      for (const track of audioDestination.stream.getTracks()) track.stop();
    }
    if (audioContext) {
      try {
        await audioContext.close();
      } catch {
        // Closing a suspended/closed context is safe to ignore.
      }
    }
  }
}
