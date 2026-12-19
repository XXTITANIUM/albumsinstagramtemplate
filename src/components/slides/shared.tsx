import { Disc3, ImagePlus } from 'lucide-react';
import { useEffect, useMemo, useRef, type CSSProperties } from 'react';
import { isVideoSrc } from '../../lib/media';
import { HYPE_BADGES, projectionBadge } from '../../lib/style';
import { DEFAULT_BODY_FONT, bodyFontStack } from '../../lib/typography';
import {
  ensureFiniteVideoDuration,
  resolveVideoEdit,
  sampleVideoPlayback,
  videoEditTransform,
  type ResolvedVideoEdit,
} from '../../lib/videoEdit';
import type { HypeLevel, SlideVideoEdit } from '../../types/project';

const DEFAULT_BODY_STACK = bodyFontStack(DEFAULT_BODY_FONT);

const PLACEHOLDER_PALETTES: Array<[string, string, string]> = [
  ['#2B225C', '#6C5CE7', '#E0A7FF'],
  ['#3C1D4A', '#D9468F', '#FFC38A'],
  ['#102B45', '#1B7EA8', '#7BE0D6'],
  ['#3E2416', '#C56A32', '#F4D084'],
  ['#123328', '#1C8A69', '#A8E6B3'],
  ['#2B1A3E', '#8C4BE8', '#F1A7D8'],
];

interface CoverPlaceholderProps {
  variant?: 'large' | 'compact';
  seed?: number;
  fontFamily?: string;
}

/** Designed placeholder shown wherever a cover image is missing. */
export function CoverPlaceholder({
  variant = 'compact',
  seed = 0,
  fontFamily = DEFAULT_BODY_STACK,
}: CoverPlaceholderProps) {
  const palette = PLACEHOLDER_PALETTES[seed % PLACEHOLDER_PALETTES.length];
  const large = variant === 'large';
  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: `linear-gradient(140deg, ${palette[0]} 0%, ${palette[1]} 56%, ${palette[2]} 115%)`,
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage:
            'radial-gradient(circle at 24% 18%, rgba(255,255,255,0.42), transparent 42%), repeating-linear-gradient(135deg, transparent 0 30px, rgba(255,255,255,0.13) 30px 31px)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          width: large ? '62%' : '78%',
          aspectRatio: '1 / 1',
          borderRadius: '50%',
          border: `${large ? 10 : 3}px solid rgba(255,255,255,0.3)`,
          transform: 'translate(30%, 30%)',
        }}
      />
      <div
        style={{
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: large ? 16 : 6,
          color: 'rgba(255,255,255,0.92)',
        }}
      >
        <Disc3 size={large ? 72 : 28} strokeWidth={1.5} />
        <span
          style={{
            fontFamily,
            fontWeight: 800,
            fontSize: large ? 22 : 11,
            letterSpacing: '0.16em',
            textTransform: 'uppercase',
            whiteSpace: 'nowrap',
          }}
        >
          {large ? 'Add cover art' : 'No cover'}
        </span>
      </div>
    </div>
  );
}

interface EmptyPhotoBackdropProps {
  variant: 'editorial' | 'featured';
  accentColor: string;
  fontFamily?: string;
}

/** Moody gradient stand-in used on photo-led templates until a photo is dropped in. */
export function EmptyPhotoBackdrop({
  variant,
  accentColor,
  fontFamily = DEFAULT_BODY_STACK,
}: EmptyPhotoBackdropProps) {
  const label = variant === 'editorial' ? 'Drop a portrait' : 'Drop a band photo';
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        background:
          'radial-gradient(110% 85% at 72% 18%, rgba(86,74,180,0.42) 0%, transparent 56%), radial-gradient(80% 70% at 12% 72%, rgba(43,31,92,0.55) 0%, transparent 60%), linear-gradient(160deg, #181B2B 0%, #0A0B10 68%)',
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: 0,
          opacity: 0.22,
          backgroundImage:
            'repeating-linear-gradient(118deg, transparent 0 54px, rgba(255,255,255,0.22) 54px 55px)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          right: '-180px',
          top: '-160px',
          width: '760px',
          height: '760px',
          borderRadius: '50%',
          border: `2px solid ${accentColor}55`,
          boxShadow: `0 0 140px ${accentColor}33 inset`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: '39%',
          transform: 'translate(-50%, -50%)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 18,
          color: 'rgba(255,255,255,0.34)',
        }}
      >
        <ImagePlus size={84} strokeWidth={1.2} />
        <span
          style={{
            fontFamily,
            fontWeight: 800,
            fontSize: 20,
            letterSpacing: '0.22em',
            textTransform: 'uppercase',
            whiteSpace: 'nowrap',
          }}
        >
          {label}
        </span>
      </div>
    </div>
  );
}

