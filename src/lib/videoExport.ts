import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  type CanvasFormat,
  type ProjectSettings,
  type Slide,
  type VideoFormat,
  type VideoFps,
} from '../types/project';
import { canvasMetrics } from './canvas';
import {
  EXPORT_BACKGROUND,
  renderSlideOverlayToCanvas,
  renderSlideToCanvas,
} from './export';
import {
  ensureFiniteVideoDuration,
  fadeOpacityAt,
  resolveTrimRange,
  resolveVideoEdit,
  sampleVideoPlayback,
  slideExportDurationSeconds,
  slideMp4FileName,
  slideVideoFileName,
  slideWebmFileName,
  type ResolvedVideoEdit,
} from './videoEdit';
import { padIndex } from './utils';

/** Legacy default output frame rate (still used for static slide videos). */
export const MP4_FPS = 30;
/** Default real-time length of an untrimmed or static exported clip. */
export const MP4_DURATION_MS = 5000;
export const MP4_VIDEO_BITS_PER_SECOND = 8_000_000;
export const MP4_AUDIO_BITS_PER_SECOND = 128_000;
export const WEBM_VIDEO_BITS_PER_SECOND = 8_000_000;
export const WEBM_AUDIO_BITS_PER_SECOND = 128_000;

const MP4_MIME_CANDIDATES = [
  'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
  'video/mp4;codecs=avc1.42001f,mp4a.40.2',
  'video/mp4;codecs=avc1.4D401F,mp4a.40.2',
  'video/mp4;codecs=avc1.640028,mp4a.40.2',
  'video/mp4;codecs=avc1,mp4a.40.2',
  'video/mp4',
] as const;

const WEBM_MIME_CANDIDATES = [
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm;codecs=vp9',
  'video/webm;codecs=vp8',
  'video/webm',
] as const;

const VIDEO_DECODE_ERROR =
  'A background video could not be decoded for video export. Try an MP4 (H.264) or WebM clip.';

export { slideMp4FileName, slideWebmFileName, slideVideoFileName };

/** Pick the first H.264 + AAC MP4 MIME type supported by this Chromium build. */
export function pickMp4MimeType(
  supports: (mimeType: string) => boolean = (mimeType) =>
    typeof MediaRecorder !== 'undefined' &&
    typeof MediaRecorder.isTypeSupported === 'function' &&
    MediaRecorder.isTypeSupported(mimeType),
): string | null {
  for (const mimeType of MP4_MIME_CANDIDATES) {
    if (supports(mimeType)) return mimeType;
  }
  return null;
}

/** Pick the first VP8/VP9 + Opus WebM MIME type supported by this Chromium build. */
export function pickWebmMimeType(
  supports: (mimeType: string) => boolean = (mimeType) =>
    typeof MediaRecorder !== 'undefined' &&
    typeof MediaRecorder.isTypeSupported === 'function' &&
    MediaRecorder.isTypeSupported(mimeType),
): string | null {
  for (const mimeType of WEBM_MIME_CANDIDATES) {
    if (supports(mimeType)) return mimeType;
  }
  return null;
}

export function pickVideoMimeType(
  format: VideoFormat,
  supports?: (mimeType: string) => boolean,
): string | null {
  return format === 'webm' ? pickWebmMimeType(supports) : pickMp4MimeType(supports);
}

export function videoMimeType(format: VideoFormat): string {
  return format === 'webm' ? 'video/webm' : 'video/mp4';
}

export interface Mp4AudioSettings {
  /** True when the slide's backdrop video / audio should be audible. */
  audible: boolean;
  /** Normalised gain from 0 to 1. */
  volume: number;
}

/** Resolve whether an export should capture a slide's sound and at what gain. */
export function mp4AudioSettings(
  slide: Pick<Slide, 'videoSound' | 'videoVolume'>,
): Mp4AudioSettings {
  const raw = slide.videoVolume;
  const volume =
    typeof raw === 'number' && Number.isFinite(raw) ? Math.min(1, Math.max(0, raw)) : 1;
  return { audible: Boolean(slide.videoSound) && volume > 0, volume };
}

export type Matrix2D = [number, number, number, number, number, number];

const IDENTITY_MATRIX: Matrix2D = [1, 0, 0, 1, 0, 0];

