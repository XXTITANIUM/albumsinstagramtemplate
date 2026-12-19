import { bodyFontStack } from '../../lib/typography';
import { withAlpha } from '../../lib/style';
import type { FeaturedSlide as FeaturedSlideModel, ProjectSettings } from '../../types/project';
import { CoverPlaceholder, EmptyPhotoBackdrop, FullBleedPhoto, MetadataRow } from './shared';

interface FeaturedSlideProps {
  slide: FeaturedSlideModel;
  settings: ProjectSettings;
  videoSound?: boolean;
  videoVolume?: number;
}

/** 4. Featured hero - full-bleed monochrome band photo with bottom info bar + score pills. */
export function FeaturedSlide({
  slide,
  settings,
  videoSound = false,
  videoVolume = 1,
}: FeaturedSlideProps) {
  const accent = settings.accentColor;
  const bodyFont = bodyFontStack(settings.bodyFont);
  const backgroundImage = slide.backgroundImage?.trim() || undefined;
  const coverImage = slide.coverImage?.trim() || undefined;
  const artist = slide.artist.trim().toUpperCase() || 'ARTIST NAME';
  const title = slide.title.trim() || 'Untitled album';
  const titleFontSize = title.length > 30 ? 38 : title.length > 20 ? 42 : 48;

  return (
    <>
      <div className="absolute inset-0" data-slide-base="" style={{ backgroundColor: '#07080D' }} />

      {backgroundImage ? (
        <FullBleedPhoto
          src={backgroundImage}
          videoSound={videoSound}
          videoVolume={videoVolume}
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

      {/* Bottom info bar */}
      <div
        className="absolute z-10 flex items-end"
        style={{ left: 56, right: 56, bottom: 104, gap: 22 }}
      >
        {/* Cover thumbnail */}
        <div
          className="relative shrink-0 overflow-hidden"
          style={{
            width: 132,
            height: 132,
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

        {/* Artist, album and metadata */}
        <div style={{ flex: 1, minWidth: 0, paddingBottom: 2 }}>
          <div
            style={{
              fontFamily: bodyFont,
              fontWeight: 800,
              fontSize: 28,
              lineHeight: 1.14,
              letterSpacing: '0.065em',
              textTransform: 'uppercase',
              color: accent,
              overflowWrap: 'break-word',
            }}
          >
            {artist}
          </div>
          <div
            style={{
              marginTop: 6,
              fontFamily: bodyFont,
              fontWeight: 800,
              fontSize: titleFontSize,
              lineHeight: 1.06,
              letterSpacing: '-0.025em',
              color: '#FFFFFF',
              overflowWrap: 'break-word',
              textShadow: '0 4px 26px rgba(0,0,0,0.4)',
            }}
          >
            {title}
          </div>
          <MetadataRow
            genre={slide.genre}
            country={slide.country}
            hype={slide.hype}
            projection={slide.projection}
            fontSize={17}
            badgeFontSize={15}
            gap={9}
            fontFamily={bodyFont}
            style={{ marginTop: 14 }}
          />
        </div>
      </div>
    </>
  );
}
