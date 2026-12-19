import type { CSSProperties } from 'react';
import { canvasMetricsOf } from '../../lib/canvas';
import { CHROME_LAYOUT, findTextLayer, type ResolvedTextLayer } from '../../lib/textLayers';
import {
  bodyFontStack,
  headlineFontStack,
  headlineFontWeight,
} from '../../lib/typography';
import type { ProjectSettings } from '../../types/project';
import { TextLayer } from './TextLayer';

export { chromeKicker } from '../../lib/utils';

interface SlideChromeProps {
  settings: ProjectSettings;
  index: number;
  total: number;
  layers: ResolvedTextLayer[];
  interactive?: boolean;
  /** Hide arrows and pagination dots (PNG exports should not contain navigation chrome). */
  showNavigation?: boolean;
  onNavigate?: (index: number) => void;
}

function VinylMark({ color, size = 52 }: { color: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 50 50" fill="none" aria-hidden="true">
      <circle cx="25" cy="25" r="21" stroke={color} strokeWidth="5.5" />
      <circle cx="25" cy="25" r="11.5" fill={color} />
      <circle cx="25" cy="25" r="4.8" fill="#0A0B10" />
      <circle cx="36" cy="15" r="2.6" fill="#FFFFFF" opacity="0.94" />
    </svg>
  );
}

interface ArrowButtonProps {
  direction: 'left' | 'right';
  onClick: () => void;
  interactive: boolean;
}

function ArrowButton({ direction, onClick, interactive }: ArrowButtonProps) {
  const label = direction === 'left' ? 'Previous slide' : 'Next slide';
  const style: CSSProperties = {
    position: 'absolute',
    top: '50%',
    [direction === 'left' ? 'left' : 'right']: 22,
    transform: 'translateY(-50%)',
    zIndex: 60,
    width: 78,
    height: 78,
    padding: 0,
    border: 'none',
    borderRadius: '50%',
    backgroundColor: 'rgba(232, 232, 238, 0.86)',
    color: '#090A0F',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 14px 32px rgba(0, 0, 0, 0.38)',
    pointerEvents: interactive ? 'auto' : 'none',
    cursor: interactive ? 'pointer' : 'default',
  };
  const icon = (
    <svg width="36" height="36" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <path
        d={direction === 'left' ? 'M22.5 7.5 L11.5 18 L22.5 28.5' : 'M13.5 7.5 L24.5 18 L13.5 28.5'}
        stroke="currentColor"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );

  // Static rendering (thumbnails, sample previews) uses non-interactive elements
  // so the chrome can never nest buttons inside clickable cards.
  if (!interactive) {
    return (
      <div aria-hidden="true" style={style}>
        {icon}
      </div>
    );
  }

  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="slide-arrow slide-arrow--interactive"
      style={style}
    >
      {icon}
    </button>
  );
}

/**
 * Standard editorial chrome rendered on every carousel slide: stacked brand
 * wordmark (top-left), project kicker / year (top-right), side navigation
 * arrows and bottom pagination dots. Text pieces are editable text layers.
 */