/** Parse a computed CSS `matrix(...)` / `matrix3d(...)` transform into a 2D affine matrix. */
export function parseCssMatrix(transform: string | null | undefined): Matrix2D {
  const value = (transform ?? '').trim();
  const matrix2d = value.match(/^matrix\(([^)]+)\)$/);
  if (matrix2d) {
    const parts = matrix2d[1].split(',').map((part) => Number.parseFloat(part.trim()));
    if (parts.length === 6 && parts.every(Number.isFinite)) {
      return [parts[0], parts[1], parts[2], parts[3], parts[4], parts[5]];
    }
  }
  const matrix3d = value.match(/^matrix3d\(([^)]+)\)$/);
  if (matrix3d) {
    const parts = matrix3d[1].split(',').map((part) => Number.parseFloat(part.trim()));
    if (parts.length === 16 && parts.every(Number.isFinite)) {
      return [parts[0], parts[1], parts[4], parts[5], parts[12], parts[13]];
    }
  }
  return [...IDENTITY_MATRIX];
}

function parseCssLength(value: string | undefined, basis: number, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number.parseFloat(value);
  if (!Number.isFinite(parsed)) return fallback;
  return value.trim().endsWith('%') ? (parsed / 100) * basis : parsed;
}

/** Resolve a computed `transform-origin` against the slide box. */
export function resolveTransformOrigin(
  origin: string | null | undefined,
  width: number = CANVAS_WIDTH,
  height: number = CANVAS_HEIGHT,
): [number, number] {
  const parts = (origin ?? '').trim().split(/\s+/);
  return [
    parseCssLength(parts[0], width, width / 2),
    parseCssLength(parts[1], height, height / 2),
  ];
}

interface VideoFrameStyle {
  opacity: number;
  filter: string;
  matrix: Matrix2D;
  originX: number;
  originY: number;
}

function readVideoFrameStyle(video: HTMLVideoElement, width: number, height: number): VideoFrameStyle {
  const computed = window.getComputedStyle(video);
  const opacityRaw = Number.parseFloat(computed.opacity);
  const opacity = Number.isFinite(opacityRaw) ? Math.min(1, Math.max(0, opacityRaw)) : 1;
  const [originX, originY] = resolveTransformOrigin(computed.transformOrigin, width, height);
  return {
    opacity,
    filter: computed.filter && computed.filter !== 'none' ? computed.filter : 'none',
    matrix: parseCssMatrix(computed.transform),
    originX,
    originY,
  };
}

function readSlideBaseColor(node: HTMLElement): string {
  const candidates = [
    node.querySelector<HTMLElement>('[data-slide-base]'),
    node.querySelector<HTMLElement>('[data-slide-canvas]'),
  ];
  for (const candidate of candidates) {
    if (!candidate) continue;
    const color = window.getComputedStyle(candidate).backgroundColor;
    if (color && color !== 'transparent' && color !== 'rgba(0, 0, 0, 0)') return color;
  }
  return EXPORT_BACKGROUND;
}

function createCaptureVideo(src: string, width: number, height: number): HTMLVideoElement {
  const video = document.createElement('video');
  video.src = src;
  video.loop = false;
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.setAttribute('aria-hidden', 'true');
  video.tabIndex = -1;
  // Must stay attached and decoded off-screen; `display:none` can pause decoding.
  video.style.cssText = `position:fixed;left:-16000px;top:0;width:${width}px;height:${height}px;pointer-events:none;`;
  document.body.appendChild(video);
  return video;
}

function waitForCaptureVideo(video: HTMLVideoElement, timeoutMs = 30_000): Promise<void> {
  const isReady = () => video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0;
  if (isReady()) return Promise.resolve();
  if (video.error) return Promise.reject(new Error(VIDEO_DECODE_ERROR));

  return new Promise((resolve, reject) => {
    let settled = false;
    let timer = 0;
    const cleanup = () => {
      window.clearTimeout(timer);
      video.removeEventListener('loadeddata', onReady);
      video.removeEventListener('canplay', onReady);
      video.removeEventListener('error', onError);
    };
    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (error) reject(error);
      else resolve();
    };
    const onReady = () => {
      if (isReady()) finish();
    };
    const onError = () => finish(new Error(VIDEO_DECODE_ERROR));
    timer = window.setTimeout(
      () => finish(new Error('The background video timed out while preparing the video export.')),
      timeoutMs,
    );
    video.addEventListener('loadeddata', onReady);
    video.addEventListener('canplay', onReady);
    video.addEventListener('error', onError);
  });
}

