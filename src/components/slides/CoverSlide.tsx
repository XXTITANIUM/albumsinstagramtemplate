import { COVER_LAYOUT, findTextLayer, type ResolvedTextLayer } from '../../lib/textLayers';
import { withAlpha } from '../../lib/style';
import { headlineFontStack, headlineFontWeight } from '../../lib/typography';
import type { CoverSlide as CoverSlideModel, ProjectSettings } from '../../types/project';
import { TextLayer } from './TextLayer';
import { WatermarkLayer } from './shared';

interface CoverSlideProps {
  slide: CoverSlideModel;
  settings: ProjectSettings;
  layers: ResolvedTextLayer[];
  videoSound?: boolean;
  videoVolume?: number;
}

/** 1. Cover / title slide - oversized stacked display headline over a dark purple glow backdrop. */
export function CoverSlide({
  slide,
  settings,
  layers,
  videoSound = false,
  videoVolume = 1,
}: CoverSlideProps) {
  const accent = settings.accentColor;
  const watermarkOpacity = slide.watermarkOpacity ?? 0.26;
  const headline = findTextLayer(layers, 'headline');

  return (
    <>
      <div className="absolute inset-0" data-slide-base="" style={{ backgroundColor: '#07080D' }} />

      {slide.backgroundImage && watermarkOpacity > 0 ? (
        <>
          <WatermarkLayer
            src={slide.backgroundImage}
            opacity={watermarkOpacity}
            blur={10}
            scale={1.08}
            videoSound={videoSound}
            videoVolume={videoVolume}
            videoEdit={slide.videoEdit}
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(7,8,13,0.72) 0%, rgba(7,8,13,0.42) 45%, rgba(7,8,13,0.84) 100%)',
            }}
          />
        </>
      ) : null}

      {/* Soft purple/blue arc glow anchored in the top-right corner */}
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(ellipse 76% 56% at 102% -2%, ${withAlpha(accent, 0.3)} 0%, rgba(42,48,118,0.22) 38%, transparent 70%)`,
        }}
      />
      <div
        className="absolute rounded-full"
        style={{
          right: -420,
          top: -470,
          width: 1420,
          height: 1420,
          border: '1.5px solid rgba(255,255,255,0.055)',
          background:
            'radial-gradient(circle at 36% 64%, rgba(92,100,210,0.22) 0%, rgba(30,34,82,0.12) 38%, transparent 64%)',
        }}
      />
      <div
        className="absolute rounded-full"
        style={{
          right: -540,
          top: -600,
          width: 1660,
          height: 1660,
          border: '1px solid rgba(255,255,255,0.035)',
        }}
      />
      <div
        className="absolute rounded-full"
        style={{
          left: -430,
          bottom: -600,
          width: 1080,
          height: 1080,
          background: `radial-gradient(circle, ${withAlpha(accent, 0.16)} 0%, transparent 66%)`,
        }}
      />

      {/* Stacked condensed headline, fitted to width and height (editable layer) */}
      {headline ? (
        <TextLayer
          layer={headline}
          width={COVER_LAYOUT.textWidth}
          scaleX={COVER_LAYOUT.horizontalScale}
          wrapperStyle={{ zIndex: 20 }}
          style={{
            fontFamily: headlineFontStack(settings.headlineFont),
            fontWeight: headlineFontWeight(settings.headlineFont),
            letterSpacing: `${COVER_LAYOUT.trackingEm}em`,
            color: '#FFFFFF',
            textTransform: 'uppercase',
            whiteSpace: 'pre',
            textShadow: '0 12px 46px rgba(0, 0, 0, 0.42)',
          }}
        />
      ) : null}
    </>
  );
}