interface SlideVideoProps {
  src: string;
  variant: 'full-bleed' | 'watermark';
  style: CSSProperties;
  className?: string;
  /** Unmute this video. Only the live workspace preview enables sound. */
  sound?: boolean;
  /** Playback volume from 0 to 1. */
  volume?: number;
  /** Optional trim, speed, framing, fade, loop and custom-audio edits. */
  edit?: SlideVideoEdit;
}

function needsEditedPlayback(edit: ResolvedVideoEdit): boolean {
  return (
    edit.trimStart > 0 ||
    edit.trimEnd !== null ||
    edit.speed !== 1 ||
    edit.loopMode !== 'loop' ||
    edit.fadeIn > 0 ||
    edit.fadeOut > 0 ||
    Boolean(edit.audioDataUrl)
  );
}

/**
 * Looping slide video. Default clips play natively for smoothness; edited
 * clips (trim, speed, boomerang, freeze-frame, fades, custom audio) are driven
 * by a deterministic playback sampler so previews and exports agree.
 */
function SlideVideo({
  src,
  variant,
  style,
  className,
  sound = false,
  volume = 1,
  edit,
}: SlideVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const resolved = useMemo(() => resolveVideoEdit(edit), [edit]);
  const safeVolume = Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : 1;
  const customPlayback = needsEditedPlayback(resolved);
  const baseTransform = typeof style.transform === 'string' ? style.transform : undefined;
  const editTransform = videoEditTransform(resolved, baseTransform);
  const baseOpacity = typeof style.opacity === 'number' ? style.opacity : 1;
  const fit = resolved.fit === 'fit' ? 'contain' : 'cover';
  const audible = Boolean(sound && safeVolume > 0);

  const videoStyle: CSSProperties = {
    ...style,
    objectFit: fit,
    transform: editTransform,
    opacity: baseOpacity,
    ...(resolved.panX !== 0 || resolved.panY !== 0 || resolved.zoom !== 1
      ? { transformOrigin: 'center center' }
      : {}),
  };

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (!customPlayback) {
      video.style.opacity = String(baseOpacity);
      video.muted = !audible;
      video.volume = safeVolume;
      video.playbackRate = resolved.speed;
      video.loop = true;
      const attempt = video.play();
      if (attempt) void attempt.catch(() => undefined);
      return;
    }

    // Edited playback: pause the element and seek a deterministic timeline.
    let cancelled = false;
    let rafId = 0;
    let duration = 0;
    let startedAt = performance.now();
    let audio: HTMLAudioElement | null = null;
    let lastDirection: 1 | -1 | 0 = 0;
    let lastLocal = -1;

    video.pause();
    video.muted = true;
    video.loop = false;

    const audioSrc = resolved.audioDataUrl || (audible ? src : '');
    if (audible && audioSrc) {
      const customAudio = Boolean(resolved.audioDataUrl);
      audio = new Audio(audioSrc);
      audio.preload = 'auto';
      audio.loop = customAudio;
      audio.volume = safeVolume;
      audio.playbackRate = customAudio ? 1 : resolved.speed;
      audio.muted = false;
    }

    const tryPlayAudio = () => {
      if (!audio) return;
      const attempt = audio.play();
      if (attempt) void attempt.catch(() => undefined);
    };

    const tick = (now: number) => {
      if (cancelled) return;
      if (duration > 0) {
        const elapsed = (now - startedAt) / 1000;
        const sample = sampleVideoPlayback(resolved, duration, elapsed);
        const target = Math.max(0, Math.min(duration, sample.mediaTime));
        if (Math.abs(video.currentTime - target) > 0.001) {
          try {
            video.currentTime = target;
          } catch {
            // Seeking can fail briefly while metadata is loading.
          }
        }
        video.style.opacity = String(baseOpacity * sample.opacity);
        if (audio) {
          if (sample.direction === 0) {
            audio.pause();
          } else if (sample.direction === -1) {
            audio.pause();
          } else {
            const wrapped = sample.localPlaybackSeconds < lastLocal - 0.5;
            if (wrapped || lastDirection !== 1) {
              try {
                if (resolved.audioDataUrl) {
                  const audioDuration =
                    Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
                  audio.currentTime =
                    audioDuration > 0 ? sample.localPlaybackSeconds % audioDuration : 0;
                } else {
                  audio.currentTime = sample.mediaTime;
                }
              } catch {
                // Metadata may not be ready yet.
              }
              tryPlayAudio();
            }
          }
          lastDirection = sample.direction;
        }
        lastLocal = sample.localPlaybackSeconds;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    const start = () => {
      if (cancelled) return;
      startedAt = performance.now();
      rafId = window.requestAnimationFrame(tick);
    };

    const onLoaded = () => {
      const prepare = async () => {
        const value = await ensureFiniteVideoDuration(video);
        if (cancelled) return;
        duration = value;
        start();
        if (audio && duration > 0) {
          try {
            audio.currentTime = resolved.audioDataUrl
              ? 0
              : sampleVideoPlayback(resolved, duration, 0).mediaTime;
          } catch {
            // Audio metadata may still be loading.
          }
          tryPlayAudio();
        }
      };
      void prepare();
    };

    if (video.readyState >= 1) {
      onLoaded();
    } else {
      video.addEventListener('loadedmetadata', onLoaded);
    }

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      video.removeEventListener('loadedmetadata', onLoaded);
      video.style.opacity = String(baseOpacity);
      if (audio) {
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
      }
    };
  }, [audible, baseOpacity, customPlayback, resolved, safeVolume, src]);

  const playNatively = (video: HTMLVideoElement) => {
    if (!audible || customPlayback) return;
    video.muted = false;
    video.volume = safeVolume;
    const attempt = video.play();
    if (attempt) void attempt.catch(() => undefined);
  };

  return (
    <video
      ref={videoRef}
      data-slide-video={variant}
      src={src}
      autoPlay={!customPlayback}
      muted={!audible || customPlayback}
      loop={!customPlayback}
      playsInline
      preload="auto"
      aria-hidden="true"
      tabIndex={-1}
      draggable={false}
      className={className}
      style={videoStyle}
      onLoadedData={(event) => playNatively(event.currentTarget)}
      onClick={(event) => playNatively(event.currentTarget)}
    />
  );
}

