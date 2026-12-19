import { toCanvas } from 'html-to-image';
import { canvasMetrics } from './canvas';
import type { CanvasFormat, ProjectSettings } from '../types/project';
import { getFontEmbedCss, waitForFonts } from './fonts';
import { padIndex } from './utils';

export const EXPORT_BACKGROUND = '#090A10';

/** Ceiling for supersampling so 2×/3× displays stay fast and memory-safe. */
export const MAX_EXPORT_PIXEL_RATIO = 2;

/** Sequential carousel file names: slide-01.png, slide-02.png, … */
export function slideExportFileName(index: number): string {
  return `slide-${padIndex(index + 1)}.png`;
}

/**
 * Device pixel ratio used to supersample exports for crisp edges.
 * The result is always 1–2; the supersampled raster is downsampled into a
 * fixed 1080×1350 output canvas, so downloads never vary in dimensions.
 */
export function getExportPixelRatio(): number {
  const dpr =
    typeof window !== 'undefined' && Number.isFinite(window.devicePixelRatio)
      ? window.devicePixelRatio
      : 1;
  return Math.min(MAX_EXPORT_PIXEL_RATIO, Math.max(1, dpr));
}

function waitForImageElement(image: HTMLImageElement, timeoutMs: number): Promise<void> {
  const isReady = () => image.complete && (image.naturalWidth > 0 || image.getAttribute('src') === '');
  if (isReady()) return Promise.resolve();

  return new Promise((resolve) => {
    const finish = () => {
      window.clearTimeout(timer);
      image.removeEventListener('load', finish);
      image.removeEventListener('error', finish);
      resolve();
    };
    const timer = window.setTimeout(finish, timeoutMs);
    image.addEventListener('load', finish);
    image.addEventListener('error', finish);
  });
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    window.requestAnimationFrame(() => resolve());
  });
}

function waitForVideoElement(video: HTMLVideoElement, timeoutMs: number): Promise<boolean> {
  const isReady = () => video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0;
  if (isReady()) return Promise.resolve(true);
  if (video.error) return Promise.resolve(false);

  return new Promise((resolve) => {
    const finish = (ready: boolean) => {
      window.clearTimeout(timer);
      video.removeEventListener('loadeddata', onReady);
      video.removeEventListener('canplay', onReady);
      video.removeEventListener('playing', onReady);
      video.removeEventListener('seeked', onReady);
      video.removeEventListener('error', onError);
      resolve(ready);
    };
    const onReady = () => {
      if (isReady()) finish(true);
    };
    const onError = () => finish(false);
    const timer = window.setTimeout(() => finish(isReady()), timeoutMs);
    video.addEventListener('loadeddata', onReady);
    video.addEventListener('canplay', onReady);
    video.addEventListener('playing', onReady);
    video.addEventListener('seeked', onReady);
    video.addEventListener('error', onError);
  });
}

function waitForSeek(video: HTMLVideoElement, timeoutMs = 2500): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      window.clearTimeout(timer);
      video.removeEventListener('seeked', done);
      video.removeEventListener('error', done);
      resolve();
    };
    const timer = window.setTimeout(done, timeoutMs);
    video.addEventListener('seeked', done);
    video.addEventListener('error', done);
  });
}

function waitForPresentedFrame(video: HTMLVideoElement, timeoutMs = 1500): Promise<void> {
  const withFrameCallback = video as HTMLVideoElement & {
    requestVideoFrameCallback?: (callback: () => void) => number;
  };
  if (typeof withFrameCallback.requestVideoFrameCallback !== 'function') {
    return nextFrame().then(nextFrame);
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve();
    };
    const timer = window.setTimeout(finish, timeoutMs);
    try {
      withFrameCallback.requestVideoFrameCallback(() => finish());
    } catch {
      void nextFrame().then(finish);
    }
  });
}

async function prepareVideoFrame(video: HTMLVideoElement, timeoutMs: number): Promise<boolean> {
  const ready = await waitForVideoElement(video, timeoutMs);
  if (!ready) return false;

  // Freeze the clip and seek to a fresh frame so the browser definitely paints
  // decoded pixels into the canvas used by html-to-image (a just-loaded video
  // can still read back as transparent even when readyState is HAVE_CURRENT_DATA).
  try {
    if (!video.paused) video.pause();
  } catch {
    // Pausing is best-effort; seeking below still prepares the frame.
  }
  const duration = Number.isFinite(video.duration) ? video.duration : 0;
  if (duration > 0.02) {
    const base = Math.min(0.05, duration / 2);
    const target =
      Math.abs(video.currentTime - base) < 0.01
        ? Math.min(Math.max(base + 0.08, 0.01), duration - 0.01)
        : base;
    try {
      video.currentTime = target;
      await waitForSeek(video);
    } catch {
      // The loaded frame is enough if seeking is unsupported.
    }
  }
  await waitForPresentedFrame(video);
  return true;
}

/**
 * Decode every background video and freeze it on a painted frame before
 * html-to-image clones the slide. PNG exports capture that frame.
 */
async function waitForVideos(root: HTMLElement, timeoutMs = 30_000): Promise<boolean> {
  const videos = Array.from(root.querySelectorAll('video'));
  if (videos.length === 0) return true;
  const results = await Promise.all(videos.map((video) => prepareVideoFrame(video, timeoutMs)));
  return results.every(Boolean);
}