async function ensureAudioRunning(context: AudioContext): Promise<void> {
  const state = () => context.state as AudioContextState;
  if (state() === 'running') return;
  let timer = 0;
  await Promise.race([
    context.resume().catch(() => undefined),
    new Promise<void>((resolve) => {
      timer = window.setTimeout(resolve, 3000);
    }),
  ]);
  window.clearTimeout(timer);
  if (state() !== 'running') {
    throw new Error('Audio capture was blocked. Click export again to record the video with audio.');
  }
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('Could not read the exported video.'));
    reader.readAsDataURL(blob);
  });
}

interface AudioGraph {
  audio: HTMLAudioElement;
  gain: GainNode;
  sourceNode: MediaElementAudioSourceNode;
  custom: boolean;
}

async function createAudioGraph(
  context: AudioContext,
  destination: AudioNode,
  src: string,
  custom: boolean,
  volume: number,
  playbackRate: number,
): Promise<AudioGraph | null> {
  try {
    const audio = new Audio(src);
    audio.preload = 'auto';
    audio.loop = custom;
    audio.muted = false;
    audio.volume = 1;
    audio.style.cssText = 'position:fixed;left:-16000px;top:0;width:1px;height:1px;';
    document.body.appendChild(audio);
    const sourceNode = context.createMediaElementSource(audio);
    const gain = context.createGain();
    gain.gain.value = volume;
    sourceNode.connect(gain);
    gain.connect(destination);
    audio.playbackRate = custom ? 1 : playbackRate;
    await new Promise<void>((resolve) => {
      if (audio.readyState >= 1) {
        resolve();
        return;
      }
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        audio.removeEventListener('loadedmetadata', finish);
        audio.removeEventListener('error', finish);
        resolve();
      };
      const timer = window.setTimeout(finish, 5000);
      audio.addEventListener('loadedmetadata', finish);
      audio.addEventListener('error', finish);
      audio.load();
    });
    return { audio, gain, sourceNode, custom };
  } catch {
    return null;
  }
}

function destroyAudioGraph(graph: AudioGraph | null): void {
  if (!graph) return;
  try {
    graph.audio.pause();
  } catch {
    // Ignore teardown pause errors.
  }
  try {
    graph.sourceNode.disconnect();
    graph.gain.disconnect();
  } catch {
    // Already disconnected.
  }
  graph.audio.removeAttribute('src');
  try {
    graph.audio.load();
  } catch {
    // Ignore.
  }
  graph.audio.remove();
}

function tryPlayAudio(audio: HTMLAudioElement): void {
  const attempt = audio.play();
  if (attempt) void attempt.catch(() => undefined);
}

function drawVideoFrame(
  context: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  width: number,
  height: number,
  fit: 'fill' | 'fit',
): boolean {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (vw <= 0 || vh <= 0) return false;
  if (fit === 'fit') {
    const scale = Math.min(width / vw, height / vh);
    const dw = vw * scale;
    const dh = vh * scale;
    context.drawImage(video, 0, 0, vw, vh, (width - dw) / 2, (height - dh) / 2, dw, dh);
    return true;
  }
  let sx = 0;
  let sy = 0;
  let sw = vw;
  let sh = vh;
  const videoAspect = vw / vh;
  const targetAspect = width / height;
  if (videoAspect > targetAspect) {
    sw = vh * targetAspect;
    sx = (vw - sw) / 2;
  } else if (videoAspect < targetAspect) {
    sh = vw / targetAspect;
    sy = (vh - sh) / 2;
  }
  context.drawImage(video, sx, sy, sw, sh, 0, 0, width, height);
  return true;
}

interface VideoCaptureSource {
  node: HTMLElement;
  slide: Slide;
  source: string;
  captureVideo: HTMLVideoElement;
  overlayCanvas: HTMLCanvasElement;
  videoStyle: VideoFrameStyle;
  baseColor: string;
  mediaDuration: number;
  edit: ResolvedVideoEdit;
  audioSrc: string;
  audioCustom: boolean;
  audible: boolean;
  volume: number;
}

interface StaticCaptureSource {
  node: HTMLElement;
  slide: Slide;
  fullFrame: HTMLCanvasElement;
}

type CaptureSource = VideoCaptureSource | StaticCaptureSource;

function isVideoCapture(source: CaptureSource): source is VideoCaptureSource {
  return 'captureVideo' in source;
}

export interface VideoTypography
  extends Pick<ProjectSettings, 'headlineFont' | 'bodyFont'> {
  canvasFormat?: CanvasFormat;
}

