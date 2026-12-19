import {
  bodyFontStack,
  headlineFontStack,
  headlineFontWeight,
} from '../../lib/typography';
import { brandWords, splitLines } from '../../lib/utils';
import type { EditorialSlide as EditorialSlideModel, ProjectSettings } from '../../types/project';
import { fitHeadlineFontSize } from './fit';
import { EmptyPhotoBackdrop, FullBleedPhoto } from './shared';

interface EditorialSlideProps {
  slide: EditorialSlideModel;
  settings: ProjectSettings;
  videoSound?: boolean;
  videoVolume?: number;
}

const TEXT_LEFT = 72;
const TEXT_RIGHT = 72;
const TEXT_WIDTH = 1080 - TEXT_LEFT - TEXT_RIGHT;
const TEXT_BOTTOM = 148;
const MAX_HEADLINE_HEIGHT = 300;
const HORIZONTAL_SCALE = 0.9;

/** 3. Editorial portrait / new release slide with full-bleed photo and footer branding. */
export function EditorialSlide({
  slide,
  settings,
  videoSound = false,
  videoVolume = 1,
}: EditorialSlideProps) {
  const accent = settings.accentColor;
  const bodyFont = bodyFontStack(settings.bodyFont);
  const headlineFont = headlineFontStack(settings.headlineFont);
  const headlineWeight = headlineFontWeight(settings.headlineFont);
  const backgroundImage = slide.backgroundImage?.trim() || undefined;
  const dateLabel = slide.dateLabel.trim().toUpperCase() || 'WEEK 50 · FRIDAY, DECEMBER 11';
  const sourceLines = splitLines(slide.headline);
  const lines = (sourceLines.length > 0 ? sourceLines : ['NEW ALBUMS', 'OUT TODAY']).map((line) =>
    line.toUpperCase(),
  );

  const fontSize = fitHeadlineFontSize(lines, {
    maxWidth: TEXT_WIDTH / HORIZONTAL_SCALE,
    maxHeight: MAX_HEADLINE_HEIGHT,
    maxFontSize: 180,
    lineHeight: 0.92,
    trackingEm: -0.012,
    fontFamily: settings.headlineFont,
  });

  const brand = brandWords(settings.brandName);

  return (
    <>
      <div className="absolute inset-0" data-slide-base="" style={{ backgroundColor: '#07080D' }} />

      {backgroundImage ? (
        <FullBleedPhoto src={backgroundImage} videoSound={videoSound} videoVolume={videoVolume} />
      ) : (
        <EmptyPhotoBackdrop variant="editorial" accentColor={accent} fontFamily={bodyFont} />
      )}

      {/* Top wash keeps the standard chrome legible over any photo */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(4,5,10,0.68) 0%, rgba(4,5,10,0.26) 13%, rgba(4,5,10,0.04) 27%, transparent 40%)',
        }}
      />

      {/* Bottom gradient rising from black */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(0deg, rgba(4,5,10,0.97) 0%, rgba(4,5,10,0.89) 15%, rgba(4,5,10,0.62) 35%, rgba(4,5,10,0.24) 55%, rgba(4,5,10,0.04) 72%, transparent 84%)',
        }}
      />

      {/* Date label + massive condensed headline */}
      <div
        className="absolute z-10"
        style={{ left: TEXT_LEFT, right: TEXT_RIGHT, bottom: TEXT_BOTTOM }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24 }}>
          <span
            style={{
              display: 'inline-block',
              width: 42,
              height: 4,
              borderRadius: 999,
              backgroundColor: accent,
              flexShrink: 0,
            }}
          />
          <span
            style={{
              fontFamily: bodyFont,
              fontWeight: 700,
              fontSize: 22,
              lineHeight: 1.25,
              letterSpacing: '0.145em',
              textTransform: 'uppercase',
              color: accent,
              textShadow: '0 2px 18px rgba(0,0,0,0.55)',
            }}
          >
            {dateLabel}
          </span>
        </div>

        <div
          style={{
            width: TEXT_WIDTH / HORIZONTAL_SCALE,
            transform: `scaleX(${HORIZONTAL_SCALE})`,
            transformOrigin: 'top left',
            fontFamily: headlineFont,
            fontWeight: headlineWeight,
            fontSize,
            lineHeight: 0.92,
            letterSpacing: '-0.012em',
            color: '#FFFFFF',
            textTransform: 'uppercase',
            whiteSpace: 'pre',
            textShadow: '0 10px 44px rgba(0,0,0,0.42)',
          }}
        >
          {lines.map((line, index) => (
            <div key={`${line}-${index}`}>{line}</div>
          ))}
        </div>
      </div>

      {/* Centred footer branding with the word ALBUMS highlighted in the accent color */}
      <div
        className="absolute z-10 text-center"
        style={{
          left: 60,
          right: 60,
          bottom: 72,
          fontFamily: bodyFont,
          fontWeight: 800,
          fontSize: 20,
          lineHeight: 1.2,
          letterSpacing: '0.17em',
          textTransform: 'uppercase',
          textShadow: '0 2px 14px rgba(0,0,0,0.55)',
        }}
      >
        {brand.map((word, index) => (
          <span key={`${word.text}-${index}`} style={{ color: word.accent ? accent : 'rgba(255,255,255,0.92)' }}>
            {`${word.text}${index < brand.length - 1 ? ' ' : ''}`}
          </span>
        ))}
      </div>
    </>
  );
}
