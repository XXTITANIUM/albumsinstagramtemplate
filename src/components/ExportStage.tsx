import { forwardRef, useImperativeHandle, useRef } from 'react';
import { renderSlideToPng } from '../lib/export';
import { renderSlideToMp4 } from '../lib/videoExport';
import { CANVAS_HEIGHT, CANVAS_WIDTH, type Project } from '../types/project';
import { SlideCanvas } from './slides/SlideCanvas';

export interface ExportStageHandle {
  /** Render the slide at `index` to a 1080×1080 PNG data URL. */
  renderSlide: (index: number) => Promise<string>;
  /** Record the slide at `index` as a 5-second 1080×1080 MP4 data URL. */
  renderSlideMp4: (index: number) => Promise<string>;
}

interface ExportStageProps {
  project: Project;
}

/**
 * Always-mounted, pixel-accurate 1:1 render of every slide used by html-to-image.
 * It sits off-screen (not `display:none`) so the DOM is laid out, painted and
 * ready whenever an export is requested, regardless of the workspace zoom level.
 */
export const ExportStage = forwardRef<ExportStageHandle, ExportStageProps>(function ExportStage(
  { project },
  ref,
) {
  const nodesRef = useRef(new Map<string, HTMLDivElement>());

  useImperativeHandle(
    ref,
    () => ({
      renderSlide: async (index: number) => {
        const slide = project.slides[index];
        const node = slide ? nodesRef.current.get(slide.id) : undefined;
        if (!slide || !node) throw new Error('This slide is not ready to export yet.');
        return renderSlideToPng(node, project.settings);
      },
      renderSlideMp4: async (index: number) => {
        const slide = project.slides[index];
        const node = slide ? nodesRef.current.get(slide.id) : undefined;
        if (!slide || !node) throw new Error('This slide is not ready to export yet.');
        return renderSlideToMp4(node, slide, project.settings);
      },
    }),
    [project],
  );

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'fixed',
        left: -16000,
        top: 0,
        width: CANVAS_WIDTH,
        zIndex: -1,
        pointerEvents: 'none',
      }}
    >
      {project.slides.map((slide, index) => (
        <div
          key={slide.id}
          ref={(element) => {
            if (element) nodesRef.current.set(slide.id, element);
            else nodesRef.current.delete(slide.id);
          }}
          data-export-slide={index}
          style={{
            width: CANVAS_WIDTH,
            height: CANVAS_HEIGHT,
            overflow: 'hidden',
          }}
        >
          <SlideCanvas
            slide={slide}
            settings={project.settings}
            projectName={project.name}
            index={index}
            total={project.slides.length}
            showNavigation={false}
          />
        </div>
      ))}
    </div>
  );
});