export interface VideoRenderOptions {
  /** Container/codec to record: MP4 (default) or WebM. */
  format?: VideoFormat;
  /** Explicit total output length in milliseconds. */
  durationMs?: number;
}

async function prepareSlideSource(
  node: HTMLElement,
  slide: Slide,
  typography: VideoTypography,
): Promise<CaptureSource> {
  const metrics = canvasMetrics(typography.canvasFormat);
  const format = typography.canvasFormat;
  const sourceVideo =
    node.querySelector<HTMLVideoElement>('video[data-slide-video]') ??
    node.querySelector<HTMLVideoElement>('video');
  const source = sourceVideo?.currentSrc || sourceVideo?.src || '';
  const edit = resolveVideoEdit(slide.videoEdit);

  if (!sourceVideo || !source) {
    const fullFrame = await renderSlideToCanvas(node, typography, format);
    return { node, slide, fullFrame };
  }

  const overlayCanvas = await renderSlideOverlayToCanvas(node, typography, format);
  const baseColor = readSlideBaseColor(node);
  const videoStyle = readVideoFrameStyle(sourceVideo, metrics.width, metrics.height);
  const captureVideo = createCaptureVideo(source, metrics.width, metrics.height);
  await waitForCaptureVideo(captureVideo);
  const mediaDuration = await ensureFiniteVideoDuration(captureVideo);
  if (!(mediaDuration > 0)) {
    throw new Error('The background video has no readable duration.');
  }
  const { audible, volume } = mp4AudioSettings(slide);
  const custom = Boolean(edit.audioDataUrl);
  return {
    node,
    slide,
    source,
    captureVideo,
    overlayCanvas,
    videoStyle,
    baseColor,
    mediaDuration,
    edit,
    audioSrc: custom ? edit.audioDataUrl! : source,
    audioCustom: custom,
    audible,
    volume,
  };
}

function destroyCaptureSource(source: CaptureSource): void {
  if (!isVideoCapture(source)) return;
  const { captureVideo } = source;
  try {
    captureVideo.pause();
  } catch {
    // Ignore.
  }
  captureVideo.removeAttribute('src');
  try {
    captureVideo.load();
  } catch {
    // Ignore.
  }
  captureVideo.remove();
}

function syncAudio(
  graph: AudioGraph | null,
  rangeStart: number,
  sample: ReturnType<typeof sampleVideoPlayback>,
  forceSeek: boolean,
): void {
  if (!graph) return;
  const { audio, custom } = graph;
  if (sample.direction === 0 || sample.direction === -1) {
    if (!audio.paused) audio.pause();
    return;
  }
  const target = custom
    ? Number.isFinite(audio.duration) && audio.duration > 0
      ? sample.localPlaybackSeconds % audio.duration
      : 0
    : sample.mediaTime;
  if (forceSeek) {
    try {
      audio.currentTime = custom ? target : Math.max(rangeStart, target);
    } catch {
      // Metadata may not be ready.
    }
  } else if (Number.isFinite(audio.duration) && audio.duration > 0) {
    try {
      const drift = Math.abs(audio.currentTime - target);
      if (drift > 0.45) {
        audio.currentTime = custom ? target : Math.max(rangeStart, target);
      }
    } catch {
      // Ignore transient seek errors.
    }
  }
  if (audio.paused) tryPlayAudio(audio);
}

function drawVideoSourceFrame(
  context: CanvasRenderingContext2D,
  source: VideoCaptureSource,
  elapsedOutputSeconds: number,
  width: number,
  height: number,
  outputDurationSeconds: number,
): boolean {
  if (source.captureVideo.readyState < 2 || source.captureVideo.videoWidth <= 0) return false;
  const sample = sampleVideoPlayback(source.edit, source.mediaDuration, elapsedOutputSeconds);
  try {
    source.captureVideo.currentTime = sample.mediaTime;
  } catch {
    // Seeking can fail transiently; the last decoded frame is still drawn.
  }
  context.fillStyle = source.baseColor;
  context.fillRect(0, 0, width, height);
  context.save();
  const fade = fadeOpacityAt(source.edit, elapsedOutputSeconds, outputDurationSeconds);
  context.globalAlpha = source.videoStyle.opacity * fade;
  if (source.videoStyle.filter !== 'none') context.filter = source.videoStyle.filter;
  const [a, b, c, d, e, f] = source.videoStyle.matrix;
  context.translate(source.videoStyle.originX, source.videoStyle.originY);
  context.transform(a, b, c, d, e, f);
  context.translate(-source.videoStyle.originX, -source.videoStyle.originY);
  const drew = drawVideoFrame(context, source.captureVideo, width, height, source.edit.fit);
  context.restore();
  if (!drew) return false;
  context.save();
  context.globalAlpha = 1;
  context.filter = 'none';
  context.drawImage(source.overlayCanvas, 0, 0, width, height);
  context.restore();
  return true;
}

