import { useEffect, useState } from 'react';
import { waitForFonts } from '../lib/fonts';

/** Flips to true once Anton + Inter are loaded, so text fitting re-measures accurately. */
export function useFontsReady(): boolean {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    void waitForFonts().then(() => {
      if (alive) setReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  return ready;
}
