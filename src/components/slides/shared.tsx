import { Disc3, ImagePlus } from 'lucide-react';
import { useEffect, useRef, type CSSProperties } from 'react';
import { isVideoSrc } from '../../lib/media';
import { HYPE_BADGES, projectionBadge } from '../../lib/style';
import { DEFAULT_BODY_FONT, bodyFontStack } from '../../lib/typography';
import type { HypeLevel } from '../../types/project';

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
}

/**
 * Looping, muted-by-default slide video. When `sound` is enabled it unmutes in
 * place, applies the chosen volume and retries playback from user gestures.
 */
function SlideVideo({ src, variant, style, className, sound = false, volume = 1 }: SlideVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const safeVolume = Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : 1;

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !sound;
    video.volume = safeVolume;
    if (sound && safeVolume > 0) {
      const attempt = video.play();
      if (attempt) void attempt.catch(() => undefined);
    }
  }, [safeVolume, sound, src]);

  const playWithSound = (video: HTMLVideoElement) => {
    if (!sound) return;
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
      autoPlay
      muted={!sound}
      loop
      playsInline
      preload="auto"
      aria-hidden="true"
      tabIndex={-1}
      draggable={false}
      className={className}
      style={style}
      onLoadedData={(event) => playWithSound(event.currentTarget)}
      onClick={(event) => playWithSound(event.currentTarget)}
    />
  );
}

interface PhotoProps {
  src: string | undefined;
  style?: CSSProperties;
  className?: string;
  videoSound?: boolean;
  videoVolume?: number;
}

/** Full-bleed background photo or looping video layer. */
export function FullBleedPhoto({
  src,
  style,
  className,
  videoSound = false,
  videoVolume = 1,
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
}

/** Oversized, heavily blurred backdrop image or video used behind covers and lists. */
export function WatermarkLayer({
  src,
  opacity,
  blur = 44,
  scale = 1.32,
  videoSound = false,
  videoVolume = 1,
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