function resolveSlideClipDurationMs(
  source: CaptureSource,
  requestedDurationMs: number | undefined,
): number {
  if (requestedDurationMs !== undefined && Number.isFinite(requestedDurationMs) && requestedDurationMs > 0) {
    return requestedDurationMs;
  }
  if (!isVideoCapture(source)) return MP4_DURATION_MS;
  const output = slideExportDurationSeconds(source.edit, source.mediaDuration);
  return Math.max(100, Math.min(10 * 60 * 1000, Math.round(output * 1000)));
}

interface RecorderSession {
  output: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
  stream: MediaStream;
  videoTrack: MediaStreamTrack & { requestFrame?: () => void };
  recorder: MediaRecorder;
  chunks: Blob[];
  stopped: Promise<void>;
  audioContext: AudioContext;
  audioDestination: MediaStreamAudioDestinationNode;
  silentOscillator: OscillatorNode;
}

async function createRecorderSession(
  width: number,
  height: number,
  fps: VideoFps,
  format: VideoFormat,
): Promise<RecorderSession> {
  const mimeType = pickVideoMimeType(format);
  if (!mimeType) {
    throw new Error(
      format === 'webm'
        ? 'WebM export is not supported by this version of Chromium.'
        : 'MP4 export is not supported by this version of Chromium.',
    );
  }
  const audioContext = new AudioContext();
  const audioDestination = audioContext.createMediaStreamDestination();
  const silentGain = audioContext.createGain();
  silentGain.gain.value = 0;
  const silentOscillator = audioContext.createOscillator();
  silentOscillator.frequency.value = 440;
  silentOscillator.connect(silentGain);
  silentGain.connect(audioDestination);
  silentOscillator.start();
  await ensureAudioRunning(audioContext);

  const output = document.createElement('canvas');
  output.width = width;
  output.height = height;
  const context = output.getContext('2d');
  if (!context) throw new Error('Could not create the video export canvas.');
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';

  const stream = output.captureStream(fps);
  for (const track of audioDestination.stream.getAudioTracks()) stream.addTrack(track);
  const videoTrack = stream.getVideoTracks()[0] as
    | (MediaStreamTrack & { requestFrame?: () => void })
    | undefined;
  if (!videoTrack) throw new Error('Could not capture the video stream.');

  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond:
      format === 'webm' ? WEBM_VIDEO_BITS_PER_SECOND : MP4_VIDEO_BITS_PER_SECOND,
    audioBitsPerSecond:
      format === 'webm' ? WEBM_AUDIO_BITS_PER_SECOND : MP4_AUDIO_BITS_PER_SECOND,
  });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) chunks.push(event.data);
  };
  const stopped = new Promise<void>((resolve, reject) => {
    recorder.onstop = () => resolve();
    recorder.onerror = (event) => {
      const error = (event as Event & { error?: DOMException | null }).error;
      reject(new Error(error?.message || 'The video recorder failed.'));
    };
  });
  void stopped.catch(() => undefined);

  return {
    output,
    context,
    stream,
    videoTrack,
    recorder,
    chunks,
    stopped,
    audioContext,
    audioDestination,
    silentOscillator,
  };
}

async function finishRecorderSession(
  session: RecorderSession,
  format: VideoFormat,
): Promise<string> {
  if (session.recorder.state !== 'inactive') session.recorder.stop();
  await session.stopped;
  if (session.chunks.length === 0) {
    throw new Error('The video export did not produce any video data.');
  }
  const label = format === 'webm' ? 'WebM' : 'MP4';
  const blob = new Blob(session.chunks, { type: videoMimeType(format) });
  if (blob.size === 0) {
    throw new Error(`The ${label} export did not produce any video data.`);
  }
  return await blobToDataUrl(blob);
}

