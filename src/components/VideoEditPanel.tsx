import { Loader2, Music2, RotateCcw, Upload, Video, X } from 'lucide-react';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { isVideoSrc } from '../lib/media';
import { cn } from '../lib/utils';
import {
  MIN_TRIM_GAP,
  VIDEO_LIMITS,
  formatTimecode,
  patchSlideVideoEdit,
  probeVideoDuration,
  resolveTrimRange,
  resolveVideoEdit,
  slideExportDurationSeconds,
  type VideoEditPatch,
} from '../lib/videoEdit';
import {
  VIDEO_FPS_OPTIONS,
  VIDEO_LOOP_MODES,
  VIDEO_SPEEDS,
  type Slide,
  type VideoFitMode,
  type VideoFps,
  type VideoLoopMode,
  type VideoSpeed,
} from '../types/project';
import { NumberField, NumberRangeField, RangeField, Toggle } from './ui/fields';

interface VideoEditPanelProps {
  slide: Slide;
  onChange: (next: Slide) => void;
  onError: (message: string) => void;
}

const MAX_AUDIO_BYTES = 24 * 1024 * 1024;
const AUDIO_ACCEPT =
  'audio/mpeg,audio/mp3,audio/wav,audio/x-wav,audio/mp4,audio/aac,audio/ogg,audio/webm,audio/flac,.mp3,.wav,.m4a,.aac,.ogg,.flac';

const SPEED_LABELS: Record<VideoSpeed, string> = {
  0.5: '0.5x',
  1: '1x',
  1.5: '1.5x',
  2: '2x',
};

const LOOP_LABELS: Record<VideoLoopMode, string> = {
  loop: 'Loop',
  boomerang: 'Boomerang',
  freeze: 'Freeze frame',
};

const FIT_LABELS: Record<VideoFitMode, string> = {
  fill: 'Fill / crop',
  fit: 'Fit',
};

function percent(value: number, min: number, max: number): number {
  if (!Number.isFinite(value) || max <= min) return 0;
  return Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));
}

function durationLabel(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const rounded = Math.round(safe * 100) / 100;
  return `${rounded}s`;
}

