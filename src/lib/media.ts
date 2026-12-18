/** True when a stored media source is a video rather than a still image. */
export function isVideoSrc(src: string | undefined): boolean {
  if (!src) return false;
  const value = src.trim();
  if (!value) return false;
  if (/^data:video\//i.test(value)) return true;
  if (/^blob:/i.test(value)) return false;
  return /\.(mp4|m4v|webm|mov|ogv|ogg)(?:[?#].*)?$/i.test(value);
}

/** File extensions accepted by the media uploader when video is enabled. */
export const VIDEO_ACCEPT =
  'video/mp4,video/webm,video/ogg,video/quicktime,.mp4,.m4v,.webm,.mov,.ogv,.ogg';
export const VIDEO_EXTENSIONS = /\.(mp4|m4v|webm|mov|ogv|ogg)$/i;

const VIDEO_MIME_BY_EXTENSION: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.ogv': 'video/ogg',
  '.ogg': 'video/ogg',
};

/**
 * Resolve the MIME type to store for a supported video upload. Browsers often
 * report `.m4v`, `.ogv` and `.ogg` with missing or audio MIME types, so the
 * filename extension wins; unsupported video types return null.
 */
export function videoMimeForFile(file: { name?: string; type?: string }): string | null {
  const name = (file.name ?? '').toLowerCase();
  const match = name.match(/(\.[a-z0-9]+)$/i);
  const byExtension = match ? VIDEO_MIME_BY_EXTENSION[match[1].toLowerCase()] : undefined;
  if (byExtension) return byExtension;
  const type = (file.type ?? '').toLowerCase();
  return /^video\/(?:mp4|webm|ogg|quicktime)$/i.test(type) ? type : null;
}
