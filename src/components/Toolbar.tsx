import { Disc3, Download, Film, FileJson, FilePlus, FolderOpen, Images, Loader2, Save, Upload, Video } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CANVAS_PRESETS } from '../lib/canvas';
import type { CanvasFormat, VideoFormat } from '../types/project';

export interface ExportProgress {
  kind: 'single' | 'carousel' | 'mp4' | 'carousel-video';
  current: number;
  total: number;
}

interface ToolbarProps {
  projectName: string;
  slideCount: number;
  canvasFormat: CanvasFormat;
  exporting: ExportProgress | null;
  onProjectNameChange: (name: string) => void;
  onCanvasFormatChange: (format: CanvasFormat) => void;
  onNewProject: () => void;
  onExportSlide: () => void;
  onExportVideo: (format: VideoFormat) => void;
  onExportCarousel: () => void;
  onExportCarouselVideo: (format: VideoFormat, durationMs: number) => void;
  onSaveProject: () => void;
  onLoadProject: () => void;
  onCopyJson: () => void;
  onOpenBatchImport: () => void;
}

export function Toolbar({
  projectName,
  slideCount,
  canvasFormat,
  exporting,
  onProjectNameChange,
  onCanvasFormatChange,
  onNewProject,
  onExportSlide,
  onExportVideo,
  onExportCarousel,
  onExportCarouselVideo,
  onSaveProject,
  onLoadProject,
  onCopyJson,
  onOpenBatchImport,
}: ToolbarProps) {
  const [videoFormat, setVideoFormat] = useState<VideoFormat>('mp4');
  const [carouselOpen, setCarouselOpen] = useState(false);
  const [carouselFormat, setCarouselFormat] = useState<VideoFormat>('mp4');
  const [carouselSeconds, setCarouselSeconds] = useState(() => String(Math.max(1, slideCount * 5)));
  const [carouselSecondsEdited, setCarouselSecondsEdited] = useState(false);
  useEffect(() => {
    if (!carouselSecondsEdited) setCarouselSeconds(String(Math.max(1, slideCount * 5)));
  }, [carouselSecondsEdited, slideCount]);
  const singleBusy = exporting?.kind === 'single';
  const mp4Busy = exporting?.kind === 'mp4';
  const carouselBusy = exporting?.kind === 'carousel';
  const carouselVideoBusy = exporting?.kind === 'carousel-video';
  const busy = exporting !== null;
  const presets = [CANVAS_PRESETS.square, CANVAS_PRESETS.vertical];
  const formatLabel = videoFormat === 'webm' ? 'WebM' : 'MP4';
  const carouselFormatLabel = carouselFormat === 'webm' ? 'WebM' : 'MP4';
  const parsedCarouselSeconds = Number(carouselSeconds);
  const carouselSecondsValid =
    Number.isFinite(parsedCarouselSeconds) && parsedCarouselSeconds >= 0.5 && parsedCarouselSeconds <= 300;

  return (
    <header className="relative z-30 flex h-16 shrink-0 items-center gap-2 border-b border-white/[0.06] bg-[#090B12]/95 px-3 backdrop-blur-xl min-[1400px]:gap-3 min-[1400px]:px-4">
      <div className="flex min-w-0 shrink-0 items-center gap-2.5 min-[1400px]:gap-3">
        <div
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] text-white shadow-[0_10px_24px_-10px_rgb(var(--accent-rgb))]"
          style={{
            background:
              'linear-gradient(145deg, rgb(var(--accent-rgb) / 1) 0%, rgb(var(--accent-rgb) / 0.62) 100%)',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.25), 0 10px 24px -10px rgb(var(--accent-rgb))',
          }}
        >
          <Disc3 size={20} strokeWidth={2} />
        </div>
        <div className="leading-none">
          <div className="flex items-center gap-2">
            <span className="whitespace-nowrap text-[13.5px] font-semibold tracking-[-0.01em] text-white">
              Albums Collector
            </span>
            <span className="rounded-md border border-white/10 bg-white/[0.055] px-1.5 py-[3px] text-[8.5px] font-bold uppercase tracking-[0.17em] text-slate-300">
              Studio
            </span>
          </div>
          <div className="mt-1.5 hidden whitespace-nowrap text-[10.5px] font-medium tracking-[0.02em] text-slate-500 min-[1280px]:block">
            Editorial carousel builder
          </div>
        </div>
      </div>

      <div className="mx-1 hidden h-7 w-px shrink-0 bg-white/[0.07] min-[1400px]:block" />

      <div className="flex min-w-0 shrink items-center gap-1.5">
        <input
          aria-label="Project name"
          value={projectName}
          maxLength={80}
          spellCheck={false}
          onChange={(event) => onProjectNameChange(event.target.value)}
          className="w-[96px] min-w-0 shrink truncate rounded-lg border border-transparent bg-transparent px-2 py-1.5 text-[12.5px] font-medium text-slate-300 outline-none transition hover:border-white/[0.07] hover:bg-white/[0.03] focus:border-accent/60 focus:bg-white/[0.04] focus:text-white min-[1400px]:w-[150px] min-[1700px]:w-[180px]"
          placeholder="Untitled project"
        />
        <span className="hidden whitespace-nowrap rounded-full border border-white/[0.06] bg-white/[0.03] px-2 py-0.5 text-[10px] font-semibold tabular-nums text-slate-500 min-[1360px]:inline">
          {slideCount} {slideCount === 1 ? 'slide' : 'slides'}
        </span>
      </div>

      {/* Canvas presets: square feed post vs vertical 4:5 carousel */}
      <div
        className="flex shrink-0 items-center gap-1 rounded-lg border border-white/[0.07] bg-white/[0.025] p-0.5"
        role="group"
        aria-label="Canvas format"
      >
        {presets.map((preset) => {
          const active = canvasFormat === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={active}
              aria-label={`${preset.label} canvas ${preset.dimensions}`}
              title={`${preset.description} · keeps text and overlay positions proportional`}
              data-canvas-preset={preset.id}
              onClick={() => onCanvasFormatChange(preset.id)}
              className={
                active
                  ? 'rounded-md bg-accent/20 px-2 py-1 text-[10px] font-bold uppercase tracking-[0.08em] text-white shadow-[inset_0_0_0_1px_rgb(var(--accent-rgb)/0.5)]'
                  : 'rounded-md px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400 transition hover:bg-white/[0.06] hover:text-slate-200'
              }
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      <div className="flex min-w-0 flex-1" />

      <div className="flex shrink-0 items-center gap-0.5">
        <button
          type="button"
          className="btn btn-ghost btn-sm !px-2.5"
          onClick={onNewProject}
          title="Start a new project"
          aria-label="New project"
        >
          <FilePlus size={14} />
          <span className="hidden min-[1400px]:inline">New</span>
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm !px-2.5"
          onClick={onSaveProject}
          title="Save project as JSON"
          aria-label="Save project as JSON"
        >
          <Save size={14} />
          <span className="hidden min-[1400px]:inline">Save</span>
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm !px-2.5"
          onClick={onLoadProject}
          title="Load project from JSON"
          aria-label="Load project from JSON"
        >
          <FolderOpen size={14} />
          <span className="hidden min-[1400px]:inline">Load</span>
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm !px-2.5"
          onClick={onCopyJson}
          title="Copy project JSON to clipboard"
          aria-label="Copy project JSON"
        >
          <FileJson size={14} />
          <span className="hidden min-[1700px]:inline">Copy JSON</span>
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm !px-2.5"
          onClick={onOpenBatchImport}
          title="Batch import JSON metadata for albums"
          aria-label="Batch import JSON metadata"
        >
          <Upload size={14} />
          <span className="hidden min-[1700px]:inline">Import metadata</span>
        </button>
      </div>

      <div className="mx-0.5 hidden h-7 w-px shrink-0 bg-white/[0.08] min-[1280px]:block" />

      <div className="flex shrink-0 items-center gap-1.5 min-[1400px]:gap-2">
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={onExportCarousel}
          disabled={busy || slideCount === 0}
          title="Export every slide as preset-sized PNGs"
          aria-label="Export carousel"
        >
          {carouselBusy ? <Loader2 size={14} className="animate-spin" /> : <Images size={14} />}
          <span className="hidden min-[1280px]:inline">
            {carouselBusy
              ? `Exporting ${exporting.current}/${exporting.total}`
              : 'Export carousel'}
          </span>
        </button>

        {/* Full carousel video with custom total duration */}
        <div className="relative">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setCarouselOpen((open) => !open)}
            disabled={busy || slideCount === 0}
            aria-expanded={carouselOpen}
            aria-label="Carousel video"
            title="Export the full carousel as one video with a custom total duration"
          >
            {carouselVideoBusy ? <Loader2 size={14} className="animate-spin" /> : <Video size={14} />}
            <span className="hidden min-[1680px]:inline">
              {carouselVideoBusy ? 'Rendering carousel' : 'Carousel video'}
            </span>
          </button>
          {carouselOpen ? (
            <div
              className="absolute right-0 top-[calc(100%+8px)] z-50 w-[278px] rounded-xl border border-white/10 bg-[#0D0F17] p-3.5 shadow-[0_24px_60px_rgba(0,0,0,0.65)]"
              data-carousel-video-panel
            >
              <div className="text-[11px] font-semibold text-slate-200">Carousel video</div>
              <p className="mt-1 text-[10.5px] leading-relaxed text-slate-500">
                One continuous video split evenly across all {slideCount} slide{slideCount === 1 ? '' : 's'}.
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <label className="block min-w-0">
                  <span className="field-label">Total duration</span>
                  <div className="relative mt-1.5">
                    <input
                      type="number"
                      className="field-input !min-h-[34px] w-full !py-1 pr-7 text-center font-bold tabular-nums"
                      aria-label="Carousel video duration"
                      min={0.5}
                      max={300}
                      step={0.5}
                      value={carouselSeconds}
                      onChange={(event) => {
                        setCarouselSecondsEdited(true);
                        setCarouselSeconds(event.target.value);
                      }}
                      style={{ paddingLeft: 8 }}
                    />
                    <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-slate-500">
                      s
                    </span>
                  </div>
                </label>
                <label className="block min-w-0">
                  <span className="field-label">Format</span>
                  <select
                    className="field-input mt-1.5 !min-h-[34px] w-full !py-1"
                    aria-label="Carousel video format"
                    value={carouselFormat}
                    onChange={(event) => setCarouselFormat(event.target.value as VideoFormat)}
                  >
                    <option value="mp4">MP4</option>
                    <option value="webm">WebM</option>
                  </select>
                </label>
              </div>
              {!carouselSecondsValid ? (
                <p className="mt-2 text-[10.5px] text-amber-400">
                  Enter a duration between 0.5 and 300 seconds.
                </p>
              ) : null}
              <div className="mt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setCarouselOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-accent btn-sm"
                  disabled={!carouselSecondsValid}
                  aria-label={`Export carousel ${carouselFormatLabel}`}
                  onClick={() => {
                    if (!carouselSecondsValid) return;
                    setCarouselOpen(false);
                    onExportCarouselVideo(carouselFormat, Math.round(parsedCarouselSeconds * 1000));
                  }}
                >
                  <Film size={13} />
                  Export {carouselFormatLabel}
                </button>
              </div>
            </div>
          ) : null}
        </div>

        <select
          className="field-input !min-h-[32px] !w-[64px] !px-2 !py-1 text-[11px] font-semibold"
          aria-label="Video format"
          title="Format for individual slide video exports"
          value={videoFormat}
          onChange={(event) => setVideoFormat(event.target.value as VideoFormat)}
        >
          <option value="mp4">MP4</option>
          <option value="webm">WebM</option>
        </select>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={() => onExportVideo(videoFormat)}
          disabled={busy || slideCount === 0}
          aria-label={`Export ${formatLabel}`}
          title={`Export the current slide as a ${formatLabel} video (applies video edits and trim)`}
        >
          {mp4Busy ? <Loader2 size={14} className="animate-spin" /> : <Film size={14} />}
          <span className="hidden min-[1400px]:inline">{mp4Busy ? 'Rendering video' : formatLabel}</span>
        </button>
        <button
          type="button"
          className="btn btn-accent btn-sm"
          onClick={onExportSlide}
          disabled={busy || slideCount === 0}
          title="Export the current slide as a PNG at the active canvas preset"
          aria-label="Export slide"
        >
          {singleBusy ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
          <span className="hidden min-[1280px]:inline">{singleBusy ? 'Rendering…' : 'Export slide'}</span>
        </button>
      </div>
    </header>
  );
}