function Segmented<T extends string | number>({
  label,
  options,
  value,
  onChange,
  ariaLabelFor,
}: {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (next: T) => void;
  ariaLabelFor: (option: T) => string;
}) {
  return (
    <div>
      <span className="field-label">{label}</span>
      <div
        className="mt-1.5 grid gap-1 rounded-lg border border-white/[0.07] bg-black/20 p-1"
        style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
        role="group"
        aria-label={label}
      >
        {options.map((option) => {
          const active = option === value;
          return (
            <button
              key={String(option)}
              type="button"
              aria-label={ariaLabelFor(option)}
              aria-pressed={active}
              onClick={() => onChange(option)}
              className={cn(
                'flex min-h-[30px] items-center justify-center rounded-md px-1.5 text-[10.5px] font-semibold transition-colors duration-150',
                active
                  ? 'bg-accent/20 text-white shadow-[inset_0_0_0_1px_rgb(var(--accent-rgb)/0.5)]'
                  : 'text-slate-400 hover:bg-white/[0.06] hover:text-slate-200',
              )}
            >
              {String(option)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Per-slide video trimmer and edit controls: timeline with in/out handles,
 * numeric Start/End, live Selected Duration, speed, fit/zoom/pan, fades,
 * loop/boomerang/freeze, FPS and original or custom audio.
 */
export function VideoEditPanel({ slide, onChange, onError }: VideoEditPanelProps) {
  const src = slide.backgroundImage?.trim();
  const video = isVideoSrc(src) ? src : undefined;
  const resolved = useMemo(() => resolveVideoEdit(slide.videoEdit), [slide.videoEdit]);
  const [mediaDuration, setMediaDuration] = useState(0);
  const [probing, setProbing] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!video) {
      setMediaDuration(0);
      setProbing(false);
      return;
    }
    let cancelled = false;
    setMediaDuration(0);
    setProbing(true);
    void probeVideoDuration(video).then((duration) => {
      if (cancelled) return;
      setMediaDuration(duration);
      setProbing(false);
    });
    return () => {
      cancelled = true;
    };
  }, [video]);

  if (!video) {
    return (
      <div
        className="mt-2.5 flex items-start gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-2 text-[10.5px] leading-relaxed text-slate-500"
        data-video-edit-hint
      >
        <Video size={13} className="mt-0.5 shrink-0 text-slate-400" />
        <span>
          Upload or drop an MP4, WebM or MOV clip above to open the{' '}
          <span className="font-semibold text-slate-300">video trimmer &amp; edits</span>: trim, speed,
          framing, fades, loop modes, FPS and custom audio.
        </span>
      </div>
    );
  }

  const patch = (update: VideoEditPatch) => {
    onChange(patchSlideVideoEdit(slide, update));
  };

  const patchSlide = (update: Partial<Slide>) => {
    onChange({ ...slide, ...update } as Slide);
  };

  const range = resolveTrimRange(resolved, mediaDuration);
  const explicitTrim = resolved.trimStart > 0 || resolved.trimEnd !== null;
  const outputDuration = slideExportDurationSeconds(resolved, mediaDuration);
  const minGap = Math.min(MIN_TRIM_GAP, Math.max(0.01, mediaDuration));
  const sound = Boolean(slide.videoSound);
  const volume = slide.videoVolume ?? 1;
  const hasCustomAudio = Boolean(resolved.audioDataUrl);

  const updateTrimStart = (raw: number) => {
    if (!Number.isFinite(raw)) return;
    const maxStart = Math.max(0, mediaDuration - minGap);
    const next = Math.round(Math.min(maxStart, Math.max(0, raw)) * 100) / 100;
    const update: VideoEditPatch = { trimStart: next };
    if (next > range.end - minGap) {
      const end = Math.min(mediaDuration, next + minGap);
      update.trimEnd = end >= mediaDuration - 0.001 ? null : Math.round(end * 100) / 100;
    }
    patch(update);
  };

  const updateTrimEnd = (raw: number) => {
    if (!Number.isFinite(raw)) return;
    const minEnd = Math.min(mediaDuration, range.start + minGap);
    const next = Math.round(Math.min(mediaDuration, Math.max(minEnd, raw)) * 100) / 100;
    patch({ trimEnd: next >= mediaDuration - 0.001 ? null : next });
  };

  const beginHandleDrag = (
    kind: 'start' | 'end',
    event: ReactPointerEvent<HTMLDivElement>,
  ) => {
    if (mediaDuration <= 0) return;
    event.preventDefault();
    event.stopPropagation();
    const track = trackRef.current;
    if (!track) return;
    event.currentTarget.focus();
    const rect = track.getBoundingClientRect();
    const width = rect.width;
    if (width <= 0) return;

    const onMove = (moveEvent: PointerEvent) => {
      const ratio = Math.min(1, Math.max(0, (moveEvent.clientX - rect.left) / width));
      const seconds = ratio * mediaDuration;
      if (kind === 'start') updateTrimStart(seconds);
      else updateTrimEnd(seconds);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const onHandleKeyDown = (kind: 'start' | 'end', event: KeyboardEvent<HTMLDivElement>) => {
    if (mediaDuration <= 0) return;
    const step = event.shiftKey ? 1 : 0.1;
    let delta = 0;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') delta = -step;
    else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') delta = step;
    else if (event.key === 'Home') {
      event.preventDefault();
      if (kind === 'start') updateTrimStart(0);
      else updateTrimEnd(Math.min(mediaDuration, range.start + minGap));
      return;
    } else if (event.key === 'End') {
      event.preventDefault();
      if (kind === 'start') updateTrimStart(Math.max(0, mediaDuration - minGap));
      else updateTrimEnd(mediaDuration);
      return;
    } else {
      return;
    }
    event.preventDefault();
    if (kind === 'start') updateTrimStart(Math.min(range.end - minGap, range.start + delta));
    else updateTrimEnd(Math.max(range.start + minGap, range.end + delta));
  };

  const readAudioFile = (file: File | undefined) => {
    if (!file) return;
    const looksLikeAudio =
      file.type.startsWith('audio/') ||
      /\.(mp3|wav|m4a|aac|ogg|oga|flac|opus|weba)$/i.test(file.name);
    if (!looksLikeAudio) {
      onError('That file is not a supported audio track. Choose an MP3, WAV, M4A, AAC, OGG or FLAC file.');
      return;
    }
    if (file.size > MAX_AUDIO_BYTES) {
      onError('That audio track is larger than 24 MB. Try a shorter or more compressed clip.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      onChange(
        patchSlideVideoEdit(slide, {
          audioDataUrl: reader.result,
          audioName: file.name.slice(0, 140),
        }),
      );
    };
    reader.onerror = () => onError('That audio track could not be read. Please try another file.');
    reader.readAsDataURL(file);
  };

  const resetVideoEdits = () => {
    const { videoEdit: _discard, ...rest } = slide;
    onChange(rest as Slide);
  };

  const startPct = percent(range.start, 0, mediaDuration);
  const endPct = percent(range.end, 0, mediaDuration);
  const hasVideoEdits = Boolean(slide.videoEdit);

  return (
    <div
      className="space-y-4 rounded-xl border border-white/[0.07] bg-white/[0.022] p-3.5"
      data-video-edit-panel
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Music2 size={14} className="text-accent" />
          <span className="text-[12.5px] font-semibold text-slate-100">Video trimmer &amp; edits</span>
        </div>
        <button
          type="button"
          className="rounded-md px-2 py-1 text-[10.5px] font-semibold text-slate-400 transition hover:bg-white/[0.06] hover:text-slate-200 disabled:cursor-not-allowed disabled:opacity-40"
          onClick={resetVideoEdits}
          disabled={!hasVideoEdits}
          title="Clear trim, speed, framing, fades, loop, FPS and custom audio"
        >
          <RotateCcw size={11} className="mr-1 inline" />
          Reset
        </button>
      </div>

      <div className="space-y-3 border-t border-white/[0.06] pt-3.5" data-video-trimmer>
        <div className="flex items-baseline justify-between gap-2">
          <span className="field-label">Trim timeline</span>
          <span className="text-[10.5px] font-semibold tabular-nums text-slate-400">
            {probing
              ? 'Reading clip length…'
              : mediaDuration > 0
                ? `${formatTimecode(range.start)} – ${formatTimecode(range.end)}`
                : 'Clip length unknown'}
          </span>
        </div>

        {mediaDuration > 0 ? (
          <>
            <div className="px-1.5">
              <div
                ref={trackRef}
                className="relative h-9 select-none"
                data-video-trim-track
                onPointerDown={(event) => {
                  // Clicking the track jumps the nearest handle to the pointer.
                  const track = trackRef.current;
                  if (!track) return;
                  const rect = track.getBoundingClientRect();
                  if (rect.width <= 0) return;
                  const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
                  const seconds = ratio * mediaDuration;
                  if (Math.abs(ratio * 100 - startPct) <= Math.abs(ratio * 100 - endPct)) {
                    updateTrimStart(seconds);
                  } else {
                    updateTrimEnd(seconds);
                  }
                }}
              >
                <div className="pointer-events-none absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-white/10" />
                <div
                  className="pointer-events-none absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-accent/70"
                  style={{ left: `${startPct}%`, width: `${Math.max(0, endPct - startPct)}%` }}
                />
                {/* Fade hints at the outer trimmed edges */}
                {resolved.fadeIn > 0 ? (
                  <div
                    className="pointer-events-none absolute top-1/2 h-3 -translate-y-1/2 rounded-l-full bg-gradient-to-r from-black/70 to-transparent"
                    style={{ left: `${startPct}%`, width: `${Math.min(endPct - startPct, (resolved.fadeIn / Math.max(0.001, range.duration)) * (endPct - startPct))}%` }}
                  />
                ) : null}
                {resolved.fadeOut > 0 ? (
                  <div
                    className="pointer-events-none absolute top-1/2 h-3 -translate-y-1/2 rounded-r-full bg-gradient-to-l from-black/70 to-transparent"
                    style={{ right: `${100 - endPct}%`, width: `${Math.min(endPct - startPct, (resolved.fadeOut / Math.max(0.001, range.duration)) * (endPct - startPct))}%` }}
                  />
                ) : null}

                <div
                  role="slider"
                  tabIndex={0}
                  aria-label="Trim start handle"
                  aria-valuemin={0}
                  aria-valuemax={Math.round(mediaDuration * 100) / 100}
                  aria-valuenow={Math.round(range.start * 100) / 100}
                  aria-valuetext={formatTimecode(range.start)}
                  data-trim-handle="start"
                  onPointerDown={(event) => beginHandleDrag('start', event)}
                  onKeyDown={(event) => onHandleKeyDown('start', event)}
                  className="absolute top-1/2 z-10 h-6 w-3.5 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize rounded-md border-2 border-accent bg-white shadow-[0_2px_8px_rgba(0,0,0,0.55)] outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                  style={{ left: `${startPct}%` }}
                >
                  <span className="pointer-events-none absolute left-1/2 top-1/2 h-3 w-[2px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-slate-500" />
                </div>
                <div
                  role="slider"
                  tabIndex={0}
                  aria-label="Trim end handle"
                  aria-valuemin={0}
                  aria-valuemax={Math.round(mediaDuration * 100) / 100}
                  aria-valuenow={Math.round(range.end * 100) / 100}
                  aria-valuetext={formatTimecode(range.end)}
                  data-trim-handle="end"
                  onPointerDown={(event) => beginHandleDrag('end', event)}
                  onKeyDown={(event) => onHandleKeyDown('end', event)}
                  className="absolute top-1/2 z-10 h-6 w-3.5 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize rounded-md border-2 border-accent bg-white shadow-[0_2px_8px_rgba(0,0,0,0.55)] outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                  style={{ left: `${endPct}%` }}
                >
                  <span className="pointer-events-none absolute left-1/2 top-1/2 h-3 w-[2px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-slate-500" />
                </div>
              </div>
              <div className="mt-0.5 flex justify-between text-[9.5px] font-semibold tabular-nums text-slate-600">
                <span>00:00</span>
                <span>{formatTimecode(mediaDuration)}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <NumberField
                label="Start"
                value={range.start}
                min={0}
                max={Math.max(0, range.end - minGap)}
                step={0.1}
                decimals={2}
                unit="s"
                onChange={updateTrimStart}
              />
              <NumberField
                label="End"
                value={range.end}
                min={Math.min(mediaDuration, range.start + minGap)}
                max={mediaDuration}
                step={0.1}
                decimals={2}
                unit="s"
                onChange={updateTrimEnd}
              />
            </div>

            <div
              className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.06] bg-black/20 px-3 py-2"
              data-selected-duration
            >
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
                  Selected Duration
                </div>
                <div
                  className="mt-0.5 text-[15px] font-bold tabular-nums leading-none text-white"
                  data-selected-duration-value
                >
                  {formatTimecode(range.duration)}
                </div>
              </div>
              <div className="text-right text-[10px] leading-relaxed text-slate-500">
                <div className="tabular-nums">{durationLabel(range.duration)} selected</div>
                <div className="tabular-nums" data-export-duration>
                  {durationLabel(outputDuration)} export at {SPEED_LABELS[resolved.speed]}
                </div>
              </div>
            </div>
            {!explicitTrim ? (
              <p className="text-[10px] leading-relaxed text-slate-500" data-default-export-hint>
                Untrimmed clips export a 5-second loop. Drag the trim handles or edit Start / End
                to export the selected range instead.
              </p>
            ) : null}
          </>
        ) : (
          <div className="flex items-center gap-2 rounded-lg border border-white/[0.06] bg-black/20 px-3 py-2.5 text-[11px] text-slate-500">
            {probing ? (
              <Loader2 size={13} className="animate-spin" />
            ) : (
              <Music2 size={13} />
            )}
            {probing
              ? 'Reading this clip’s duration so you can trim it…'
              : 'This clip did not report a finite duration. It will still export its default length.'}
          </div>
        )}
      </div>

      <div className="border-t border-white/[0.06] pt-3.5">
        <Segmented<VideoSpeed>
          label="Speed"
          options={VIDEO_SPEEDS}
          value={resolved.speed}
          onChange={(speed) => patch({ speed })}
          ariaLabelFor={(option) => `Speed ${SPEED_LABELS[option]}`}
        />
      </div>

      <div className="space-y-3 border-t border-white/[0.06] pt-3.5">
        <Toggle
          checked={sound}
          label="Play video with sound"
          description="Unmutes this slide's looping video in the live workspace preview and in video exports. Thumbnails, template previews and PNG exports stay silent."
          onChange={(videoSound) => patchSlide({ videoSound })}
        />
        {sound ? (
          <RangeField
            label="Video volume"
            value={volume}
            min={0}
            max={1}
            step={0.05}
            display={`${Math.round(volume * 100)}%`}
            onChange={(next) => patchSlide({ videoVolume: Math.round(next * 100) / 100 })}
          />
        ) : null}

        <div className="rounded-lg border border-white/[0.06] bg-black/20 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-200">Audio track</span>
            <span className="text-[10px] text-slate-500">
              {hasCustomAudio ? 'Custom replaces original' : 'Original video audio'}
            </span>
          </div>
          <input
            ref={audioInputRef}
            type="file"
            accept={AUDIO_ACCEPT}
            className="sr-only"
            tabIndex={-1}
            aria-label="Upload custom audio track"
            onChange={(event) => {
              readAudioFile(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
          {hasCustomAudio ? (
            <div className="mt-2 flex items-center gap-2 rounded-md border border-accent/25 bg-accent/[0.06] px-2.5 py-2">
              <Music2 size={13} className="shrink-0 text-accent" />
              <span className="min-w-0 flex-1 truncate text-[11px] font-medium text-slate-200">
                {resolved.audioName || 'custom-audio'}
              </span>
              <button
                type="button"
                aria-label="Remove custom audio"
                title="Remove custom audio (back to original video sound)"
                className="rounded-md p-1 text-slate-400 transition hover:bg-red-500/10 hover:text-red-300"
                onClick={() => patch({ audioDataUrl: null, audioName: null })}
              >
                <X size={12} />
              </button>
            </div>
          ) : null}
          <button
            type="button"
            className="btn btn-subtle mt-2.5 w-full !py-1.5 text-[11px]"
            aria-label={hasCustomAudio ? 'Replace custom audio' : 'Upload custom audio'}
            onClick={() => audioInputRef.current?.click()}
          >
            <Upload size={12} />
            {hasCustomAudio ? 'Replace custom audio' : 'Upload custom audio'}
          </button>
          {!sound && !hasCustomAudio ? (
            <p className="mt-2 text-[10px] leading-relaxed text-slate-500">
              Turn on “Play video with sound” to hear the original audio or a custom track in preview
              and video exports.
            </p>
          ) : null}
        </div>
      </div>

      <div className="space-y-3 border-t border-white/[0.06] pt-3.5">
        <Segmented<VideoFitMode>
          label="Framing"
          options={['fill', 'fit'] as const}
          value={resolved.fit}
          onChange={(fit) => patch({ fit })}
          ariaLabelFor={(option) => `Framing ${FIT_LABELS[option]}`}
        />
        <div className="gap-1">
          <div className="mb-2 flex items-center justify-between">
            <span className="field-label">Fit / fill</span>
            <span className="text-[10px] text-slate-500">Fill crops to cover · Fit letterboxes</span>
          </div>
          <RangeField
            label="Crop zoom"
            value={resolved.zoom}
            min={VIDEO_LIMITS.minZoom}
            max={VIDEO_LIMITS.maxZoom}
            step={0.05}
            display={`${Math.round(resolved.zoom * 100)}%`}
            onChange={(zoom) => patch({ zoom: Math.round(zoom * 100) / 100 })}
          />
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <NumberRangeField
            label="Pan X"
            ariaLabel="Pan X"
            value={resolved.panX}
            min={VIDEO_LIMITS.minPan}
            max={VIDEO_LIMITS.maxPan}
            step={1}
            decimals={0}
            unit="%"
            onChange={(panX) => patch({ panX: Math.round(panX) })}
          />
          <NumberRangeField
            label="Pan Y"
            ariaLabel="Pan Y"
            value={resolved.panY}
            min={VIDEO_LIMITS.minPan}
            max={VIDEO_LIMITS.maxPan}
            step={1}
            decimals={0}
            unit="%"
            onChange={(panY) => patch({ panY: Math.round(panY) })}
          />
        </div>
      </div>

      <div className="space-y-3 border-t border-white/[0.06] pt-3.5">
        <div className="grid grid-cols-2 gap-2.5">
          <NumberField
            label="Fade in"
            value={resolved.fadeIn}
            min={0}
            max={VIDEO_LIMITS.maxFade}
            step={0.1}
            decimals={1}
            unit="s"
            onChange={(fadeIn) => patch({ fadeIn: Math.round(fadeIn * 10) / 10 })}
          />
          <NumberField
            label="Fade out"
            value={resolved.fadeOut}
            min={0}
            max={VIDEO_LIMITS.maxFade}
            step={0.1}
            decimals={1}
            unit="s"
            onChange={(fadeOut) => patch({ fadeOut: Math.round(fadeOut * 10) / 10 })}
          />
        </div>
      </div>

      <div className="space-y-3 border-t border-white/[0.06] pt-3.5">
        <Segmented<VideoLoopMode>
          label="Playback mode"
          options={VIDEO_LOOP_MODES}
          value={resolved.loopMode}
          onChange={(loopMode) => patch({ loopMode })}
          ariaLabelFor={(option) => `Playback ${LOOP_LABELS[option]}`}
        />
        <Segmented<VideoFps>
          label="Export frame rate"
          options={VIDEO_FPS_OPTIONS}
          value={resolved.fps}
          onChange={(fps) => patch({ fps })}
          ariaLabelFor={(option) => `FPS ${option}`}
        />
      </div>
    </div>
  );
}
