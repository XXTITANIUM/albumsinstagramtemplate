import { withAlpha } from '../../lib/style';
import { bodyFontStack } from '../../lib/typography';
import type {
  ProjectSettings,
  ShowcaseSlide as ShowcaseSlideModel,
} from '../../types/project';
import { CANVAS_WIDTH } from '../../types/project';
import { CoverPlaceholder, WatermarkLayer } from './shared';

interface ShowcaseSlideProps {
  slide: ShowcaseSlideModel;
  settings: ProjectSettings;
  videoSound?: boolean;
  videoVolume?: number;
}

const COVER_SIZE = 588;
const COVER_LEFT = (CANVAS_WIDTH - COVER_SIZE) / 2;
const COVER_TOP = 184;
const TITLE_TOP = COVER_TOP + COVER_SIZE + 30;

/** 2. Single album showcase — centred square cover with a blurred, dimmed cover watermark. */
export function ShowcaseSlide({
  slide,
  settings,
  videoSound = false,
  videoVolume = 1,
}: ShowcaseSlideProps) {
  const accent = settings.accentColor;
  const bodyFont = bodyFontStack(settings.bodyFont);
  const watermarkOpacity = slide.watermarkOpacity ?? 0.16;
  const title = slide.title.trim() || 'Untitled album';
  const artist = slide.artist.trim().toUpperCase() || 'ARTIST NAME';
  const coverImage = slide.coverImage?.trim() || undefined;
  // Optional custom backdrop overrides the default blurred copy of the same cover.
  const backdropImage = slide.backgroundImage?.trim() || coverImage;

  return (
    <>
      <div className="absolute inset-0" data-slide-base="" style={{ backgroundColor: '#08090F' }} />

      {/* Blurred, oversized version of the cover (or custom backdrop) */}
      <WatermarkLayer
        src={backdropImage}
        opacity={watermarkOpacity}
        blur={44}
        scale={1.34}
        videoSound={videoSound}
        videoVolume={videoVolume}
      />

      {/* Darkening wash keeps the backdrop moody and the foreground cover crisp */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(8,9,15,0.8) 0%, rgba(8,9,15,0.44) 30%, rgba(8,9,15,0.5) 66%, rgba(8,9,15,0.9) 100%)',
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(ellipse 62% 46% at 8% 4%, ${withAlpha(accent, 0.13)} 0%, transparent 68%), radial-gradient(ellipse 56% 40% at 94% 96%, ${withAlpha(accent, 0.1)} 0%, transparent 70%)`,
        }}
      />

      {/* Centred square cover */}
      <div
        className="absolute z-10 overflow-hidden"
        style={{
          left: COVER_LEFT,
          top: COVER_TOP,
          width: COVER_SIZE,
          height: COVER_SIZE,
          borderRadius: 8,
          backgroundColor: '#11131C',
          boxShadow: '0 46px 90px -24px rgba(0,0,0,0.86), 0 22px 44px rgba(0,0,0,0.55)',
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
          <CoverPlaceholder variant="large" seed={1} fontFamily={bodyFont} />
        )}
        <div
          className="pointer-events-none absolute inset-0"
          style={{ borderRadius: 8, boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.12)' }}
        />
      </div>

      {/* Title + artist billing */}
      <div
        className="absolute z-10 flex flex-col items-center text-center"
        style={{ left: 64, right: 64, top: TITLE_TOP }}
      >
        <div
          style={{
            maxWidth: 880,
            fontFamily: bodyFont,
            fontWeight: 800,
            fontSize: 40,
            lineHeight: 1.12,
            letterSpacing: '-0.022em',
            color: '#FFFFFF',
            overflowWrap: 'break-word',
            textShadow: '0 2px 24px rgba(0,0,0,0.35)',
          }}
        >
          {title}
        </div>
        <div
          style={{
            maxWidth: 880,
            marginTop: 14,
            fontFamily: bodyFont,
            fontWeight: 700,
            fontSize: 27,
            lineHeight: 1.22,
            letterSpacing: '0.085em',
            color: accent,
            textTransform: 'uppercase',
            overflowWrap: 'break-word',
          }}
        >
          {artist}
        </div>
      </div>
    </>
  );
}
