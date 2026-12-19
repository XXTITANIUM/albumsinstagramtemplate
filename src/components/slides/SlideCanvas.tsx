import type { ReactNode } from 'react';
import { useFontsReady } from '../../hooks/useFontsReady';
import { bodyFontStack } from '../../lib/typography';
import { CANVAS_HEIGHT, CANVAS_WIDTH, type ProjectSettings, type Slide } from '../../types/project';
import { CoverSlide } from './CoverSlide';
import { EditorialSlide } from './EditorialSlide';
import { FeaturedSlide } from './FeaturedSlide';
import { ShowcaseSlide } from './ShowcaseSlide';
import { SlideChrome } from './SlideChrome';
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
  onNavigate?: (index: number) => void;
}

/**
 * The pixel-accurate 1080×1080 (1:1) slide. The same component renders the workspace
 * preview, sidebar thumbnails, template picker previews and hidden export stage.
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
  onNavigate,
}: SlideCanvasProps) {
  // Re-render once the selected headline/body fonts are ready so fitting re-measures.
  useFontsReady(settings.headlineFont, settings.bodyFont);
  const videoSound = Boolean(allowVideoSound && slide.videoSound);
  const videoVolume = slide.videoVolume ?? 1;

  let content: ReactNode;
  switch (slide.type) {
    case 'cover':
      content = (
        <CoverSlide
          slide={slide}
          settings={settings}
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
          videoSound={videoSound}
          videoVolume={videoVolume}
        />
      );
      break;
    default:
      content = null;
  }

  return (
    <div
      data-slide-canvas={slide.type}
      className="relative select-none overflow-hidden text-white"
      style={{
        width: CANVAS_WIDTH,
        height: CANVAS_HEIGHT,
        maxWidth: '100%',
        backgroundColor: '#090A10',
        fontFamily: bodyFontStack(settings.bodyFont),
      }}
    >
      {content}
      <SlideChrome
        settings={settings}
        projectName={projectName}
        index={index}
        total={total}
        interactive={interactive}
        showNavigation={showNavigation}
        onNavigate={onNavigate}
      />
    </div>
  );
}
