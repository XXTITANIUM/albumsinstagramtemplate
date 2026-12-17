import { useElementSize } from '../../hooks/useElementSize';
import { CANVAS_HEIGHT, CANVAS_WIDTH, type ProjectSettings, type Slide } from '../../types/project';
import { SlideCanvas } from './SlideCanvas';

interface ScaledSlideProps {
  slide: Slide;
  settings: ProjectSettings;
  index: number;
  total: number;
  interactive?: boolean;
  onNavigate?: (index: number) => void;
  className?: string;
}

/**
 * Responsive 4:5 frame that renders the fixed 1080×1350 slide scaled to its width.
 * Used for deck thumbnails, the template picker and the template preview grid.
 */
export function ScaledSlide({
  slide,
  settings,
  index,
  total,
  interactive = false,
  onNavigate,
  className,
}: ScaledSlideProps) {
  const [frameRef, { width }] = useElementSize<HTMLDivElement>();
  const scale = width > 0 ? width / CANVAS_WIDTH : 0;

  return (
    <div
      ref={frameRef}
      className={`relative w-full overflow-hidden bg-ink-900 ${className ?? ''}`}
      style={{ aspectRatio: '4 / 5' }}
    >
      {scale > 0 ? (
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: CANVAS_WIDTH,
            height: CANVAS_HEIGHT,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            pointerEvents: interactive ? 'auto' : 'none',
          }}
        >
          <SlideCanvas
            slide={slide}
            settings={settings}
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
