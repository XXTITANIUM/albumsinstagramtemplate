import anton400 from '@fontsource/anton/files/anton-latin-400-normal.woff2?url';
import archivoBlack400 from '@fontsource/archivo-black/files/archivo-black-latin-400-normal.woff2?url';
import bebasNeue400 from '@fontsource/bebas-neue/files/bebas-neue-latin-400-normal.woff2?url';
import dmSans400 from '@fontsource/dm-sans/files/dm-sans-latin-400-normal.woff2?url';
import dmSans500 from '@fontsource/dm-sans/files/dm-sans-latin-500-normal.woff2?url';
import dmSans600 from '@fontsource/dm-sans/files/dm-sans-latin-600-normal.woff2?url';
import dmSans700 from '@fontsource/dm-sans/files/dm-sans-latin-700-normal.woff2?url';
import dmSans800 from '@fontsource/dm-sans/files/dm-sans-latin-800-normal.woff2?url';
import inter400 from '@fontsource/inter/files/inter-latin-400-normal.woff2?url';
import inter500 from '@fontsource/inter/files/inter-latin-500-normal.woff2?url';
import inter600 from '@fontsource/inter/files/inter-latin-600-normal.woff2?url';
import inter700 from '@fontsource/inter/files/inter-latin-700-normal.woff2?url';
import inter800 from '@fontsource/inter/files/inter-latin-800-normal.woff2?url';
import oswald400 from '@fontsource/oswald/files/oswald-latin-400-normal.woff2?url';
import oswald500 from '@fontsource/oswald/files/oswald-latin-500-normal.woff2?url';
import oswald600 from '@fontsource/oswald/files/oswald-latin-600-normal.woff2?url';
import oswald700 from '@fontsource/oswald/files/oswald-latin-700-normal.woff2?url';
import playfairDisplay800 from '@fontsource/playfair-display/files/playfair-display-latin-800-normal.woff2?url';
import spaceGrotesk400 from '@fontsource/space-grotesk/files/space-grotesk-latin-400-normal.woff2?url';
import spaceGrotesk500 from '@fontsource/space-grotesk/files/space-grotesk-latin-500-normal.woff2?url';
import spaceGrotesk600 from '@fontsource/space-grotesk/files/space-grotesk-latin-600-normal.woff2?url';
import spaceGrotesk700 from '@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff2?url';
import {
  headlineFontOption,
  normalizeBodyFont,
  normalizeHeadlineFont,
  type BodyFont,
  type HeadlineFont,
} from './typography';

interface FontFaceDefinition {
  family: HeadlineFont | BodyFont;
  weight: number;
  url: string;
}

/** Every bundled face that can be selected in the typography settings. */
const FONT_FACES: FontFaceDefinition[] = [
  { family: 'Anton', weight: 400, url: anton400 },
  { family: 'Bebas Neue', weight: 400, url: bebasNeue400 },
  { family: 'Oswald', weight: 400, url: oswald400 },
  { family: 'Oswald', weight: 500, url: oswald500 },
  { family: 'Oswald', weight: 600, url: oswald600 },
  { family: 'Oswald', weight: 700, url: oswald700 },
  { family: 'Archivo Black', weight: 400, url: archivoBlack400 },
  { family: 'Playfair Display', weight: 800, url: playfairDisplay800 },
  { family: 'Space Grotesk', weight: 400, url: spaceGrotesk400 },
  { family: 'Space Grotesk', weight: 500, url: spaceGrotesk500 },
  { family: 'Space Grotesk', weight: 600, url: spaceGrotesk600 },
  { family: 'Space Grotesk', weight: 700, url: spaceGrotesk700 },
  { family: 'Inter', weight: 400, url: inter400 },
  { family: 'Inter', weight: 500, url: inter500 },
  { family: 'Inter', weight: 600, url: inter600 },
  { family: 'Inter', weight: 700, url: inter700 },
  { family: 'Inter', weight: 800, url: inter800 },
  { family: 'DM Sans', weight: 400, url: dmSans400 },
  { family: 'DM Sans', weight: 500, url: dmSans500 },
  { family: 'DM Sans', weight: 600, url: dmSans600 },
  { family: 'DM Sans', weight: 700, url: dmSans700 },
  { family: 'DM Sans', weight: 800, url: dmSans800 },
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

const embedCssCache = new Map<string, Promise<string>>();

/**
 * A self-contained @font-face stylesheet with data-URL fonts for just the
 * headline and body families used by the project. html-to-image needs this to
 * rasterise the selected typography inside the export SVG without network access.
 */
export function getFontEmbedCss(
  headlineFont?: HeadlineFont | string,
  bodyFont?: BodyFont | string,
): Promise<string> {
  const headline = normalizeHeadlineFont(headlineFont);
  const body = normalizeBodyFont(bodyFont);
  const key = `${headline}|${body}`;
  const cached = embedCssCache.get(key);
  if (cached) return cached;

  const usedFamilies = new Set<string>([headline, body]);
  const faces = FONT_FACES.filter((face) => usedFamilies.has(face.family));
  const promise = (async () => {
    const definitions = await Promise.all(
      faces.map(async (face) => {
        const dataUrl = await urlToDataUrl(face.url);
        return `@font-face{font-family:'${face.family}';font-style:normal;font-weight:${face.weight};font-display:block;src:url(${dataUrl}) format('woff2');}`;
      }),
    );
    return definitions.join('\n');
  })().catch((error) => {
    embedCssCache.delete(key);
    throw error;
  });
  embedCssCache.set(key, promise);
  return promise;
}

/** Wait for the active headline and body fonts to load before measuring or exporting. */
export async function waitForFonts(
  headlineFont?: HeadlineFont | string,
  bodyFont?: BodyFont | string,
): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  const headline = normalizeHeadlineFont(headlineFont);
  const body = normalizeBodyFont(bodyFont);
  const headlineFace = headlineFontOption(headline);
  const specs = new Set<string>([
    `${headlineFace.weight} 100px "${headline}"`,
    `400 16px "${body}"`,
    `500 16px "${body}"`,
    `600 16px "${body}"`,
    `700 16px "${body}"`,
    `800 16px "${body}"`,
  ]);
  try {
    await Promise.all([...specs].map((spec) => document.fonts.load(spec)));
    await document.fonts.ready;
  } catch {
    // If the browser blocks font loading, measurement falls back gracefully.
  }
}
