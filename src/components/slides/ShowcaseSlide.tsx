import { canvasMetricsOf } from '../../lib/canvas';
import { SHOWCASE_LAYOUT, findTextLayer, type ResolvedTextLayer } from '../../lib/textLayers';
import { withAlpha } from '../../lib/style';
import { bodyFontStack } from '../../lib/typography';
import type {
  ProjectSettings,
  ShowcaseSlide as ShowcaseSlideModel,
} from '../../types/project';
import { TextLayer } from './TextLayer';
import { CoverPlaceholder, WatermarkLayer } from './shared';

interface ShowcaseSlideProps {
  slide: ShowcaseSlideModel;
  settings: ProjectSettings;
  layers: ResolvedTextLayer[];
  videoSound?: boolean;
  videoVolume?: number;
}

/** 2. Single album showcase — centred square cover with a blurred, dimmed cover watermark. */
export function ShowcaseSlide({
  slide,
  settings,
  layers,
  videoSound = false,
  videoVolume = 1,
}: ShowcaseSlideProps) {
  const accent = settings.accentColor;
  const bodyFont = bodyFontStack(settings.bodyFont);
  const watermarkOpacity = slide.watermarkOpacity ?? 0.16;
  const coverImage = slide.coverImage?.trim() || undefined;
  // Optional custom backdrop overrides the default blurred copy of the same cover.
  const backdropImage = slide.backgroundImage?.trim() || coverImage;
  const titleLayer = findTextLayer(layers, 'title');
  const artistLayer = findTextLayer(layers, 'artist');
  const metrics = canvasMetricsOf(settings);
  const coverSize = Math.round(SHOWCASE_LAYOUT.coverSize * metrics.ratio);
  const coverTop = Math.round(SHOWCASE_LAYOUT.coverTop * metrics.ratio);
  const coverLeft = (metrics.width - coverSize) / 2;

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
        videoEdit={slide.videoEdit}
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
          left: coverLeft,
          top: coverTop,
          width: coverSize,
          height: coverSize,
          borderRadius: 10,
          backgroundColor: '#11131C',
          boxShadow: '0 54px 100px -26px rgba(0,0,0,0.86), 0 26px 50px rgba(0,0,0,0.55)',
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
          style={{ borderRadius: 10, boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.12)' }}
        />
      </div>

      {/* Title + artist billing as editable text layers */}
      {titleLayer ? (
        <TextLayer
          layer={titleLayer}
          width={SHOWCASE_LAYOUT.textWidth}
          wrapperStyle={{ zIndex: 20 }}
          style={{
            fontFamily: bodyFont,
            fontWeight: 800,
            letterSpacing: '-0.022em',
            color: '#FFFFFF',
            overflowWrap: 'break-word',
            textShadow: '0 2px 24px rgba(0,0,0,0.35)',
          }}
        />
      ) : null}

      {artistLayer ? (
        <TextLayer
          layer={artistLayer}
          width={SHOWCASE_LAYOUT.textWidth}
          wrapperStyle={{ zIndex: 20 }}
          style={{
            fontFamily: bodyFont,
            fontWeight: 700,
            letterSpacing: '0.085em',
            color: accent,
            textTransform: 'uppercase',
            overflowWrap: 'break-word',
          }}
        />
      ) : null}
    </>
  );
}
