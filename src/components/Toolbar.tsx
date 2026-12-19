import { Disc3, Download, Film, FileJson, FilePlus, FolderOpen, Images, Loader2, Save } from 'lucide-react';

export interface ExportProgress {
  kind: 'single' | 'carousel' | 'mp4';
  current: number;
  total: number;
}

interface ToolbarProps {
  projectName: string;
  slideCount: number;
  exporting: ExportProgress | null;
  onProjectNameChange: (name: string) => void;
  onNewProject: () => void;
  onExportSlide: () => void;
  onExportMp4: () => void;
  onExportCarousel: () => void;
  onSaveProject: () => void;
  onLoadProject: () => void;
  onCopyJson: () => void;
  onOpenBatchImport: () => void;
}

const LABEL_VISIBLE = 'hidden min-[1320px]:inline';

export function Toolbar({
  projectName,
  slideCount,
  exporting,
  onProjectNameChange,
  onNewProject,
  onExportSlide,
  onExportMp4,
  onExportCarousel,
  onSaveProject,
  onLoadProject,
  onCopyJson,
  onOpenBatchImport,
}: ToolbarProps) {
  const singleBusy = exporting?.kind === 'single';
  const mp4Busy = exporting?.kind === 'mp4';
  const carouselBusy = exporting?.kind === 'carousel';
  const busy = exporting !== null;

  return (
    <header className="relative z-30 flex h-16 shrink-0 items-center gap-3 border-b border-white/[0.06] bg-[#090B12]/95 px-4 backdrop-blur-xl">
      <div className="flex min-w-0 shrink-0 items-center gap-3">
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
          <div className="mt-1.5 whitespace-nowrap text-[10.5px] font-medium tracking-[0.02em] text-slate-500">
            Editorial carousel builder
          </div>
        </div>
      </div>

      <div className="mx-1 hidden h-7 w-px bg-white/[0.07] xl:block" />

      <div className="flex min-w-0 items-center gap-1.5">
        <input
          aria-label="Project name"
          value={projectName}
          maxLength={80}
          spellCheck={false}
          onChange={(event) => onProjectNameChange(event.target.value)}
          className="w-[118px] truncate rounded-lg border border-transparent bg-transparent px-2 py-1.5 text-[12.5px] font-medium text-slate-300 outline-none transition hover:border-white/[0.07] hover:bg-white/[0.03] focus:border-accent/60 focus:bg-white/[0.04] focus:text-white xl:w-[170px]"
          placeholder="Untitled project"
        />
        <span className="hidden whitespace-nowrap rounded-full border border-white/[0.06] bg-white/[0.03] px-2 py-0.5 text-[10px] font-semibold tabular-nums text-slate-500 sm:inline">
          {slideCount} {slideCount === 1 ? 'slide' : 'slides'}
        </span>
      </div>

      <div className="flex-1" />

      <div className="flex shrink-0 items-center gap-0.5">
        <button
          type="button"
          className="btn btn-ghost btn-sm !px-2.5"
          onClick={onNewProject}
          title="Start a new project"
          aria-label="New project"
        >
          <FilePlus size={14} />
          <span className={LABEL_VISIBLE}>New</span>
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm !px-2.5"
          onClick={onSaveProject}
          title="Save project as JSON"
          aria-label="Save project as JSON"
        >
          <Save size={14} />
          <span className={LABEL_VISIBLE}>Save</span>
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm !px-2.5"
          onClick={onLoadProject}
          title="Load project from JSON"
          aria-label="Load project from JSON"
        >
          <FolderOpen size={14} />
          <span className={LABEL_VISIBLE}>Load</span>
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm !px-2.5"
          onClick={onCopyJson}
          title="Copy project JSON to clipboard"
          aria-label="Copy project JSON"
        >
          <FileJson size={14} />
          <span className={LABEL_VISIBLE}>Copy JSON</span>
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm !px-2.5"
          onClick={onOpenBatchImport}
          title="Batch import JSON metadata for albums"
          aria-label="Batch import JSON metadata"
        >
          <FileJson size={14} />
          <span className={LABEL_VISIBLE}>Import metadata</span>
        </button>
      </div>

      <div className="mx-1.5 h-7 w-px shrink-0 bg-white/[0.08]" />

      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={onExportCarousel}
          disabled={busy || slideCount === 0}
          title="Export every slide as 1080×1080 PNGs"
        >
          {carouselBusy ? <Loader2 size={14} className="animate-spin" /> : <Images size={14} />}
          <span>
            {carouselBusy
              ? `Exporting ${exporting.current}/${exporting.total}`
              : 'Export carousel'}
          </span>
        </button>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={onExportMp4}
          disabled={busy || slideCount === 0}
          aria-label="Export MP4"
          title="Export the current slide as a 5-second 1080×1080 MP4 video"
        >
          {mp4Busy ? <Loader2 size={14} className="animate-spin" /> : <Film size={14} />}
          <span className={LABEL_VISIBLE}>{mp4Busy ? 'Rendering video' : 'MP4'}</span>
        </button>
        <button
          type="button"
          className="btn btn-accent btn-sm"
          onClick={onExportSlide}
          disabled={busy || slideCount === 0}
          title="Export the current slide as a 1080×1080 PNG"
        >
          {singleBusy ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
          <span>{singleBusy ? 'Rendering…' : 'Export slide'}</span>
        </button>
      </div>
    </header>
  );
}
