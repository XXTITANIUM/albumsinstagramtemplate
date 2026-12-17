import { toPng } from 'html-to-image';
import { CANVAS_HEIGHT, CANVAS_WIDTH } from '../types/project';
import { getFontEmbedCss, waitForFonts } from './fonts';
import { padIndex } from './utils';

export const EXPORT_BACKGROUND = '#090A10';

/** Sequential carousel file names: slide-01.png, slide-02.png, … */
export function slideExportFileName(index: number): string {
  return `slide-${padIndex(index + 1)}.png`;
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
 * Rasterise a mounted 1080×1350 slide node into a PNG data URL.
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

  return toPng(node, {
    width: CANVAS_WIDTH,
    height: CANVAS_HEIGHT,
    canvasWidth: CANVAS_WIDTH,
    canvasHeight: CANVAS_HEIGHT,
    pixelRatio: 1,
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
}
