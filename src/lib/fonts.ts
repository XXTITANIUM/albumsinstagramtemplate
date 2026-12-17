import anton400 from '@fontsource/anton/files/anton-latin-400-normal.woff2?url';
import inter400 from '@fontsource/inter/files/inter-latin-400-normal.woff2?url';
import inter500 from '@fontsource/inter/files/inter-latin-500-normal.woff2?url';
import inter600 from '@fontsource/inter/files/inter-latin-600-normal.woff2?url';
import inter700 from '@fontsource/inter/files/inter-latin-700-normal.woff2?url';
import inter800 from '@fontsource/inter/files/inter-latin-800-normal.woff2?url';

interface FontFaceDefinition {
  family: string;
  weight: number;
  url: string;
}

const FONT_FACES: FontFaceDefinition[] = [
  { family: 'Anton', weight: 400, url: anton400 },
  { family: 'Inter', weight: 400, url: inter400 },
  { family: 'Inter', weight: 500, url: inter500 },
  { family: 'Inter', weight: 600, url: inter600 },
  { family: 'Inter', weight: 700, url: inter700 },
  { family: 'Inter', weight: 800, url: inter800 },
];

async function urlToDataUrl(url: string): Promise<string> {
  if (url.startsWith('data:')) return url;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load font asset (${response.status}).`);
  const blob = await response.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('Could not read font asset.'));
    reader.readAsDataURL(blob);
  });
}

let embedCssPromise: Promise<string> | null = null;

/**
 * A self-contained @font-face stylesheet with data-URL fonts. html-to-image needs
 * this to rasterise Anton and Inter inside the export SVG without any network access.
 */
export function getFontEmbedCss(): Promise<string> {
  if (!embedCssPromise) {
    embedCssPromise = (async () => {
      const faces = await Promise.all(
        FONT_FACES.map(async (face) => {
          const dataUrl = await urlToDataUrl(face.url);
          return `@font-face{font-family:'${face.family}';font-style:normal;font-weight:${face.weight};font-display:block;src:url(${dataUrl}) format('woff2');}`;
        }),
      );
      return faces.join('\n');
    })().catch((error) => {
      embedCssPromise = null;
      throw error;
    });
  }
  return embedCssPromise;
}

/** Wait for bundled fonts to be ready before measuring headlines or exporting. */
export async function waitForFonts(): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  try {
    await Promise.all([
      document.fonts.load('400 100px Anton'),
      document.fonts.load('700 16px Inter'),
      document.fonts.load('800 16px Inter'),
    ]);
    await document.fonts.ready;
  } catch {
    // If the browser blocks font loading, measurement falls back gracefully.
  }
}
