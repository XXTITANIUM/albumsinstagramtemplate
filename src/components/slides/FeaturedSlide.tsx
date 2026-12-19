import { canvasMetricsOf } from '../../lib/canvas';
import { FEATURED_LAYOUT, findTextLayer, type ResolvedTextLayer } from '../../lib/textLayers';
import { bodyFontStack } from '../../lib/typography';
import { withAlpha } from '../../lib/style';
import type { FeaturedSlide as FeaturedSlideModel, ProjectSettings } from '../../types/project';
import { TextLayer } from './TextLayer';
import { CoverPlaceholder, EmptyPhotoBackdrop, FullBleedPhoto, MetadataRow } from './shared';

interface FeaturedSlideProps {
  slide: FeaturedSlideModel;
  settings: ProjectSettings;
  layers: ResolvedTextLayer[];
  videoSound?: boolean;
  videoVolume?: number;
}

/** 4. Featured hero - full-bleed monochrome band photo with bottom info bar + score pills. */
export function FeaturedSlide({
  slide,
  settings,
  layers,
  videoSound = false,
  videoVolume = 1,
}: FeaturedSlideProps) {
  const accent = settings.accentColor;
  const bodyFont = bodyFontStack(settings.bodyFont);
  const backgroundImage = slide.backgroundImage?.trim() || undefined;
  const coverImage = slide.coverImage?.trim() || undefined;
  const artistLayer = findTextLayer(layers, 'artist');
  const titleLayer = findTextLayer(layers, 'title');
  const metadataLayer = findTextLayer(layers, 'metadata');
  const metrics = canvasMetricsOf(settings);
  const coverSize = Math.round(FEATURED_LAYOUT.coverSize * metrics.ratio);
  const coverTop = Math.round(
    metrics.height - FEATURED_LAYOUT.barBottom * metrics.ratio - coverSize,
  );

  return (
    <>
      <div className="absolute inset-0" data-slide-base="" style={{ backgroundColor: '#07080D' }} />

      {backgroundImage ? (
        <FullBleedPhoto
          src={backgroundImage}
          videoSound={videoSound}
          videoVolume={videoVolume}
          videoEdit={slide.videoEdit}
          style={{ filter: 'grayscale(1) contrast(1.08) brightness(0.84)' }}
        />
      ) : (
        <EmptyPhotoBackdrop variant="featured" accentColor={accent} fontFamily={bodyFont} />
      )}

      {/* Dark top wash for the chrome + deep bottom fade for the info bar */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(5,6,11,0.74) 0%, rgba(5,6,11,0.3) 13%, rgba(5,6,11,0.06) 28%, rgba(5,6,11,0.12) 50%, rgba(5,6,11,0.66) 72%, rgba(5,6,11,0.96) 89%, #05060B 100%)',
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(120% 78% at 50% 48%, transparent 42%, rgba(5,6,11,0.5) 100%), radial-gradient(ellipse 55% 38% at 0% 100%, ${withAlpha(accent, 0.14)} 0%, transparent 70%)`,
        }}
      />

      {/* Bottom info bar: cover thumbnail fixed on the left, text layers positioned over the canvas */}
      <div
        className="absolute z-10 overflow-hidden"
        style={{
          left: FEATURED_LAYOUT.sideLeft,
          top: coverTop,
          width: coverSize,
          height: coverSize,
          borderRadius: 8,
          border: '2px solid rgba(255,255,255,0.9)',
          backgroundColor: '#11131C',
          boxShadow: '0 24px 48px rgba(0,0,0,0.6)',
        }}
      >
        {coverImage ? (
          <img
            src={coverImage}
            alt=""
            draggable={false}
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
        ) : (
          <CoverPlaceholder variant="compact" seed={2} fontFamily={bodyFont} />
        )}
      </div>

      {/* Artist, album and metadata as editable text layers */}
      {artistLayer ? (
        <TextLayer
          layer={artistLayer}
          width={FEATURED_LAYOUT.textWidth}
          wrapperStyle={{ zIndex: 20 }}
          style={{
            fontFamily: bodyFont,
            fontWeight: 800,
            letterSpacing: '0.065em',
            textTransform: 'uppercase',
            color: accent,
            overflowWrap: 'break-word',
          }}
        />
      ) : null}

      {titleLayer ? (
        <TextLayer
          layer={titleLayer}
          width={FEATURED_LAYOUT.textWidth}
          wrapperStyle={{ zIndex: 20 }}
          style={{
            fontFamily: bodyFont,
            fontWeight: 800,
            letterSpacing: '-0.025em',
            color: '#FFFFFF',
            overflowWrap: 'break-word',
            textShadow: '0 4px 26px rgba(0,0,0,0.4)',
          }}
        />
      ) : null}

      {metadataLayer ? (
        <TextLayer
          layer={metadataLayer}
          width={FEATURED_LAYOUT.textWidth}
          wrapperStyle={{ zIndex: 20 }}
          style={{ overflowWrap: 'break-word' }}
        >
          <MetadataRow
            genre={slide.genre}
            country={slide.country}
            hype={slide.hype}
            projection={slide.projection}
            fontSize={metadataLayer.fontSize}
            badgeFontSize={Math.max(11, Math.round(metadataLayer.fontSize * 0.84))}
            gap={9}
            fontFamily={bodyFont}
            style={{
              justifyContent:
                metadataLayer.align === 'center'
                  ? 'center'
                  : metadataLayer.align === 'right'
                    ? 'flex-end'
                    : 'flex-start',
            }}
          />
        </TextLayer>
      ) : null}
    </>
  );
}
