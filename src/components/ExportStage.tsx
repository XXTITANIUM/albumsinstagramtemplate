import { forwardRef, useImperativeHandle, useRef } from 'react';
import { canvasMetricsOf } from '../lib/canvas';
import { renderSlideToPng } from '../lib/export';
import {
  renderCarouselToVideo,
  renderSlideToMp4,
  renderSlideToVideo,
} from '../lib/videoExport';
import type { CanvasFormat, Project, VideoFormat } from '../types/project';
import { SlideCanvas } from './slides/SlideCanvas';

export interface SlideVideoRenderOptions {
  format?: VideoFormat;
  durationMs?: number;
}

export interface ExportStageHandle {
  /** Render the slide at `index` to a preset-sized PNG data URL. */
  renderSlide: (index: number) => Promise<string>;
  /** Record the slide at `index` as a 5-second (or edited) MP4 data URL. */
  renderSlideMp4: (index: number) => Promise<string>;
  /** Record one slide as an MP4 or WebM, honouring its video edits. */
  renderSlideVideo: (index: number, options?: SlideVideoRenderOptions) => Promise<string>;
  /** Record every slide as one continuous carousel video with a custom duration. */
  renderCarouselVideo: (options: {
    format?: VideoFormat;
    durationMs: number;
  }) => Promise<string>;
  /** Canvas dimensions currently rendered by the stage. */
  getDimensions: () => { width: number; height: number; format: CanvasFormat };
}

interface ExportStageProps {
  project: Project;
}

/**
 * Always-mounted, pixel-accurate render of every slide at the active canvas
 * preset (1080×1080 square or 1080×1350 vertical) used by PNG and video export.
 * It sits off-screen (not `display:none`) so the DOM is laid out, painted and
 * ready whenever an export is requested, regardless of the workspace zoom level.
 */
export const ExportStage = forwardRef<ExportStageHandle, ExportStageProps>(function ExportStage(
  { project },
  ref,
) {
  const nodesRef = useRef(new Map<string, HTMLDivElement>());
  const metrics = canvasMetricsOf(project.settings);

  useImperativeHandle(
    ref,
    () => ({
      renderSlide: async (index: number) => {
        const slide = project.slides[index];
        const node = slide ? nodesRef.current.get(slide.id) : undefined;
        if (!slide || !node) throw new Error('This slide is not ready to export yet.');
        return renderSlideToPng(node, project.settings, project.settings.canvasFormat);
      },
      renderSlideMp4: async (index: number) => {
        const slide = project.slides[index];
        const node = slide ? nodesRef.current.get(slide.id) : undefined;
        if (!slide || !node) throw new Error('This slide is not ready to export yet.');
        return renderSlideToMp4(node, slide, project.settings);
      },
      renderSlideVideo: async (index: number, options: SlideVideoRenderOptions = {}) => {
        const slide = project.slides[index];
        const node = slide ? nodesRef.current.get(slide.id) : undefined;
        if (!slide || !node) throw new Error('This slide is not ready to export yet.');
        return renderSlideToVideo(node, slide, project.settings, {
          format: options.format ?? 'mp4',
          durationMs: options.durationMs,
        });
      },
      renderCarouselVideo: async (options) => {
        const entries = project.slides.map((slide) => {
          const node = nodesRef.current.get(slide.id);
          if (!node) throw new Error('This slide is not ready to export yet.');
          return { node, slide };
        });
        return renderCarouselToVideo(entries, project.settings, {
          format: options.format ?? 'mp4',
          durationMs: options.durationMs,
        });
      },
      getDimensions: () => ({
        width: metrics.width,
        height: metrics.height,
        format: metrics.format,
      }),
    }),
    [metrics.format, metrics.height, metrics.width, project],
  );

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'fixed',
        left: -16000,
        top: 0,
        width: metrics.width,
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
            width: metrics.width,
            height: metrics.height,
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