interface PhotoProps {
  src: string | undefined;
  style?: CSSProperties;
  className?: string;
  videoSound?: boolean;
  videoVolume?: number;
  videoEdit?: SlideVideoEdit;
}

/** Full-bleed background photo or looping video layer. */
export function FullBleedPhoto({
  src,
  style,
  className,
  videoSound = false,
  videoVolume = 1,
  videoEdit,
}: PhotoProps) {
  if (!src) return null;
  const layerStyle: CSSProperties = {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    ...style,
  };
  if (isVideoSrc(src)) {
    return (
      <SlideVideo
        src={src}
        variant="full-bleed"
        sound={videoSound}
        volume={videoVolume}
        edit={videoEdit}
        className={className}
        style={layerStyle}
      />
    );
  }
  return (
    <img
      src={src}
      alt=""
      draggable={false}
      className={className}
      style={layerStyle}
    />
  );
}

interface WatermarkLayerProps {
  src: string | undefined;
  opacity: number;
  blur?: number;
  scale?: number;
  videoSound?: boolean;
  videoVolume?: number;
  videoEdit?: SlideVideoEdit;
}

/** Oversized, heavily blurred backdrop image or video used behind covers and lists. */
export function WatermarkLayer({
  src,
  opacity,
  blur = 44,
  scale = 1.32,
  videoSound = false,
  videoVolume = 1,
  videoEdit,
}: WatermarkLayerProps) {
  if (!src || opacity <= 0) return null;
  const layerStyle: CSSProperties = {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    transform: `scale(${scale})`,
    filter: `blur(${blur}px) saturate(1.12)`,
    opacity,
  };
  if (isVideoSrc(src)) {
    return (
      <SlideVideo
        src={src}
        variant="watermark"
        sound={videoSound}
        volume={videoVolume}
        edit={videoEdit}
        style={layerStyle}
      />
    );
  }
  return (
    <img
      src={src}
      alt=""
      draggable={false}
      style={layerStyle}
    />
  );
}

