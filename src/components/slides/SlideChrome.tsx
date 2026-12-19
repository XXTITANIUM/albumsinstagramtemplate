import type { CSSProperties } from 'react';
import {
  bodyFontStack,
  headlineFontStack,
  headlineFontWeight,
} from '../../lib/typography';
import { splitBrandLines } from '../../lib/utils';
import type { ProjectSettings } from '../../types/project';

interface SlideChromeProps {
  settings: ProjectSettings;
  /** Project name shown as the top-right kicker (defaults to YEAR IN REVIEW). */
  projectName?: string;
  index: number;
  total: number;
  interactive?: boolean;
  /** Hide arrows and pagination dots (PNG exports should not contain navigation chrome). */
  showNavigation?: boolean;
  onNavigate?: (index: number) => void;
}

/**
 * Derive the stacked top-right kicker from the project name. A trailing year
 * (e.g. "Year in Review 2026") is stripped because the Year setting renders on
 * its own line underneath; an empty project name keeps the default kicker.
 */
export function chromeKicker(projectName: string | undefined): string {
  const cleaned = (projectName ?? '')
    .replace(/\s+/g, ' ')
    .replace(/\s*(?:[·•|\-–—:]\s*)?(?:19|20)\d{2}\s*$/u, '')
    .trim();
  return (cleaned || 'Year in Review').toUpperCase();
}

function VinylMark({ color }: { color: string }) {
  return (
    <svg width="50" height="50" viewBox="0 0 50 50" fill="none" aria-hidden="true">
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
    zIndex: 40,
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
 * Standard editorial chrome rendered on every carousel slide:
 * stacked brand wordmark (top-left), YEAR IN REVIEW / 2026 (top-right),
 * side navigation arrows and bottom pagination dots.
 */
export function SlideChrome({
  settings,
  projectName,
  index,
  total,
  interactive = false,
  showNavigation = true,
  onNavigate,
}: SlideChromeProps) {
  const accent = settings.accentColor;
  const bodyFont = bodyFontStack(settings.bodyFont);
  const headlineFont = headlineFontStack(settings.headlineFont);
  const headlineWeight = headlineFontWeight(settings.headlineFont);
  const safeTotal = Math.max(1, total);
  const safeIndex = Math.min(Math.max(0, index), safeTotal - 1);
  const brandLines = splitBrandLines(settings.brandName);
  const year = settings.year.trim();
  const kicker = chromeKicker(projectName);
  const kickerFontSize = kicker.length > 30 ? 17 : kicker.length > 22 ? 20 : 24;

  const goTo = (target: number) => {
    if (!interactive || !onNavigate) return;
    onNavigate(((target % safeTotal) + safeTotal) % safeTotal);
  };

  const compactDots = safeTotal > 20;
  const dotSize = safeTotal > 28 ? 9 : compactDots ? 11 : 14;
  const dotGap = safeTotal > 28 ? 7 : compactDots ? 10 : 13;

  return (
    <>
      {/* Top-left stacked brand wordmark */}
      <div
        style={{
          position: 'absolute',
          top: 52,
          left: 60,
          zIndex: 40,
          display: 'flex',
          alignItems: 'center',
          gap: 18,
          textShadow: '0 2px 16px rgba(0, 0, 0, 0.45)',
        }}
      >
        <VinylMark color={accent} />
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 2,
            fontFamily: bodyFont,
            fontWeight: 800,
            fontSize: 22,
            lineHeight: 1.12,
            letterSpacing: '0.055em',
            textTransform: 'uppercase',
            color: accent,
          }}
        >
          {brandLines.map((line, lineIndex) => (
            <span key={`${line}-${lineIndex}`}>{line}</span>
          ))}
        </div>
      </div>

      {/* Top-right project kicker + optional year */}
      <div
        style={{
          position: 'absolute',
          top: 50,
          right: 62,
          maxWidth: 520,
          zIndex: 40,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
          textAlign: 'right',
          color: '#FFFFFF',
          textShadow: '0 2px 16px rgba(0, 0, 0, 0.45)',
        }}
      >
        <span
          style={{
            fontFamily: headlineFont,
            fontWeight: headlineWeight,
            fontSize: kickerFontSize,
            lineHeight: 1.05,
            letterSpacing: '0.05em',
            textTransform: 'uppercase',
            overflowWrap: 'break-word',
          }}
        >
          {kicker}
        </span>
        {year ? (
          <span
            style={{
              fontFamily: headlineFont,
              fontWeight: headlineWeight,
              fontSize: 49,
              lineHeight: 1,
              letterSpacing: '0.025em',
              marginTop: 3,
            }}
          >
            {year}
          </span>
        ) : null}
      </div>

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
            bottom: 34,
            zIndex: 40,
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
