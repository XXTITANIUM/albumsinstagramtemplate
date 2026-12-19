import { EDITORIAL_LAYOUT, findTextLayer, type ResolvedTextLayer } from '../../lib/textLayers';
import {
  bodyFontStack,
  headlineFontStack,
  headlineFontWeight,
} from '../../lib/typography';
import { brandWords } from '../../lib/utils';
import type { EditorialSlide as EditorialSlideModel, ProjectSettings } from '../../types/project';
import { TextLayer } from './TextLayer';
import { EmptyPhotoBackdrop, FullBleedPhoto } from './shared';

interface EditorialSlideProps {
  slide: EditorialSlideModel;
  settings: ProjectSettings;
  layers: ResolvedTextLayer[];
  videoSound?: boolean;
  videoVolume?: number;
}

/** 3. Editorial portrait / new release slide with full-bleed photo and footer branding. */
export function EditorialSlide({
  slide,
  settings,
  layers,
  videoSound = false,
  videoVolume = 1,
}: EditorialSlideProps) {
  const accent = settings.accentColor;
  const bodyFont = bodyFontStack(settings.bodyFont);
  const headlineFont = headlineFontStack(settings.headlineFont);
  const headlineWeight = headlineFontWeight(settings.headlineFont);
  const backgroundImage = slide.backgroundImage?.trim() || undefined;
  const dateLayer = findTextLayer(layers, 'date');
  const headlineLayer = findTextLayer(layers, 'headline');
  const footerLayer = findTextLayer(layers, 'footer');
  const footerWords = footerLayer ? brandWords(footerLayer.text) : [];

  return (
    <>
      <div className="absolute inset-0" data-slide-base="" style={{ backgroundColor: '#07080D' }} />

      {backgroundImage ? (
        <FullBleedPhoto src={backgroundImage} videoSound={videoSound} videoVolume={videoVolume} videoEdit={slide.videoEdit} />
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

      {/* Accent bar + date label (editable layers) */}
      {dateLayer ? (
        <>
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: dateLayer.x - (EDITORIAL_LAYOUT.dateBarWidth + EDITORIAL_LAYOUT.dateBarGap),
              top:
                dateLayer.y +
                (dateLayer.fontSize * dateLayer.lineHeight - EDITORIAL_LAYOUT.dateBarWidth * 0.1) / 2,
              display: 'inline-block',
              width: EDITORIAL_LAYOUT.dateBarWidth,
              height: Math.max(4, Math.round(EDITORIAL_LAYOUT.dateBarWidth * 0.1)),
              borderRadius: 999,
              backgroundColor: accent,
              zIndex: 20,
            }}
          />
          <TextLayer
            layer={dateLayer}
            wrapperStyle={{ zIndex: 20 }}
            style={{
              fontFamily: bodyFont,
              fontWeight: 700,
              letterSpacing: '0.145em',
              textTransform: 'uppercase',
              color: accent,
              textShadow: '0 2px 18px rgba(0,0,0,0.55)',
            }}
          />
        </>
      ) : null}

      {/* Massive condensed headline */}
      {headlineLayer ? (
        <TextLayer
          layer={headlineLayer}
          width={EDITORIAL_LAYOUT.textWidth}
          scaleX={EDITORIAL_LAYOUT.horizontalScale}
          wrapperStyle={{ zIndex: 20 }}
          style={{
            fontFamily: headlineFont,
            fontWeight: headlineWeight,
            letterSpacing: `${EDITORIAL_LAYOUT.trackingEm}em`,
            color: '#FFFFFF',
            textTransform: 'uppercase',
            whiteSpace: 'pre',
            textShadow: '0 10px 44px rgba(0,0,0,0.42)',
          }}
        />
      ) : null}

      {/* Centred footer branding with the word ALBUMS highlighted in the accent color */}
      {footerLayer ? (
        <TextLayer
          layer={footerLayer}
          width={EDITORIAL_LAYOUT.footerWidth}
          wrapperStyle={{ zIndex: 20 }}
          style={{
            fontFamily: bodyFont,
            fontWeight: 800,
            letterSpacing: '0.17em',
            textTransform: 'uppercase',
            textShadow: '0 2px 14px rgba(0,0,0,0.55)',
          }}
        >
          {footerWords.map((word, index) => (
            <span
              key={`${word.text}-${index}`}
              style={{ color: word.accent ? accent : 'rgba(255,255,255,0.92)' }}
            >
              {`${word.text}${index < footerWords.length - 1 ? ' ' : ''}`}
            </span>
          ))}
        </TextLayer>
      ) : null}
    </>
  );
}
