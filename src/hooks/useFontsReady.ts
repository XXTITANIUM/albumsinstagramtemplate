import { useEffect, useState } from 'react';
import { waitForFonts } from '../lib/fonts';
import type { BodyFont, HeadlineFont } from '../lib/typography';

/**
 * Increments once the active headline/body fonts finish loading. SlideCanvas
 * ignores the value but re-renders on every bump, so headline fitting
 * re-measures with the real selected font after a font change.
 */
export function useFontsReady(headlineFont?: HeadlineFont, bodyFont?: BodyFont): number {
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let alive = true;
    void waitForFonts(headlineFont, bodyFont).then(() => {
      if (alive) setVersion((current) => current + 1);
    });
    return () => {
      alive = false;
    };
  }, [headlineFont, bodyFont]);

  return version;
}
