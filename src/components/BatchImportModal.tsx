import {
  AlertCircle,
  CheckCircle2,
  FileJson,
  FileUp,
  Layers,
  ListPlus,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import {
  parseBatchMetadataJson,
  ProjectValidationError,
} from '../lib/validate';
import { cn } from '../lib/utils';
import type { BatchImportAlbum, BatchImportMode } from '../types/project';
import { Modal } from './ui/Modal';

interface BatchImportModalProps {
  open: boolean;
  hasTop5: boolean;
  onClose: () => void;
  /** Returns true when the albums were applied (so the modal can close). */
  onImport: (albums: BatchImportAlbum[], mode: BatchImportMode) => boolean;
}

const SAMPLE_BATCH = JSON.stringify(
  [
    {
      artist: 'Nora Vale',
      title: 'Amber Dunes',
      genre: 'DREAM POP',
      country: 'USA',
      hype: 'HIGH',
      projection: 93,
    },
    {
      artist: 'The Paper Tides',
      title: 'Blue Hours',
      genre: 'ART ROCK',
      country: 'UK',
      hype: 'MODERATE',
      projection: 84,
    },
    {
      artist: 'Solar Youth',
      title: 'Violet Night',
      genre: 'SYNTH POP',
      country: 'SWEDEN',
      hype: 'HIGH',
      projection: 78,
    },
  ],
  null,
  2,
);

interface ModeOption {
  value: BatchImportMode;
  label: string;
  description: string;
  icon: typeof ListPlus;
}

const MODES: ModeOption[] = [
  {
    value: 'showcases',
    label: 'Single album slides',
    description: 'One centred-cover showcase slide per album.',
    icon: ListPlus,
  },
  {
    value: 'top5',
    label: 'Top 5 slides',
    description: 'Rank albums in groups of five. Extra albums start a new ranking slide.',
    icon: Layers,
  },
  {
    value: 'replace-top5',
    label: 'Replace Top 5',
    description: 'Swap the albums inside your Top 5 slide using the first five entries.',
    icon: RefreshCw,
  },
];

type ParseState =
  | { status: 'empty' }
  | { status: 'error'; message: string }
  | { status: 'ready'; albums: BatchImportAlbum[] };

/** Import album metadata from JSON into new showcase slides or the Top 5 ranking. */
export function BatchImportModal({ open, hasTop5, onClose, onImport }: BatchImportModalProps) {
  const [text, setText] = useState('');
  const [mode, setMode] = useState<BatchImportMode>('showcases');
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const parsed = useMemo<ParseState>(() => {
    if (!text.trim()) return { status: 'empty' };
    try {
      return { status: 'ready', albums: parseBatchMetadataJson(text) };
    } catch (error) {
      return {
        status: 'error',
        message:
          error instanceof ProjectValidationError || error instanceof Error
            ? error.message
            : 'Could not read that JSON.',
      };
    }
  }, [text]);

  const albums = parsed.status === 'ready' ? parsed.albums : [];
  const albumCount = albums.length;

  const effectiveMode: BatchImportMode = mode === 'replace-top5' && !hasTop5 ? 'top5' : mode;

  const modeSummary = (() => {
    if (albumCount === 0) return 'Paste JSON metadata to preview the import.';
    if (effectiveMode === 'showcases') {
      return `Creates ${albumCount} new Single Album ${albumCount === 1 ? 'slide' : 'slides'} at the end of the carousel.`;
    }
    if (effectiveMode === 'top5') {
      const groups = Math.ceil(albumCount / 5);
      return `Creates ${groups} new Top 5 ${groups === 1 ? 'slide' : 'slides'} at the end of the carousel.`;
    }
    return hasTop5
      ? `Replaces the albums in your Top 5 slide with ${Math.min(albumCount, 5)} of ${albumCount} imported ${albumCount === 1 ? 'album' : 'albums'}.`
      : `Creates a Top 5 slide from ${Math.min(albumCount, 5)} imported ${albumCount === 1 ? 'album' : 'albums'}.`;
  })();

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setFileError(null);
    if (file.size > 2 * 1024 * 1024) {
      setFileError('That JSON file is larger than 2 MB. Import smaller batches instead.');
      return;
    }
    try {
      setText(await file.text());
    } catch {
      setFileError('That file could not be read. Please try another JSON file.');
    }
  };

  const handleImport = () => {
    if (parsed.status !== 'ready') return;
    if (onImport(parsed.albums, effectiveMode)) {
      setText('');
      setFileError(null);
      onClose();
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Batch import album metadata"
      subtitle="Paste a JSON array of albums (or upload a .json file) to generate slides in bulk. No images are required — add artwork later in the inspector."
      icon={<FileJson size={19} />}
      widthClass="max-w-[1040px]"
      footer={
        <>
          <span className="mr-auto hidden max-w-[520px] truncate text-[11.5px] text-slate-500 md:block">
            {modeSummary}
          </span>
          <button type="button" className="btn btn-subtle btn-lg" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-accent btn-lg"
            disabled={parsed.status !== 'ready'}
            onClick={handleImport}
          >
            <Upload size={15} />
            {albumCount > 0
              ? `Import ${albumCount} ${albumCount === 1 ? 'album' : 'albums'}`
              : 'Import albums'}
          </button>
        </>
      }
    >
      <div className="grid gap-5 p-6 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)]">
        {/* ---- JSON input ---- */}
        <div className="min-w-0">
          <div className="mb-2 flex items-center justify-between gap-3">
            <span className="field-label">Album metadata (JSON)</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                className="btn btn-ghost !h-7 !rounded-lg !px-2 !text-[11px]"
                onClick={() => {
                  setText(SAMPLE_BATCH);
                  setFileError(null);
                }}
              >
                Insert example
              </button>
              <button
                type="button"
                className="btn btn-subtle !h-7 !rounded-lg !px-2.5 !text-[11px]"
                onClick={() => fileInputRef.current?.click()}
              >
                <FileUp size={12} />
                Upload .json
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="sr-only"
                tabIndex={-1}
                onChange={(event) => {
                  void handleFile(event.target.files?.[0]);
                  event.target.value = '';
                }}
              />
            </div>
          </div>

          <div className="relative">
            <textarea
              aria-label="Album metadata JSON"
              value={text}
              spellCheck={false}
              placeholder={SAMPLE_BATCH}
              onChange={(event) => {
                setText(event.target.value);
                setFileError(null);
              }}
              className={cn(
                'field-input studio-scroll block h-[318px] w-full resize-none !rounded-xl !px-3.5 !py-3 font-mono !text-[11.5px] !leading-[1.65]',
                parsed.status === 'error' && '!border-red-400/60',
              )}
            />
          </div>

          <div className="mt-2.5 min-h-[42px]">
            {fileError ? (
              <p className="flex items-start gap-2 text-[11.5px] leading-relaxed text-red-300">
                <AlertCircle size={14} className="mt-0.5 shrink-0" />
                {fileError}
              </p>
            ) : parsed.status === 'error' ? (
              <p role="alert" className="flex items-start gap-2 text-[11.5px] leading-relaxed text-red-300">
                <AlertCircle size={14} className="mt-0.5 shrink-0" />
                {parsed.message}
              </p>
            ) : parsed.status === 'ready' ? (
              <p className="flex items-start gap-2 text-[11.5px] leading-relaxed text-emerald-300">
                <CheckCircle2 size={14} className="mt-0.5 shrink-0" />
                Valid metadata: {albumCount} {albumCount === 1 ? 'album' : 'albums'} found.
              </p>
            ) : (
              <p className="text-[11.5px] leading-relaxed text-slate-500">
                Each album needs <code className="text-slate-400">artist</code> and{' '}
                <code className="text-slate-400">title</code>. Optional fields:{' '}
                <code className="text-slate-400">coverImage</code>,{' '}
                <code className="text-slate-400">genre</code>,{' '}
                <code className="text-slate-400">country</code>,{' '}
                <code className="text-slate-400">hype</code> (VERY LOW · LOW · MODERATE · HIGH) and{' '}
                <code className="text-slate-400">projection</code> (1–100).
              </p>
            )}
          </div>
        </div>

        {/* ---- Mode + preview ---- */}
        <div className="min-w-0">
          <div className="field-label mb-2">How should these albums be imported?</div>
          <div role="radiogroup" aria-label="Import mode" className="space-y-2">
            {MODES.map((option) => {
              const Icon = option.icon;
              const active = mode === option.value;
              const disabled = option.value === 'replace-top5' && !hasTop5;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setMode(option.value)}
                  className={cn(
                    'flex w-full items-start gap-3 rounded-xl border px-3 py-2.5 text-left transition-all duration-150',
                    active
                      ? 'border-accent/60 bg-accent/[0.09]'
                      : 'border-white/[0.07] bg-white/[0.022] hover:border-white/[0.15] hover:bg-white/[0.04]',
                  )}
                >
                  <span
                    className={cn(
                      'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition',
                      active
                        ? 'border-accent/50 bg-accent/20 text-white'
                        : 'border-white/[0.07] bg-white/[0.035] text-slate-400',
                    )}
                  >
                    <Icon size={15} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="text-[12.5px] font-semibold text-slate-100">
                        {option.label}
                      </span>
                      {option.value === 'replace-top5' ? (
                        <span className="rounded-md border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] text-slate-500">
                          {hasTop5 ? 'Updates slide' : 'Creates slide'}
                        </span>
                      ) : null}
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-relaxed text-slate-500">
                      {disabled
                        ? 'No Top 5 slide in this project yet — a new ranking slide will be created.'
                        : option.description}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-4 overflow-hidden rounded-xl border border-white/[0.07] bg-white/[0.022]">
            <div className="flex items-center justify-between border-b border-white/[0.06] px-3.5 py-2.5">
              <span className="field-label">Preview</span>
              <span className="text-[10.5px] tabular-nums text-slate-500">
                {albumCount > 0 ? `${Math.min(albumCount, 6)} of ${albumCount}` : 'Waiting for JSON'}
              </span>
            </div>
            <div className="studio-scroll max-h-[186px] overflow-y-auto">
              {albums.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-1.5 px-4 py-8 text-center">
                  <FileJson size={22} className="text-slate-700" />
                  <p className="text-[11.5px] text-slate-500">
                    Parsed albums will appear here before you import.
                  </p>
                </div>
              ) : (
                albums.slice(0, 6).map((album, index) => (
                  <div
                    key={`${album.artist}-${album.title}-${index}`}
                    className="flex items-center gap-2.5 border-b border-white/[0.045] px-3.5 py-2 last:border-b-0"
                  >
                    <span className="w-5 shrink-0 text-center font-display text-[17px] leading-none text-slate-600">
                      {index + 1}
                    </span>
                    <span className="relative block h-8 w-8 shrink-0 overflow-hidden rounded-md border border-white/10 bg-ink-800">
                      {album.coverImage ? (
                        <img src={album.coverImage} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <span className="flex h-full w-full items-center justify-center text-[9px] font-bold text-slate-600">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12px] font-semibold text-slate-100">
                        {album.title}
                      </span>
                      <span className="block truncate text-[10px] font-semibold uppercase tracking-[0.07em] text-slate-500">
                        {album.artist}
                      </span>
                    </span>
                    <span className="shrink-0 text-right text-[10px] font-medium uppercase tracking-[0.05em] text-slate-500">
                      {album.hype ?? 'MODERATE'} · {album.projection ?? 50}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
