import { toCanvas } from 'html-to-image';
import { CANVAS_HEIGHT, CANVAS_WIDTH } from '../types/project';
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
 * fixed 1080×1080 output canvas, so downloads never vary in dimensions.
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

/** Resolve once every <img> inside the slide has decoded, so exports never contain empty frames. */
async function waitForImages(root: HTMLElement, timeoutMs = 15_000): Promise<void> {
  const images = Array.from(root.querySelectorAll('img'));
  if (images.length === 0) return;
  await Promise.all(
    images.map(async (image) => {
      await waitForImageElement(image, timeoutMs);
      try {
        await image.decode();
      } catch {
        // decode() can reject for SVG images in some Chromium builds; the load event is enough.
      }
    }),
  );
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    window.requestAnimationFrame(() => resolve());
  });
}

/**
 * Rasterise a mounted 1080×1080 slide node into a PNG data URL that is always
 * exactly 1080×1080 pixels.
 *
 * The DOM is rendered at the display's device pixel ratio (capped at 2×) for
 * crisp text and artwork, then downsampled into a fixed 1080×1080 canvas so
 * PNG downloads match the Instagram 1:1 post size on every machine.
 *
 * Fonts are embedded as data URLs in the generated SVG stylesheet so Anton and Inter
 * render identically in the exported PNG, fully offline.
 */
export async function renderSlideToPng(node: HTMLElement): Promise<string> {
  await waitForFonts();
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }
  await waitForImages(node);
  const fontEmbedCSS = await getFontEmbedCss();

  // Give layout and font metrics a beat to settle before cloning the DOM.
  await nextFrame();
  await nextFrame();

  const raster = await toCanvas(node, {
    width: CANVAS_WIDTH,
    height: CANVAS_HEIGHT,
    canvasWidth: CANVAS_WIDTH,
    canvasHeight: CANVAS_HEIGHT,
    pixelRatio: getExportPixelRatio(),
    backgroundColor: EXPORT_BACKGROUND,
    fontEmbedCSS,
    cacheBust: false,
    style: {
      transform: 'none',
      margin: '0',
      borderRadius: '0',
      boxShadow: 'none',
    },
  });

  // Always resample into a fixed 1080×1080 canvas. `toCanvas` multiplies its
  // bitmap by pixelRatio, so this step guarantees exact post dimensions.
  const output = document.createElement('canvas');
  output.width = CANVAS_WIDTH;
  output.height = CANVAS_HEIGHT;
  const context = output.getContext('2d');
  if (!context) throw new Error('Could not create the export canvas context.');
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.drawImage(raster, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  return output.toDataURL('image/png');
}
