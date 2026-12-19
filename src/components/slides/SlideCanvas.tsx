import { useMemo, useState, type ReactNode } from 'react';
import { useFontsReady } from '../../hooks/useFontsReady';
import { canvasMetricsOf } from '../../lib/canvas';
import { resolveSlideTextLayers } from '../../lib/textLayers';
import { bodyFontStack } from '../../lib/typography';
import type { ProjectSettings, Slide } from '../../types/project';
import { CoverSlide } from './CoverSlide';
import { EditorialSlide } from './EditorialSlide';
import { FeaturedSlide } from './FeaturedSlide';
import { ShowcaseSlide } from './ShowcaseSlide';
import { SlideChrome } from './SlideChrome';
import {
  SlideTextEditingContext,
  type SlideTextEditingValue,
  type SnapGuides,
} from './TextLayer';
import { Top5Slide } from './Top5Slide';

export interface SlideCanvasProps {
  slide: Slide;
  settings: ProjectSettings;
  /** Project name shown in the top-right chrome kicker. */
  projectName?: string;
  /** Zero-based position in the carousel. */
  index: number;
  total: number;
  /** Enables pointer interaction on the arrows and pagination dots (workspace preview only). */
  interactive?: boolean;
  /** Hide arrows and pagination dots (disabled for PNG exports). */
  showNavigation?: boolean;
  /**
   * Surface-level gate for audio: only the live workspace preview passes true,
   * so thumbnails, template previews and the export stage always stay muted.
   */
  allowVideoSound?: boolean;
  /** Enable click-to-select + drag editing of text layers (workspace preview only). */
  textEditing?: boolean;
  selectedLayerId?: string | null;
  onSelectLayer?: (layerId: string | null) => void;
  onMoveLayer?: (layerId: string, x: number, y: number) => void;
  onNavigate?: (index: number) => void;
}

/**
 * The pixel-accurate 1080x1350 (4:5) slide. The same component renders the
 * workspace preview, sidebar thumbnails, template picker previews and hidden
 * export stage, so text overrides are identical in every surface.
 */
export function SlideCanvas({
  slide,
  settings,
  projectName,
  index,
  total,
  interactive = false,
  showNavigation = true,
  allowVideoSound = false,
  textEditing = false,
  selectedLayerId = null,
  onSelectLayer,
  onMoveLayer,
  onNavigate,
}: SlideCanvasProps) {
  // Re-render once the selected headline/body fonts are ready so fitting re-measures.
  useFontsReady(settings.headlineFont, settings.bodyFont);
  const [snapGuides, setSnapGuides] = useState<SnapGuides>({});
  const layers = useMemo(
    () => resolveSlideTextLayers(slide, settings, projectName),
    [slide, settings, projectName],
  );
  const editingEnabled = Boolean(interactive && textEditing);
  const metrics = canvasMetricsOf(settings);
  const videoSound = Boolean(allowVideoSound && slide.videoSound);
  const videoVolume = slide.videoVolume ?? 1;

  let content: ReactNode;
  switch (slide.type) {
    case 'cover':
      content = (
        <CoverSlide
          slide={slide}
          settings={settings}
          layers={layers}
          videoSound={videoSound}
          videoVolume={videoVolume}
        />
      );
      break;
    case 'showcase':
      content = (
        <ShowcaseSlide
          slide={slide}
          settings={settings}
          layers={layers}
          videoSound={videoSound}
          videoVolume={videoVolume}
        />
      );
      break;
    case 'editorial':
      content = (
        <EditorialSlide
          slide={slide}
          settings={settings}
          layers={layers}
          videoSound={videoSound}
          videoVolume={videoVolume}
        />
      );
      break;
    case 'featured':
      content = (
        <FeaturedSlide
          slide={slide}
          settings={settings}
          layers={layers}
          videoSound={videoSound}
          videoVolume={videoVolume}
        />
      );
      break;
    case 'top5':
      content = (
        <Top5Slide
          slide={slide}
          settings={settings}
          layers={layers}
          videoSound={videoSound}
          videoVolume={videoVolume}
        />
      );
      break;
    default:
      content = null;
  }

  const editingValue: SlideTextEditingValue = {
    enabled: editingEnabled,
    selectedLayerId,
    onSelectLayer,
    onMoveLayer,
    setSnapGuides,
  };

  return (
    <SlideTextEditingContext.Provider value={editingValue}>
      <div
        data-slide-canvas={slide.type}
        data-slide-format={metrics.format}
        data-slide-height={metrics.height}
        data-text-editing={editingEnabled ? 'true' : undefined}
        className="relative select-none overflow-hidden text-white"
        style={{
          width: metrics.width,
          height: metrics.height,
          maxWidth: '100%',
          backgroundColor: '#090A10',
          fontFamily: bodyFontStack(settings.bodyFont),
        }}
        onPointerDown={() => {
          if (editingEnabled) onSelectLayer?.(null);
        }}
      >
        {content}
        <SlideChrome
          settings={settings}
          index={index}
          total={total}
          layers={layers}
          interactive={interactive}
          showNavigation={showNavigation}
          onNavigate={onNavigate}
        />

        {/* Snap / alignment guides shown only while dragging a text layer */}
        {editingEnabled && snapGuides.x !== undefined ? (
          <div
            data-snap-guide="x"
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: snapGuides.x - 1,
              top: 0,
              width: 2,
              height: metrics.height,
              zIndex: 90,
              pointerEvents: 'none',
              background: '#38BDF8',
              boxShadow: '0 0 10px rgba(56,189,248,0.85)',
            }}
          />
        ) : null}
        {editingEnabled && snapGuides.y !== undefined ? (
          <div
            data-snap-guide="y"
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: 0,
              top: snapGuides.y - 1,
              width: metrics.width,
              height: 2,
              zIndex: 90,
              pointerEvents: 'none',
              background: '#38BDF8',
              boxShadow: '0 0 10px rgba(56,189,248,0.85)',
            }}
          />
        ) : null}
      </div>
    </SlideTextEditingContext.Provider>
  );
}
