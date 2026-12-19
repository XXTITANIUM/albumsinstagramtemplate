import type { CSSProperties } from 'react';
import { canvasMetricsOf } from '../../lib/canvas';
import {
  TOP5_LAYOUT,
  findTextLayer,
  type ResolvedTextLayer,
} from '../../lib/textLayers';
import { withAlpha } from '../../lib/style';
import {
  bodyFontStack,
  headlineFontStack,
  headlineFontWeight,
} from '../../lib/typography';
import type { ProjectSettings, Top5Slide as Top5SlideModel } from '../../types/project';
import { TextLayer } from './TextLayer';
import { CoverPlaceholder, MetadataRow, WatermarkLayer } from './shared';

interface Top5SlideProps {
  slide: Top5SlideModel;
  settings: ProjectSettings;
  layers: ResolvedTextLayer[];
  videoSound?: boolean;
  videoVolume?: number;
}

const SINGLE_LINE: CSSProperties = {
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
};

/** 5. Top 5 ranking - five stacked rows over a faint, blurred watermark. */
export function Top5Slide({
  slide,
  settings,
  layers,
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

  // Same row geometry the text-layer resolver uses for defaults.
  const ratio = canvasMetricsOf(settings).ratio;
  const listTop = (heading ? TOP5_LAYOUT.listTopWithHeading : TOP5_LAYOUT.listTopNoHeading) * ratio;
  const rowHeight =
    (heading ? TOP5_LAYOUT.rowHeightWithHeading : TOP5_LAYOUT.rowHeightNoHeading) * ratio;
  const coverSize = TOP5_LAYOUT.coverSize * ratio;
  const coverTopOffset = Math.round((rowHeight - coverSize) / 2);

  const shortlistLayer = findTextLayer(layers, 'shortlist');
  const headingLayer = findTextLayer(layers, 'heading');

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
        videoEdit={slide.videoEdit}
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

      {/* Section eyebrow + heading (editable layers) */}
      {shortlistLayer ? (
        <>
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              left:
                shortlistLayer.x -
                (TOP5_LAYOUT.shortlistBarWidth + TOP5_LAYOUT.shortlistBarGap),
              top:
                shortlistLayer.y +
                (shortlistLayer.fontSize * shortlistLayer.lineHeight -
                  TOP5_LAYOUT.shortlistBarHeight) /
                  2,
              width: TOP5_LAYOUT.shortlistBarWidth,
              height: TOP5_LAYOUT.shortlistBarHeight,
              borderRadius: 999,
              backgroundColor: accent,
              zIndex: 20,
            }}
          />
          <TextLayer
            layer={shortlistLayer}
            width={TOP5_LAYOUT.shortlistWidth}
            wrapperStyle={{ zIndex: 20 }}
            style={{
              fontFamily: bodyFont,
              fontWeight: 800,
              letterSpacing: '0.19em',
              textTransform: 'uppercase',
              color: 'rgba(255,255,255,0.54)',
            }}
          />
        </>
      ) : null}

      {headingLayer ? (
        <TextLayer
          layer={headingLayer}
          width={TOP5_LAYOUT.contentWidth}
          wrapperStyle={{ zIndex: 20 }}
          style={{
            fontFamily: headlineFont,
            fontWeight: headlineWeight,
            letterSpacing: '0.012em',
            textTransform: 'uppercase',
            color: '#FFFFFF',
          }}
        />
      ) : null}

      {/* Row rules and square covers sit behind the editable text layers. */}
      {items.map((item, index) => {
        const rowTop = listTop + index * rowHeight;
        return (
          <div key={`row-visual-${item.id}`}>
            {index < items.length - 1 ? (
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  left: TOP5_LAYOUT.sideLeft,
                  right: TOP5_LAYOUT.sideRight,
                  top: rowTop + rowHeight - 1,
                  height: 1,
                  backgroundColor: 'rgba(255,255,255,0.09)',
                  zIndex: 5,
                }}
              />
            ) : null}
            <div
              style={{
                position: 'absolute',
                left: TOP5_LAYOUT.sideLeft + TOP5_LAYOUT.rankWidth,
                top: rowTop + coverTopOffset,
                width: coverSize,
                height: coverSize,
                overflow: 'hidden',
                borderRadius: 8,
                border: '1px solid rgba(255,255,255,0.16)',
                backgroundColor: '#11131C',
                boxShadow: '0 16px 30px rgba(0,0,0,0.4)',
                zIndex: 10,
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
          </div>
        );
      })}

      {items.map((item, index) => {
        const rankLayer = findTextLayer(layers, `row.${index}.rank`);
        const artistLayer = findTextLayer(layers, `row.${index}.artist`);
        const titleLayer = findTextLayer(layers, `row.${index}.title`);
        const metaLayer = findTextLayer(layers, `row.${index}.meta`);
        return (
          <div key={`row-text-${item.id}`}>
            {rankLayer ? (
              <TextLayer
                layer={rankLayer}
                width={TOP5_LAYOUT.rankWidth}
                wrapperStyle={{ zIndex: 20 }}
                style={{
                  fontFamily: headlineFont,
                  fontWeight: headlineWeight,
                  color: index === 0 ? accent : 'rgba(255,255,255,0.24)',
                }}
              />
            ) : null}

            {artistLayer ? (
              <TextLayer
                layer={artistLayer}
                width={TOP5_LAYOUT.textWidth}
                wrapperStyle={{ zIndex: 20 }}
                style={{
                  fontFamily: bodyFont,
                  fontWeight: 800,
                  letterSpacing: '0.07em',
                  textTransform: 'uppercase',
                  color: accent,
                }}
              >
                <div style={SINGLE_LINE}>{artistLayer.text}</div>
              </TextLayer>
            ) : null}

            {titleLayer ? (
              <TextLayer
                layer={titleLayer}
                width={TOP5_LAYOUT.textWidth}
                wrapperStyle={{ zIndex: 20 }}
                style={{
                  fontFamily: bodyFont,
                  fontWeight: 800,
                  letterSpacing: '-0.022em',
                  color: '#FFFFFF',
                }}
              >
                <div style={SINGLE_LINE}>{titleLayer.text}</div>
              </TextLayer>
            ) : null}

            {metaLayer ? (
              <TextLayer
                layer={metaLayer}
                width={TOP5_LAYOUT.textWidth}
                wrapperStyle={{ zIndex: 20 }}
                style={{ overflowWrap: 'break-word' }}
              >
                <MetadataRow
                  genre={item.genre}
                  country={item.country}
                  hype={item.hype}
                  projection={item.projection}
                  fontSize={metaLayer.fontSize}
                  badgeFontSize={Math.max(10, Math.round(metaLayer.fontSize * 0.82))}
                  gap={7}
                  fontFamily={bodyFont}
                  style={{
                    justifyContent:
                      metaLayer.align === 'center'
                        ? 'center'
                        : metaLayer.align === 'right'
                          ? 'flex-end'
                          : 'flex-start',
                  }}
                />
              </TextLayer>
            ) : null}
          </div>
        );
      })}
    </>
  );
}