interface MetaBadgeProps {
  label: string;
  palette: { background: string; color: string };
  fontSize?: number;
  fontFamily?: string;
}

/** Colored rounded pill used for hype and projection values. */
export function MetaBadge({
  label,
  palette,
  fontSize = 18,
  fontFamily = DEFAULT_BODY_STACK,
}: MetaBadgeProps) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 999,
        backgroundColor: palette.background,
        color: palette.color,
        padding: `${Math.round(fontSize * 0.22)}px ${Math.round(fontSize * 0.68)}px ${
          Math.round(fontSize * 0.24)
        }px`,
        fontFamily,
        fontWeight: 800,
        fontSize,
        lineHeight: 1.05,
        letterSpacing: '0.035em',
        textTransform: 'uppercase',
        whiteSpace: 'nowrap',
      }}
    >
      {label}
    </span>
  );
}

interface MetadataRowProps {
  genre: string;
  country: string;
  hype: HypeLevel;
  projection: number;
  fontSize?: number;
  badgeFontSize?: number;
  gap?: number;
  fontFamily?: string;
  style?: CSSProperties;
}

/**
 * Editorial metadata line: GENRE · COUNTRY · HYPE [pill] · PROJECTION [number pill].
 */
export function MetadataRow({
  genre,
  country,
  hype,
  projection,
  fontSize = 20,
  badgeFontSize = 18,
  gap = 10,
  fontFamily = DEFAULT_BODY_STACK,
  style,
}: MetadataRowProps) {
  const textStyle: CSSProperties = {
    color: 'rgba(255,255,255,0.64)',
  };
  const separatorStyle: CSSProperties = {
    color: 'rgba(255,255,255,0.34)',
    fontWeight: 800,
  };
  const groupStyle: CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    gap,
    whiteSpace: 'nowrap',
  };

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        columnGap: gap,
        rowGap: 6,
        fontFamily,
        fontWeight: 700,
        fontSize,
        lineHeight: 1.15,
        letterSpacing: '0.055em',
        textTransform: 'uppercase',
        ...style,
      }}
    >
      <span style={groupStyle}>
        <span style={textStyle}>{genre || 'ALTERNATIVE'}</span>
        <span style={separatorStyle}>·</span>
      </span>
      <span style={groupStyle}>
        <span style={textStyle}>{country || 'USA'}</span>
        <span style={separatorStyle}>·</span>
      </span>
      <span style={groupStyle}>
        <span style={textStyle}>HYPE</span>
        <MetaBadge
          label={hype}
          palette={HYPE_BADGES[hype]}
          fontSize={badgeFontSize}
          fontFamily={fontFamily}
        />
        <span style={separatorStyle}>·</span>
      </span>
      <span style={groupStyle}>
        <span style={textStyle}>PROJECTION</span>
        <MetaBadge
          label={String(projection)}
          palette={projectionBadge(projection)}
          fontSize={badgeFontSize}
          fontFamily={fontFamily}
        />
      </span>
    </div>
  );
}
