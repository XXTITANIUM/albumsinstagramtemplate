import { useElementSize } from '../../hooks/useElementSize';
import { canvasMetricsOf } from '../../lib/canvas';
import type { ProjectSettings, Slide } from '../../types/project';
import { SlideCanvas } from './SlideCanvas';

interface ScaledSlideProps {
  slide: Slide;
  settings: ProjectSettings;
  projectName?: string;
  index: number;
  total: number;
  interactive?: boolean;
  onNavigate?: (index: number) => void;
  className?: string;
}

/**
 * Responsive 4:5 frame that renders the fixed 1080×1350 slide scaled to its width.
 * Uses CSS max-width: 100% with an aspect-ratio box so thumbnails and template
 * previews keep the vertical carousel format at every viewport size.
 * Used for deck thumbnails, the template picker and the template preview grid.
 */
export function ScaledSlide({
  slide,
  settings,
  projectName,
  index,
  total,
  interactive = false,
  onNavigate,
  className,
}: ScaledSlideProps) {
  const [frameRef, { width }] = useElementSize<HTMLDivElement>();
  const metrics = canvasMetricsOf(settings);
  const scale = width > 0 ? width / metrics.width : 0;

  return (
    <div
      ref={frameRef}
      className={`relative w-full max-w-full overflow-hidden bg-ink-900 ${className ?? ''}`}
      style={{ aspectRatio: `${metrics.width} / ${metrics.height}`, maxWidth: '100%' }}
    >
      {scale > 0 ? (
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: metrics.width,
            height: metrics.height,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            pointerEvents: interactive ? 'auto' : 'none',
          }}
        >
          <SlideCanvas
            slide={slide}
            settings={settings}
            projectName={projectName}
            index={index}
            total={total}
            interactive={interactive}
            onNavigate={onNavigate}
          />
        </div>
      ) : null}
    </div>
  );
}
