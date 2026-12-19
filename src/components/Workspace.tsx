import { useElementSize } from '../hooks/useElementSize';
import { canvasMetricsOf } from '../lib/canvas';
import { TEMPLATE_INFO } from '../lib/style';
import { padIndex } from '../lib/utils';
import type { Project } from '../types/project';
import { SlideCanvas } from './slides/SlideCanvas';

interface WorkspaceProps {
  project: Project;
  selectedIndex: number;
  onNavigate: (index: number) => void;
  selectedLayerId: string | null;
  onSelectLayer: (layerId: string | null) => void;
  onMoveLayer: (layerId: string, x: number, y: number) => void;
}

/**
 * Centre workspace: the active slide (1080×1080 square or 1080×1350 vertical) is scaled to fit the available
 * space while remaining responsive (max-width: 100%). Arrows / pagination dots are
 * clickable to move through the deck and text layers can be selected and dragged
 * directly on the canvas with snapping guides.
 */
export function Workspace({
  project,
  selectedIndex,
  onNavigate,
  selectedLayerId,
  onSelectLayer,
  onMoveLayer,
}: WorkspaceProps) {
  const [stageRef, size] = useElementSize<HTMLDivElement>();
  const { slides, settings } = project;
  const metrics = canvasMetricsOf(settings);
  const safeIndex = Math.min(Math.max(0, selectedIndex), slides.length - 1);
  const slide = slides[safeIndex];

  const scale =
    size.width > 0 && size.height > 0
      ? Math.min(
          1,
          Math.max(0.1, (size.width - 88) / metrics.width),
          Math.max(0.1, (size.height - 104) / metrics.height),
        )
      : 0;

  return (
    <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
      <div
        ref={stageRef}
        className="workspace-bg relative flex min-h-0 flex-1 items-center justify-center overflow-hidden"
        aria-label="Live slide preview"
      >
        {/* subtle inner vignette so the canvas pops */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_35%,rgba(5,6,10,0.45)_100%)]" />

        {scale > 0 && slide ? (
          <div
            className="relative shrink-0 animate-fade-in"
            style={{
              width: metrics.width * scale,
              height: metrics.height * scale,
              maxWidth: '100%',
              maxHeight: '100%',
            }}
            data-preview-frame
          >
            <div
              className="absolute left-0 top-0 origin-top-left overflow-hidden rounded-[3px] shadow-canvas"
              style={{
                width: metrics.width,
                height: metrics.height,
                transform: `scale(${scale})`,
              }}
            >
              <SlideCanvas
                slide={slide}
                settings={settings}
                projectName={project.name}
                index={safeIndex}
                total={slides.length}
                interactive
                allowVideoSound
                textEditing
                selectedLayerId={selectedLayerId}
                onSelectLayer={onSelectLayer}
                onMoveLayer={onMoveLayer}
                onNavigate={onNavigate}
              />
            </div>
          </div>
        ) : null}

        <div className="pointer-events-none absolute inset-x-0 bottom-2.5 z-10 flex justify-center px-4">
          <div className="flex max-w-full items-center gap-2 truncate rounded-full border border-white/[0.07] bg-[#0A0C14]/85 px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500 shadow-lg backdrop-blur-md">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent shadow-[0_0_10px_rgb(var(--accent-rgb))]" />
            <span className="whitespace-nowrap text-slate-400">
              Slide {padIndex(safeIndex + 1)} / {padIndex(slides.length)}
            </span>
            <span className="text-slate-700">·</span>
            <span className="truncate">{slide ? TEMPLATE_INFO[slide.type].label : ''}</span>
            <span className="hidden text-slate-700 sm:inline">·</span>
            <span className="hidden whitespace-nowrap sm:inline">{metrics.preset.dimensions} px</span>
            {selectedLayerId ? (
              <>
                <span className="hidden text-slate-700 sm:inline">·</span>
                <span className="hidden whitespace-nowrap text-accent/90 sm:inline">
                  Text selected
                </span>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </main>
  );
}
