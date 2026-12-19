import { withAlpha } from '../../lib/style';
import { headlineFontStack, headlineFontWeight } from '../../lib/typography';
import { splitLines } from '../../lib/utils';
import type { CoverSlide as CoverSlideModel, ProjectSettings } from '../../types/project';
import { fitHeadlineFontSize } from './fit';
import { WatermarkLayer } from './shared';

interface CoverSlideProps {
  slide: CoverSlideModel;
  settings: ProjectSettings;
  videoSound?: boolean;
  videoVolume?: number;
}

const TEXT_LEFT = 120;
const TEXT_TOP = 160;
const TEXT_WIDTH = 888;
const TEXT_HEIGHT = 820;
const HORIZONTAL_SCALE = 0.9;

/** 1. Cover / title slide - oversized stacked display headline over a near-black arc backdrop. */
export function CoverSlide({
  slide,
  settings,
  videoSound = false,
  videoVolume = 1,
}: CoverSlideProps) {
  const accent = settings.accentColor;
  const sourceLines = splitLines(slide.headline);
  const lines = (sourceLines.length > 0 ? sourceLines : ['YOUR HEADLINE']).map((line) => line.toUpperCase());
  const watermarkOpacity = slide.watermarkOpacity ?? 0.26;

  const fontSize = fitHeadlineFontSize(lines, {
    maxWidth: TEXT_WIDTH / HORIZONTAL_SCALE,
    maxHeight: TEXT_HEIGHT,
    maxFontSize: 280,
    lineHeight: 0.92,
    trackingEm: -0.012,
    fontFamily: settings.headlineFont,
  });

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
          background: `radial-gradient(ellipse 72% 58% at 102% -2%, ${withAlpha(accent, 0.24)} 0%, rgba(42,48,118,0.18) 36%, transparent 68%)`,
        }}
      />
      <div
        className="absolute rounded-full"
        style={{
          right: -430,
          top: -560,
          width: 1380,
          height: 1380,
          border: '1.5px solid rgba(255,255,255,0.055)',
          background:
            'radial-gradient(circle at 36% 64%, rgba(92,100,210,0.2) 0%, rgba(30,34,82,0.1) 38%, transparent 64%)',
        }}
      />
      <div
        className="absolute rounded-full"
        style={{
          right: -540,
          top: -670,
          width: 1600,
          height: 1600,
          border: '1px solid rgba(255,255,255,0.035)',
        }}
      />
      <div
        className="absolute rounded-full"
        style={{
          left: -430,
          bottom: -620,
          width: 1040,
          height: 1040,
          background: `radial-gradient(circle, ${withAlpha(accent, 0.14)} 0%, transparent 66%)`,
        }}
      />

      {/* Stacked condensed headline, fitted to width and height */}
      <div
        className="absolute z-10"
        style={{ left: TEXT_LEFT, top: TEXT_TOP, width: TEXT_WIDTH, height: TEXT_HEIGHT }}
      >
        <div
          style={{
            width: TEXT_WIDTH / HORIZONTAL_SCALE,
            transform: `scaleX(${HORIZONTAL_SCALE})`,
            transformOrigin: 'top left',
            fontFamily: headlineFontStack(settings.headlineFont),
            fontWeight: headlineFontWeight(settings.headlineFont),
            fontSize,
            lineHeight: 0.92,
            letterSpacing: '-0.012em',
            color: '#FFFFFF',
            textTransform: 'uppercase',
            whiteSpace: 'pre',
          }}
        >
          {lines.map((line, index) => (
            <div key={`${line}-${index}`}>{line}</div>
          ))}
        </div>
      </div>
    </>
  );
}