async function disposeRecorderSession(session: RecorderSession | null): Promise<void> {
  if (!session) return;
  if (session.recorder.state !== 'inactive') {
    try {
      session.recorder.stop();
    } catch {
      // Recorder is already tearing down.
    }
  }
  try {
    session.silentOscillator.stop();
  } catch {
    // Already stopped.
  }
  try {
    session.silentOscillator.disconnect();
  } catch {
    // Already disconnected.
  }
  for (const track of session.stream.getTracks()) track.stop();
  for (const track of session.audioDestination.stream.getTracks()) track.stop();
  try {
    await session.audioContext.close();
  } catch {
    // Closing a suspended/closed context is safe to ignore.
  }
}

/**
 * Record the mounted slide as an edited H.264/AAC MP4 (or VP8/VP9+Opus WebM)
 * data URL. Static slides render a crisp still for 5 seconds by default; video
 * slides honour trim, speed, framing/fit, fades, loop/boomerang/freeze-frame,
 * FPS and custom audio. Untrimmed clips default to a 5-second loop, while an
 * explicit trim range exports exactly the selected duration.
 */
export async function renderSlideToVideo(
  node: HTMLElement,
  slide: Slide,
  typography: VideoTypography,
  options: VideoRenderOptions = {},
): Promise<string> {
  const format: VideoFormat = options.format ?? 'mp4';
  const metrics = canvasMetrics(typography.canvasFormat);
  const width = metrics.width;
  const height = metrics.height;
  let source: CaptureSource | null = null;
  let session: RecorderSession | null = null;
  let audioGraph: AudioGraph | null = null;
  let rafId = 0;

  try {
    source = await prepareSlideSource(node, slide, typography);
    const durationMs = resolveSlideClipDurationMs(source, options.durationMs);
    const fps: VideoFps = source.slide.videoEdit?.fps ?? MP4_FPS;
    session = await createRecorderSession(width, height, fps, format);

    const { context, videoTrack, output } = session;
    let rangeStart = 0;
    if (isVideoCapture(source)) {
      const range = resolveTrimRange(source.edit, source.mediaDuration);
      rangeStart = range.start;
      if (source.audible && source.volume > 0) {
        audioGraph = await createAudioGraph(
          session.audioContext,
          session.audioDestination,
          source.audioSrc,
          source.audioCustom,
          source.volume,
          source.edit.speed,
        );
        if (audioGraph) {
          try {
            audioGraph.audio.currentTime = source.audioCustom ? 0 : rangeStart;
          } catch {
            // Metadata may not be ready; tick will correct it.
          }
          tryPlayAudio(audioGraph.audio);
        }
      }
    }

    const drawAt = (elapsedMs: number): boolean => {
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.globalAlpha = 1;
      context.filter = 'none';
      if (!isVideoCapture(source!)) {
        context.drawImage(source!.fullFrame, 0, 0, width, height);
        return true;
      }
      const elapsedSeconds = elapsedMs / 1000;
      return drawVideoSourceFrame(
        context,
        source,
        elapsedSeconds,
        width,
        height,
        durationMs / 1000,
      );
    };

    drawAt(0);
    session.recorder.start();
    const startedAt = performance.now();
    let lastPaint = Number.NEGATIVE_INFINITY;
    let lastMedia = -1;
    const frameInterval = 1000 / fps;

    await new Promise<void>((resolve, reject) => {
      let safetyTimer = 0;
      let settled = false;
      const fail = (error: Error) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(safetyTimer);
        reject(error);
      };
      safetyTimer = window.setTimeout(
        () => fail(new Error('The video export timed out.')),
        Math.max(30_000, durationMs + 15_000),
      );
      const tick = (now: number) => {
        if (settled) return;
        if (session?.recorder.state === 'inactive') {
          fail(new Error('The video recorder stopped unexpectedly.'));
          return;
        }
        if (isVideoCapture(source!) && source!.captureVideo.error) {
          fail(new Error(VIDEO_DECODE_ERROR));
          return;
        }
        const elapsed = now - startedAt;
        if (now - lastPaint >= frameInterval - 2) {
          lastPaint = now;
          if (drawAt(elapsed)) videoTrack.requestFrame?.();
          if (isVideoCapture(source!) && audioGraph) {
            const sample = sampleVideoPlayback(
              source.edit,
              source.mediaDuration,
              elapsed / 1000,
            );
            const wrapped = sample.mediaTime < lastMedia - 0.3;
            syncAudio(audioGraph, rangeStart, sample, wrapped);
            lastMedia = sample.mediaTime;
          }
        }
        if (elapsed >= durationMs) {
          settled = true;
          window.clearTimeout(safetyTimer);
          resolve();
          return;
        }
        rafId = window.requestAnimationFrame(tick);
      };
      rafId = window.requestAnimationFrame(tick);
    });

    // Draw one final frame so the last recorded frame reflects the end time.
    drawAt(durationMs);
    if (output.width !== width) {
      // Keep `output` referenced for clarity; dimensions are fixed above.
    }
    const dataUrl = await finishRecorderSession(session, format);
    return dataUrl;
  } finally {
    if (rafId) window.cancelAnimationFrame(rafId);
    destroyAudioGraph(audioGraph);
    await disposeRecorderSession(session);
    if (source) destroyCaptureSource(source);
  }
}