/** Resolve once every <img> and <video> inside the slide has decoded, so exports never contain empty frames. */
async function waitForMedia(root: HTMLElement, timeoutMs = 30_000): Promise<void> {
  const images = Array.from(root.querySelectorAll('img'));
  const imageReady = Promise.all(
    images.map(async (image) => {
      await waitForImageElement(image, timeoutMs);
      try {
        await image.decode();
      } catch {
        // decode() can reject for SVG images in some Chromium builds; the load event is enough.
      }
    }),
  );
  const [videosReady] = await Promise.all([waitForVideos(root, timeoutMs), imageReady]);
  if (!videosReady) {
    throw new Error('A background video could not be decoded. Try an MP4 (H.264) or WebM clip.');
  }
}

const BASE_EXPORT_STYLE = {
  transform: 'none',
  margin: '0',
  borderRadius: '0',
  boxShadow: 'none',
} as const;

async function settleExportFonts(
  typography?: Pick<ProjectSettings, 'headlineFont' | 'bodyFont'>,
): Promise<string> {
  const headlineFont = typography?.headlineFont;
  const bodyFont = typography?.bodyFont;
  await waitForFonts(headlineFont, bodyFont);
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }
  return getFontEmbedCss(headlineFont, bodyFont);
}

function downsampleToExportCanvas(
  raster: HTMLCanvasElement,
  width: number,
  height: number,
): HTMLCanvasElement {
  // Always resample into the preset canvas (1080×1080 or 1080×1350). `toCanvas`
  // multiplies its bitmap by pixelRatio, so this guarantees exact dimensions.
  const output = document.createElement('canvas');
  output.width = width;
  output.height = height;
  const context = output.getContext('2d');
  if (!context) throw new Error('Could not create the export canvas context.');
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.drawImage(raster, 0, 0, width, height);
  return output;
}

/**
 * Rasterise a mounted 1080×1350 slide node into an exact 1080×1350 canvas.
 *
 * The DOM is rendered at the display's device pixel ratio (capped at 2×) for
 * crisp text and artwork, then downsampled into a fixed 1080×1350 canvas so
 * exports match the Instagram 4:5 portrait post size on every machine. Fonts are
 * embedded as data URLs for the project's selected families, fully offline.
 */
export async function renderSlideToCanvas(
  node: HTMLElement,
  typography?: Pick<ProjectSettings, 'headlineFont' | 'bodyFont'>,
  format?: CanvasFormat,
): Promise<HTMLCanvasElement> {
  const metrics = canvasMetrics(format);
  const fontEmbedCSS = await settleExportFonts(typography);
  await waitForMedia(node);

  // Give layout and font metrics a beat to settle before cloning the DOM.
  await nextFrame();
  await nextFrame();

  const raster = await toCanvas(node, {
    width: metrics.width,
    height: metrics.height,
    canvasWidth: metrics.width,
    canvasHeight: metrics.height,
    pixelRatio: getExportPixelRatio(),
    backgroundColor: EXPORT_BACKGROUND,
    fontEmbedCSS,
    cacheBust: false,
    style: BASE_EXPORT_STYLE,
  });

  return downsampleToExportCanvas(raster, metrics.width, metrics.height);
}

/**
 * Rasterise everything ABOVE the slide's video backdrop (all artwork, washes,
 * text and chrome) into a transparent 1080×1350 overlay canvas. The solid base
 * layer and the `<video>` are filtered out so MP4 exports can composite live
 * video frames underneath a crisp, pre-rendered overlay without re-serialising
 * the DOM on every frame.
 */
export async function renderSlideOverlayToCanvas(
  node: HTMLElement,
  typography?: Pick<ProjectSettings, 'headlineFont' | 'bodyFont'>,
  format?: CanvasFormat,
): Promise<HTMLCanvasElement> {
  const metrics = canvasMetrics(format);
  const fontEmbedCSS = await settleExportFonts(typography);
  const images = Array.from(node.querySelectorAll('img'));
  await Promise.all(
    images.map(async (image) => {
      await waitForImageElement(image, 30_000);
      try {
        await image.decode();
      } catch {
        // load is enough for SVG images that cannot be decoded through decode().
      }
    }),
  );

  await nextFrame();
  await nextFrame();

  // Render the slide surface itself (not the outer stage wrapper) so its
  // inline canvas background can be overridden to transparent.
  const surface =
    (node.matches('[data-slide-canvas]')
      ? node
      : node.querySelector<HTMLElement>('[data-slide-canvas]')) ?? node;

  const raster = await toCanvas(surface, {
    width: metrics.width,
    height: metrics.height,
    canvasWidth: metrics.width,
    canvasHeight: metrics.height,
    pixelRatio: getExportPixelRatio(),
    fontEmbedCSS,
    cacheBust: false,
    filter: (domNode: HTMLElement) =>
      domNode.tagName !== 'VIDEO' &&
      !(typeof domNode.hasAttribute === 'function' && domNode.hasAttribute('data-slide-base')),
    style: {
      ...BASE_EXPORT_STYLE,
      backgroundColor: 'transparent',
    },
  });

  return downsampleToExportCanvas(raster, metrics.width, metrics.height);
}

/**
 * Rasterise a mounted 1080×1350 slide node into a PNG data URL that is always
 * exactly 1080×1350 pixels.
 *
 * The DOM is rendered at the display's device pixel ratio (capped at 2×) for
 * crisp text and artwork, then downsampled into a fixed 1080×1350 canvas so
 * PNG downloads match the Instagram 4:5 portrait post size on every machine. Fonts are
 * embedded as data URLs in the generated SVG stylesheet using the project's
 * selected headline and body families, so exports render identically offline.
 */
export async function renderSlideToPng(
  node: HTMLElement,
  typography?: Pick<ProjectSettings, 'headlineFont' | 'bodyFont'>,
  format?: CanvasFormat,
): Promise<string> {
  const canvas = await renderSlideToCanvas(node, typography, format);
  return canvas.toDataURL('image/png');
}
