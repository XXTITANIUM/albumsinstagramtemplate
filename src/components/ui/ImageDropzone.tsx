import { ImagePlus, RefreshCw } from 'lucide-react';
import { useId, useRef, useState, type DragEvent, type KeyboardEvent } from 'react';
import { isVideoSrc, VIDEO_ACCEPT, VIDEO_EXTENSIONS, videoMimeForFile } from '../../lib/media';
import { cn } from '../../lib/utils';

interface ImageDropzoneProps {
  value?: string;
  onChange: (next: string | undefined) => void;
  title: string;
  description?: string;
  variant?: 'square' | 'wide';
  /** Accept MP4 / WEBM / OGG videos in addition to images. */
  allowVideo?: boolean;
  onError?: (message: string) => void;
}

const MAX_IMAGE_BYTES = 25 * 1024 * 1024;
const MAX_VIDEO_BYTES = 80 * 1024 * 1024;
const IMAGE_ACCEPT = 'image/png,image/jpeg,image/webp,image/gif,image/avif,image/svg+xml';

/**
 * Image uploader with click-to-browse and drag-and-drop. Files become data URLs,
 * so user photos work in previews and PNG exports without any server.
 */
export function ImageDropzone({
  value,
  onChange,
  title,
  description = 'PNG, JPG, WEBP or SVG · up to 25 MB',
  variant = 'square',
  allowVideo = false,
  onError,
}: ImageDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const [dragging, setDragging] = useState(false);
  const valueIsVideo = isVideoSrc(value);

  const openPicker = () => inputRef.current?.click();

  const readFile = (file: File | undefined) => {
    if (!file) return;
    const videoMime = videoMimeForFile(file);
    const looksLikeVideo =
      videoMime !== null || file.type.startsWith('video/') || VIDEO_EXTENSIONS.test(file.name);
    const looksLikeImage =
      file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|avif|svg)$/i.test(file.name);

    let payload: Blob = file;
    if (looksLikeVideo) {
      if (!allowVideo) {
        onError?.('That file is not an image. Choose a PNG, JPG, WEBP or SVG.');
        return;
      }
      if (!videoMime) {
        onError?.(
          'That video format is not supported. Choose an MP4, M4V, WEBM, MOV, OGV or OGG clip.',
        );
        return;
      }
      if (file.size > MAX_VIDEO_BYTES) {
        onError?.('That video is larger than 80 MB. Try a shorter or more compressed clip.');
        return;
      }
      if (file.type !== videoMime) {
        // Give files Chromium reports as audio/ogg or octet-stream a proper video MIME.
        payload = new Blob([file], { type: videoMime });
      }
    } else if (!looksLikeImage) {
      onError?.(
        allowVideo
          ? 'That file is not a supported image or video. Choose a PNG, JPG, WEBP, SVG, MP4, WEBM, MOV or OGG.'
          : 'That file is not an image. Choose a PNG, JPG, WEBP or SVG.',
      );
      return;
    } else if (file.size > MAX_IMAGE_BYTES) {
      onError?.('That image is larger than 25 MB. Try a smaller version.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') onChange(reader.result);
    };
    reader.onerror = () =>
      onError?.(`The ${looksLikeVideo ? 'video' : 'image'} could not be read. Please try another file.`);
    reader.readAsDataURL(payload);
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setDragging(false);
    readFile(event.dataTransfer.files?.[0]);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openPicker();
    }
  };

  return (
    <div>
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={allowVideo ? `${IMAGE_ACCEPT},${VIDEO_ACCEPT}` : IMAGE_ACCEPT}
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          readFile(event.target.files?.[0]);
          event.target.value = '';
        }}
      />
      <div
        role="button"
        tabIndex={0}
        aria-label={value ? `${title} — replace ${valueIsVideo ? 'video' : 'image'}` : title}
        onClick={openPicker}
        onKeyDown={onKeyDown}
        onDragEnter={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragOver={(event) => {
          event.preventDefault();
          event.dataTransfer.dropEffect = 'copy';
          setDragging(true);
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
        }}
        onDrop={onDrop}
        className={cn(
          'group relative flex w-full cursor-pointer items-center gap-3 rounded-xl border border-dashed px-3.5 py-3 text-left transition-all',
          variant === 'wide' ? 'min-h-[112px]' : 'min-h-[96px]',
          dragging
            ? 'dropzone-active'
            : 'border-white/[0.13] bg-white/[0.025] hover:border-accent/55 hover:bg-accent/[0.06]',
        )}
      >
        {value ? (
          <>
            {valueIsVideo ? (
              <video
                src={value}
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                aria-hidden="true"
                tabIndex={-1}
                className="h-[70px] w-[70px] shrink-0 rounded-lg border border-white/10 bg-black object-cover shadow-lg"
              />
            ) : (
              <img
                src={value}
                alt=""
                draggable={false}
                className="h-[70px] w-[70px] shrink-0 rounded-lg border border-white/10 object-cover shadow-lg"
              />
            )}
            <div className="min-w-0 flex-1">
              <div className="truncate text-[12.5px] font-semibold text-slate-100">
                {dragging
                  ? `Drop to replace ${valueIsVideo ? 'video' : 'image'}`
                  : valueIsVideo
                    ? 'Video ready'
                    : 'Image ready'}
              </div>
              <div className="mt-1 text-[11px] leading-relaxed text-slate-500">
                {allowVideo
                  ? 'Click or drop a new photo or video to replace it.'
                  : 'Click or drop a new file to replace it.'}
              </div>
            </div>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.07] bg-white/[0.04] text-slate-400 transition group-hover:bg-accent/15 group-hover:text-white">
              <RefreshCw size={14} />
            </span>
          </>
        ) : (
          <>
            <span
              className={cn(
                'flex shrink-0 items-center justify-center rounded-xl border text-accent transition',
                dragging
                  ? 'border-accent/60 bg-accent/20'
                  : 'border-white/[0.09] bg-accent/[0.1] group-hover:bg-accent/[0.16]',
                variant === 'wide' ? 'h-12 w-12' : 'h-11 w-11',
              )}
            >
              <ImagePlus size={19} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[12.5px] font-semibold leading-snug text-slate-100">
                {dragging
                  ? allowVideo
                    ? 'Drop photo or video here'
                    : 'Drop image here'
                  : title}
              </span>
              <span className="mt-1 block text-[11px] leading-relaxed text-slate-500">{description}</span>
            </span>
          </>
        )}
      </div>

      {value ? (
        <div className="mt-1.5 flex items-center justify-end">
          <button
            type="button"
            className="rounded-md px-2 py-1 text-[11px] font-medium text-slate-500 transition hover:bg-red-500/10 hover:text-red-300"
            onClick={() => onChange(undefined)}
          >
            Remove {valueIsVideo ? 'video' : 'image'}
          </button>
        </div>
      ) : null}
    </div>
  );
}