/** Backwards-compatible wrapper: render the slide as an H.264/AAC MP4. */
export async function renderSlideToMp4(
  node: HTMLElement,
  slide: Slide,
  typography: VideoTypography,
  options: Omit<VideoRenderOptions, 'format'> = {},
): Promise<string> {
  return renderSlideToVideo(node, slide, typography, { ...options, format: 'mp4' });
}

export interface CarouselSlideInput {
  node: HTMLElement;
  slide: Slide;
}

export interface CarouselVideoOptions extends VideoRenderOptions {
  /** Total carousel video length split evenly across every slide. */
  durationMs: number;
  fps?: VideoFps;
}

interface CarouselAudioRuntime {
  graph: AudioGraph;
  source: VideoCaptureSource;
}

/**
 * Record the full carousel as one continuous MP4/WebM. The custom total
 * duration is divided evenly across the slides; static slides hold a crisp
 * frame while video slides play their trimmed, edited clip (looping, boomerang
 * or freeze-frame) and contribute audio when enabled.
 */
export async function renderCarouselToVideo(
  entries: CarouselSlideInput[],
  typography: VideoTypography,
  options: CarouselVideoOptions,
): Promise<string> {
  if (entries.length === 0) throw new Error('There are no slides to export.');
  const format: VideoFormat = options.format ?? 'mp4';
  const metrics = canvasMetrics(typography.canvasFormat);
  const width = metrics.width;
  const height = metrics.height;
  const totalDurationMs = Math.max(500, Math.round(options.durationMs));
  const slideDurationMs = totalDurationMs / entries.length;
  const maxFps = Math.max(...entries.map((entry) => entry.slide.videoEdit?.fps ?? MP4_FPS));
  const fps: VideoFps = options.fps ?? (maxFps as VideoFps);
  const sources: CaptureSource[] = [];
  const audioRuntimes: CarouselAudioRuntime[] = [];
  let session: RecorderSession | null = null;
  let rafId = 0;

  try {
    for (const entry of entries) {
      sources.push(await prepareSlideSource(entry.node, entry.slide, typography));
    }
    session = await createRecorderSession(width, height, fps, format);

    for (const source of sources) {
      if (!isVideoCapture(source) || !source.audible || source.volume <= 0) continue;
      const graph = await createAudioGraph(
        session.audioContext,
        session.audioDestination,
        source.audioSrc,
        source.audioCustom,
        source.volume,
        source.edit.speed,
      );
      if (graph) {
        graph.gain.gain.value = 0;
        audioRuntimes.push({ graph, source });
      }
    }

    let activeSegment = -1;
    const activateSegment = (segment: number) => {
      if (segment === activeSegment) return;
      activeSegment = segment;
      for (const runtime of audioRuntimes) {
        const active = runtime.source === sources[segment];
        try {
          runtime.graph.gain.gain.value = active ? runtime.source.volume : 0;
        } catch {
          // Ignore gain changes during teardown.
        }
        if (active) {
          try {
            const range = resolveTrimRange(runtime.source.edit, runtime.source.mediaDuration);
            runtime.graph.audio.currentTime = runtime.source.audioCustom ? 0 : range.start;
          } catch {
            // Metadata may not be ready.
          }
          tryPlayAudio(runtime.graph.audio);
        } else {
          try {
            runtime.graph.audio.pause();
          } catch {
            // Ignore.
          }
        }
      }
    };

    const { context, videoTrack } = session;
    const drawAt = (elapsedMs: number) => {
      const segment = Math.min(
        sources.length - 1,
        Math.max(0, Math.floor(elapsedMs / slideDurationMs)),
      );
      activateSegment(segment);
      const localSeconds = Math.max(0, (elapsedMs - segment * slideDurationMs) / 1000);
      const source = sources[segment];
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.globalAlpha = 1;
      context.filter = 'none';
      if (!isVideoCapture(source)) {
        context.drawImage(source.fullFrame, 0, 0, width, height);
        return true;
      }
      // Segment-local output timeline: use the trimmed/edited clip behaviour
      // while keeping fades tied to the visible segment.
      const sample = sampleVideoPlayback(source.edit, source.mediaDuration, localSeconds);
      try {
        source.captureVideo.currentTime = sample.mediaTime;
      } catch {
        // Ignore transient seek errors.
      }
      context.fillStyle = source.baseColor;
      context.fillRect(0, 0, width, height);
      context.save();
      context.globalAlpha = source.videoStyle.opacity * sample.opacity;
      if (source.videoStyle.filter !== 'none') context.filter = source.videoStyle.filter;
      const [a, b, c, d, e, f] = source.videoStyle.matrix;
      context.translate(source.videoStyle.originX, source.videoStyle.originY);
      context.transform(a, b, c, d, e, f);
      context.translate(-source.videoStyle.originX, -source.videoStyle.originY);
      const drew = drawVideoFrame(
        context,
        source.captureVideo,
        width,
        height,
        source.edit.fit,
      );
      context.restore();
      if (!drew) return false;
      context.drawImage(source.overlayCanvas, 0, 0, width, height);
      return true;
    };

    drawAt(0);
    session.recorder.start();
    const startedAt = performance.now();
    let lastPaint = Number.NEGATIVE_INFINITY;
    const frameInterval = 1000 / fps;

    await new Promise<void>((resolve, reject) => {
      let safetyTimer = 0;
      let settled = false;
      const fail = (error: Error) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(safetyTimer);
        reject(error);
      };
      safetyTimer = window.setTimeout(
        () => fail(new Error('The carousel video export timed out.')),
        Math.max(45_000, totalDurationMs + 25_000),
      );
      const tick = (now: number) => {
        if (settled) return;
        if (session?.recorder.state === 'inactive') {
          fail(new Error('The carousel video recorder stopped unexpectedly.'));
          return;
        }
        for (const source of sources) {
          if (isVideoCapture(source) && source.captureVideo.error) {
            fail(new Error(VIDEO_DECODE_ERROR));
            return;
          }
        }
        const elapsed = now - startedAt;
        if (now - lastPaint >= frameInterval - 2) {
          lastPaint = now;
          if (drawAt(elapsed)) videoTrack.requestFrame?.();
          const segment = Math.min(
            sources.length - 1,
            Math.max(0, Math.floor(elapsed / slideDurationMs)),
          );
          const source = sources[segment];
          if (isVideoCapture(source) && audioRuntimes.length > 0) {
            const runtime = audioRuntimes.find((item) => item.source === source);
            if (runtime) {
              const localSeconds = Math.max(0, (elapsed - segment * slideDurationMs) / 1000);
              const sample = sampleVideoPlayback(source.edit, source.mediaDuration, localSeconds);
              const range = resolveTrimRange(source.edit, source.mediaDuration);
              syncAudio(runtime.graph, range.start, sample, false);
            }
          }
        }
        if (elapsed >= totalDurationMs) {
          settled = true;
          window.clearTimeout(safetyTimer);
          resolve();
          return;
        }
        rafId = window.requestAnimationFrame(tick);
      };
      rafId = window.requestAnimationFrame(tick);
    });

    drawAt(totalDurationMs);
    return await finishRecorderSession(session, format);
  } finally {
    if (rafId) window.cancelAnimationFrame(rafId);
    for (const runtime of audioRuntimes) destroyAudioGraph(runtime.graph);
    await disposeRecorderSession(session);
    for (const source of sources) destroyCaptureSource(source);
  }
}

/** Legacy helper kept for callers that format WebM/MP4 slide names. */
export function slideVideoExportName(index: number, format: VideoFormat = 'mp4'): string {
  return format === 'webm' ? slideWebmFileName(index) : slideMp4FileName(index);
}

/** Re-exported for convenience in UI labels. */
export function videoFormatLabel(format: VideoFormat): string {
  return format === 'webm' ? 'WebM' : 'MP4';
}

/** Prefix for carousel exports: carousel.mp4 / carousel.webm. */
export function carouselFileName(format: VideoFormat = 'mp4'): string {
  return `carousel.${format}`;
}

export { padIndex };
