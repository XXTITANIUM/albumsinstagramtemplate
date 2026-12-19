import { withAlpha } from '../../lib/style';
import {
  bodyFontStack,
  headlineFontStack,
  headlineFontWeight,
} from '../../lib/typography';
import { padIndex } from '../../lib/utils';
import type { ProjectSettings, Top5Slide as Top5SlideModel } from '../../types/project';
import { CoverPlaceholder, MetadataRow, WatermarkLayer } from './shared';

interface Top5SlideProps {
  slide: Top5SlideModel;
  settings: ProjectSettings;
  videoSound?: boolean;
  videoVolume?: number;
}

/** 5. Top 5 compact ranking - five stacked rows over a faint, blurred watermark. */
export function Top5Slide({
  slide,
  settings,
  videoSound = false,
  videoVolume = 1,
}: Top5SlideProps) {
  const accent = settings.accentColor;
  const bodyFont = bodyFontStack(settings.bodyFont);
  const headlineFont = headlineFontStack(settings.headlineFont);
  const headlineWeight = headlineFontWeight(settings.headlineFont);
  const items = slide.items.slice(0, 5);
  const heading = (slide.heading ?? '').trim();
  const watermarkOpacity = slide.watermarkOpacity ?? 0.12;
  const backdropImage =
    slide.backgroundImage?.trim() || slide.items[0]?.coverImage?.trim() || undefined;

  // Square 1080×1080 canvas: five rows must clear the chromeless footer dots.
  // Leave a clear gutter for the vertically centred chrome arrows on both sides.
  const listTop = heading ? 240 : 144;
  const rowHeight = heading ? 148 : 164;
  const sideLeft = 110;
  const sideRight = 70;

  return (
    <>
      <div className="absolute inset-0" data-slide-base="" style={{ backgroundColor: '#090A10' }} />

      <WatermarkLayer
        src={backdropImage}
        opacity={watermarkOpacity}
        blur={46}
        scale={1.36}
        videoSound={videoSound}
        videoVolume={videoVolume}
      />

      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(9,10,16,0.68) 0%, rgba(9,10,16,0.46) 42%, rgba(9,10,16,0.84) 100%)',
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(ellipse 58% 42% at 4% 0%, ${withAlpha(accent, 0.17)} 0%, transparent 68%), radial-gradient(ellipse 52% 38% at 100% 100%, ${withAlpha(accent, 0.12)} 0%, transparent 70%)`,
        }}
      />

      {heading ? (
        <div className="absolute z-10" style={{ left: sideLeft, right: sideRight, top: 130 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <span
              style={{
                display: 'inline-block',
                width: 42,
                height: 4,
                borderRadius: 999,
                backgroundColor: accent,
              }}
            />
            <span
              style={{
                fontFamily: bodyFont,
                fontWeight: 800,
                fontSize: 18,
                lineHeight: 1.2,
                letterSpacing: '0.19em',
                textTransform: 'uppercase',
                color: 'rgba(255,255,255,0.54)',
              }}
            >
              THE SHORTLIST · {items.length} {items.length === 1 ? 'ALBUM' : 'ALBUMS'}
            </span>
          </div>
          <div
            style={{
              marginTop: 8,
              fontFamily: headlineFont,
              fontWeight: headlineWeight,
              fontSize: 64,
              lineHeight: 1,
              letterSpacing: '0.012em',
              textTransform: 'uppercase',
              color: '#FFFFFF',
            }}
          >
            {heading}
          </div>
        </div>
      ) : null}

      <div className="absolute z-10" style={{ left: sideLeft, right: sideRight, top: listTop }}>
        {items.map((item, index) => (
          <div
            key={item.id}
            style={{
              height: rowHeight,
              display: 'flex',
              alignItems: 'center',
              borderBottom: index < items.length - 1 ? '1px solid rgba(255,255,255,0.09)' : 'none',
            }}
          >
            <div
              style={{
                width: 68,
                flexShrink: 0,
                fontFamily: headlineFont,
                fontWeight: headlineWeight,
                fontSize: 48,
                lineHeight: 1,
                color: index === 0 ? accent : 'rgba(255,255,255,0.24)',
              }}
            >
              {padIndex(index + 1)}
            </div>

            <div
              style={{
                width: 98,
                height: 98,
                flexShrink: 0,
                position: 'relative',
                overflow: 'hidden',
                borderRadius: 8,
                border: '1px solid rgba(255,255,255,0.16)',
                backgroundColor: '#11131C',
                boxShadow: '0 16px 30px rgba(0,0,0,0.4)',
              }}
            >
              {item.coverImage?.trim() ? (
                <img
                  src={item.coverImage}
                  alt=""
                  draggable={false}
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              ) : (
                <CoverPlaceholder variant="compact" seed={index + 3} fontFamily={bodyFont} />
              )}
            </div>

            <div style={{ flex: 1, minWidth: 0, marginLeft: 20 }}>
              <div
                style={{
                  fontFamily: bodyFont,
                  fontWeight: 800,
                  fontSize: 23,
                  lineHeight: 1.16,
                  letterSpacing: '0.07em',
                  textTransform: 'uppercase',
                  color: accent,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {item.artist.trim().toUpperCase() || 'ARTIST NAME'}
              </div>
              <div
                style={{
                  marginTop: 3,
                  fontFamily: bodyFont,
                  fontWeight: 800,
                  fontSize: 31,
                  lineHeight: 1.16,
                  letterSpacing: '-0.022em',
                  color: '#FFFFFF',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {item.title.trim() || 'Album title'}
              </div>
              <MetadataRow
                genre={item.genre}
                country={item.country}
                hype={item.hype}
                projection={item.projection}
                fontSize={16}
                badgeFontSize={14}
                gap={7}
                fontFamily={bodyFont}
                style={{ marginTop: 9 }}
              />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