export function SlideChrome({
  settings,
  index,
  total,
  layers,
  interactive = false,
  showNavigation = true,
  onNavigate,
}: SlideChromeProps) {
  const accent = settings.accentColor;
  const bodyFont = bodyFontStack(settings.bodyFont);
  const headlineFont = headlineFontStack(settings.headlineFont);
  const headlineWeight = headlineFontWeight(settings.headlineFont);
  const metrics = canvasMetricsOf(settings);
  const brandMarkTop = Math.round(CHROME_LAYOUT.brandMarkTop * metrics.ratio);
  const brandMarkSize = Math.round(CHROME_LAYOUT.brandMarkSize * metrics.ratio);
  const safeTotal = Math.max(1, total);
  const safeIndex = Math.min(Math.max(0, index), safeTotal - 1);

  const brandLayer = findTextLayer(layers, 'chrome.brand');
  const kickerLayer = findTextLayer(layers, 'chrome.kicker');
  const yearLayer = findTextLayer(layers, 'chrome.year');

  const goTo = (target: number) => {
    if (!interactive || !onNavigate) return;
    onNavigate(((target % safeTotal) + safeTotal) % safeTotal);
  };

  const compactDots = safeTotal > 20;
  const dotSize = safeTotal > 28 ? 9 : compactDots ? 11 : 14;
  const dotGap = safeTotal > 28 ? 7 : compactDots ? 10 : 13;

  return (
    <>
      {/* Top-left vinyl mark + stacked brand wordmark layer */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: CHROME_LAYOUT.brandMarkLeft,
          top: brandMarkTop,
          width: brandMarkSize,
          height: brandMarkSize,
          zIndex: 45,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          pointerEvents: 'none',
          filter: 'drop-shadow(0 2px 16px rgba(0, 0, 0, 0.45))',
        }}
      >
        <VinylMark color={accent} size={brandMarkSize} />
      </div>

      {brandLayer ? (
        <TextLayer
          layer={brandLayer}
          width={CHROME_LAYOUT.brandWidth}
          wrapperStyle={{ zIndex: 46 }}
          style={{
            fontFamily: bodyFont,
            fontWeight: 800,
            letterSpacing: '0.055em',
            textTransform: 'uppercase',
            color: accent,
            textShadow: '0 2px 16px rgba(0, 0, 0, 0.45)',
            overflowWrap: 'break-word',
          }}
        />
      ) : null}

      {kickerLayer ? (
        <TextLayer
          layer={kickerLayer}
          width={CHROME_LAYOUT.kickerWidth}
          wrapperStyle={{ zIndex: 46 }}
          style={{
            fontFamily: headlineFont,
            fontWeight: headlineWeight,
            letterSpacing: '0.05em',
            textTransform: 'uppercase',
            color: '#FFFFFF',
            textShadow: '0 2px 16px rgba(0, 0, 0, 0.45)',
            overflowWrap: 'break-word',
          }}
        />
      ) : null}

      {yearLayer && yearLayer.text.trim() ? (
        <TextLayer
          layer={yearLayer}
          width={CHROME_LAYOUT.kickerWidth}
          wrapperStyle={{ zIndex: 46 }}
          style={{
            fontFamily: headlineFont,
            fontWeight: headlineWeight,
            letterSpacing: '0.025em',
            color: '#FFFFFF',
            textShadow: '0 2px 16px rgba(0, 0, 0, 0.45)',
          }}
        />
      ) : null}

      {/* Side navigation arrows */}
      {showNavigation ? (
        <>
          <ArrowButton direction="left" interactive={interactive} onClick={() => goTo(safeIndex - 1)} />
          <ArrowButton direction="right" interactive={interactive} onClick={() => goTo(safeIndex + 1)} />
        </>
      ) : null}

      {/* Bottom pagination dots */}
      {showNavigation ? (
        <div
          style={{
            position: 'absolute',
            left: 96,
            right: 96,
            bottom: Math.round(36 * metrics.ratio),
            zIndex: 60,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'center',
            columnGap: dotGap,
            rowGap: 8,
          }}
        >
          {Array.from({ length: safeTotal }, (_, dotIndex) => {
            const active = dotIndex === safeIndex;
            const dotStyle: CSSProperties = {
              width: dotSize,
              height: dotSize,
              padding: 0,
              border: 'none',
              borderRadius: '50%',
              backgroundColor: active ? '#FFFFFF' : 'rgba(255, 255, 255, 0.3)',
              pointerEvents: interactive ? 'auto' : 'none',
              cursor: interactive ? 'pointer' : 'default',
              transition: 'background-color 160ms ease, transform 160ms ease',
            };
            if (!interactive) {
              return <span key={dotIndex} aria-hidden="true" style={dotStyle} />;
            }
            return (
              <button
                key={dotIndex}
                type="button"
                aria-label={`Go to slide ${dotIndex + 1}`}
                aria-current={active ? 'true' : undefined}
                onClick={() => goTo(dotIndex)}
                className="slide-dot"
                style={dotStyle}
              />
            );
          })}
        </div>
      ) : null}
    </>
  );
}
