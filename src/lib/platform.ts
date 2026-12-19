import type {
  OpenProjectResult,
  SaveMp4Result,
  SavePngResult,
  SavePngSequenceResult,
  SaveVideoResult,
  VideoExportFormat,
} from '../types/electron';

function hasElectronApi(): boolean {
  return typeof window !== 'undefined' && Boolean(window.albumsAPI?.isElectron);
}

function clickDownload(href: string, download: string): void {
  const link = document.createElement('a');
  link.href = href;
  link.download = download;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
}

function downloadDataUrl(dataUrl: string, name: string): void {
  clickDownload(dataUrl, name);
}

function downloadText(text: string, name: string, mime = 'application/json'): void {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  clickDownload(url, name);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Save one PNG via a native save dialog (or a browser download in web preview). */
export async function savePngFile(defaultName: string, dataUrl: string): Promise<SavePngResult> {
  if (hasElectronApi() && window.albumsAPI) {
    return window.albumsAPI.savePng({ defaultName, dataUrl });
  }
  downloadDataUrl(dataUrl, defaultName);
  return { saved: true, path: defaultName };
}

/** Save one MP4 or WebM via a native save dialog (or browser download in web preview). */
export async function saveVideoFile(
  defaultName: string,
  dataUrl: string,
  format: VideoExportFormat = 'mp4',
): Promise<SaveVideoResult> {
  if (hasElectronApi() && window.albumsAPI) {
    if (typeof window.albumsAPI.saveVideo === 'function') {
      return window.albumsAPI.saveVideo({ defaultName, dataUrl, format });
    }
    return window.albumsAPI.saveMp4({ defaultName, dataUrl });
  }
  downloadDataUrl(dataUrl, defaultName);
  return { saved: true, path: defaultName };
}

/** Save one 1080×1350 MP4 via a native save dialog (or browser download in web preview). */
export async function saveMp4File(defaultName: string, dataUrl: string): Promise<SaveMp4Result> {
  if (hasElectronApi() && window.albumsAPI) {
    return window.albumsAPI.saveMp4({ defaultName, dataUrl });
  }
  downloadDataUrl(dataUrl, defaultName);
  return { saved: true, path: defaultName };
}

/** Pick a folder and write sequential PNGs, or trigger browser downloads in web preview. */
export async function savePngSequence(
  files: Array<{ name: string; dataUrl: string }>,
): Promise<SavePngSequenceResult> {
  if (hasElectronApi() && window.albumsAPI) {
    return window.albumsAPI.savePngSequence({ files });
  }
  for (let index = 0; index < files.length; index += 1) {
    downloadDataUrl(files[index].dataUrl, files[index].name);
    if (index < files.length - 1) {
      await new Promise<void>((resolve) => window.setTimeout(resolve, 240));
    }
  }
  return { saved: true, count: files.length };
}

export async function saveProjectFile(defaultName: string, content: string): Promise<SavePngResult> {
  if (hasElectronApi() && window.albumsAPI) {
    return window.albumsAPI.saveProject({ defaultName, content });
  }
  downloadText(content, defaultName);
  return { saved: true, path: defaultName };
}

export async function openProjectFile(): Promise<{ name: string; content: string } | null> {
  if (hasElectronApi() && window.albumsAPI) {
    const result: OpenProjectResult = await window.albumsAPI.openProject();
    if (result.opened && typeof result.content === 'string') {
      return { name: result.name ?? 'project.json', content: result.content };
    }
    return null;
  }

  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.style.display = 'none';
    document.body.appendChild(input);

    let settled = false;
    const cleanup = () => {
      window.removeEventListener('focus', onWindowFocus);
      input.remove();
    };
    const finish = (value: { name: string; content: string } | null) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(value);
    };
    const onWindowFocus = () => {
      window.setTimeout(() => {
        if (!settled) finish(null);
      }, 450);
    };

    window.addEventListener('focus', onWindowFocus);
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      if (!file) {
        finish(null);
        return;
      }
      void file
        .text()
        .then((content) => finish({ name: file.name, content }))
        .catch(() => finish(null));
    });
    input.click();
  });
}

/** Copy text using Electron's native clipboard, with web fallbacks. */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (hasElectronApi() && window.albumsAPI) {
    return window.albumsAPI.copyText(text);
  }
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the textarea fallback.
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand('copy');
    textarea.remove();
    return copied;
  } catch {
    return false;
  }
}
