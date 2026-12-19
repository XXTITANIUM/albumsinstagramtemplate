import {
  app,
  BrowserWindow,
  clipboard,
  dialog,
  ipcMain,
  Menu,
  shell,
  type OpenDialogOptions,
  type SaveDialogOptions,
} from 'electron';
import { promises as fs } from 'node:fs';
import path from 'node:path';

const isMac = process.platform === 'darwin';
const devServerUrl = process.env.VITE_DEV_SERVER_URL;

// Allow tests and portable setups to isolate Chromium storage (autosave, caches).
const customUserData = process.env.ALBUMS_STUDIO_USER_DATA?.trim();
if (customUserData) {
  app.setPath('userData', path.resolve(customUserData));
}

let mainWindow: BrowserWindow | null = null;

interface SavePngPayload {
  defaultName: string;
  dataUrl: string;
}

interface SavePngSequencePayload {
  files: Array<{ name: string; dataUrl: string }>;
}

interface SaveProjectPayload {
  defaultName: string;
  content: string;
}

interface SaveMp4Payload {
  defaultName: string;
  dataUrl: string;
}

type VideoFormat = 'mp4' | 'webm';

interface SaveVideoPayload extends SaveMp4Payload {
  format?: VideoFormat;
}

function safeName(name: string, fallback: string): string {
  const base = path.basename(String(name || '')).replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-').trim();
  return base.length > 0 ? base.slice(0, 140) : fallback;
}

function decodePngDataUrl(dataUrl: string): Buffer {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/png;base64,')) {
    throw new Error('The export did not produce a valid PNG image.');
  }
  return Buffer.from(dataUrl.slice('data:image/png;base64,'.length), 'base64');
}

function decodeMp4DataUrl(dataUrl: string): Buffer {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:video/mp4;base64,')) {
    throw new Error('The export did not produce a valid MP4 video.');
  }
  const mp4 = Buffer.from(dataUrl.slice('data:video/mp4;base64,'.length), 'base64');
  if (
    mp4.length < 16 ||
    mp4.subarray(4, 8).toString('latin1') !== 'ftyp' ||
    !mp4.includes(Buffer.from('moov')) ||
    !mp4.includes(Buffer.from('mdat'))
  ) {
    throw new Error('The export did not produce a valid MP4 video.');
  }
  return mp4;
}

function decodeWebmDataUrl(dataUrl: string): Buffer {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:video/webm;base64,')) {
    throw new Error('The export did not produce a valid WebM video.');
  }
  const webm = Buffer.from(dataUrl.slice('data:video/webm;base64,'.length), 'base64');
  // EBML magic bytes 1A 45 DF A3 identify every WebM/Matroska container.
  if (webm.length < 16 || webm[0] !== 0x1a || webm[1] !== 0x45 || webm[2] !== 0xdf || webm[3] !== 0xa3) {
    throw new Error('The export did not produce a valid WebM video.');
  }
  return webm;
}

function decodeVideoDataUrl(dataUrl: string, format: VideoFormat): Buffer {
  return format === 'webm' ? decodeWebmDataUrl(dataUrl) : decodeMp4DataUrl(dataUrl);
}

function showSaveDialog(options: SaveDialogOptions) {
  return mainWindow
    ? dialog.showSaveDialog(mainWindow, options)
    : dialog.showSaveDialog(options);
}

function showOpenDialog(options: OpenDialogOptions) {
  return mainWindow
    ? dialog.showOpenDialog(mainWindow, options)
    : dialog.showOpenDialog(options);
}

function registerIpcHandlers(): void {
  ipcMain.handle('file:save-png', async (_event, payload: SavePngPayload) => {
    const png = decodePngDataUrl(payload.dataUrl);
    const fileName = safeName(payload.defaultName, 'slide.png');
    const result = await showSaveDialog({
      title: 'Export slide as PNG',
      defaultPath: fileName.endsWith('.png') ? fileName : `${fileName}.png`,
      buttonLabel: 'Export PNG',
      filters: [{ name: 'PNG image', extensions: ['png'] }],
    });

    if (result.canceled || !result.filePath) {
      return { saved: false, canceled: true };
    }

    await fs.writeFile(result.filePath, png);
    return { saved: true, path: result.filePath };
  });

  ipcMain.handle('file:save-mp4', async (_event, payload: SaveMp4Payload) => {
    const mp4 = decodeMp4DataUrl(payload.dataUrl);
    const fileName = safeName(payload.defaultName, 'slide.mp4');
    const result = await showSaveDialog({
      title: 'Export slide as MP4 video',
      defaultPath: fileName.toLowerCase().endsWith('.mp4') ? fileName : `${fileName}.mp4`,
      buttonLabel: 'Export MP4',
      filters: [{ name: 'MP4 video', extensions: ['mp4'] }],
    });

    if (result.canceled || !result.filePath) {
      return { saved: false, canceled: true };
    }

    await fs.writeFile(result.filePath, mp4);
    return { saved: true, path: result.filePath };
  });

  ipcMain.handle('file:save-video', async (_event, payload: SaveVideoPayload) => {
    const format: VideoFormat = payload.format === 'webm' ? 'webm' : 'mp4';
    const data = decodeVideoDataUrl(payload.dataUrl, format);
    const extension = `.${format}`;
    const fallback = `slide.${format}`;
    const fileName = safeName(payload.defaultName, fallback);
    const label = format === 'webm' ? 'WebM' : 'MP4';
    const result = await showSaveDialog({
      title: `Export as ${label} video`,
      defaultPath: fileName.toLowerCase().endsWith(extension) ? fileName : `${fileName}${extension}`,
      buttonLabel: `Export ${label}`,
      filters: [{ name: `${label} video`, extensions: [format] }],
    });

    if (result.canceled || !result.filePath) {
      return { saved: false, canceled: true };
    }

    await fs.writeFile(result.filePath, data);
    return { saved: true, path: result.filePath };
  });

  ipcMain.handle('file:save-png-sequence', async (_event, payload: SavePngSequencePayload) => {
    if (!Array.isArray(payload.files) || payload.files.length === 0) {
      throw new Error('There are no slides to export.');
    }

    const result = await showOpenDialog({
      title: 'Choose a folder for the carousel PNGs',
      buttonLabel: 'Export carousel here',
      properties: ['openDirectory', 'createDirectory'],
    });

    if (result.canceled || result.filePaths.length === 0) {
      return { saved: false, canceled: true };
    }

    const directory = result.filePaths[0];
    await fs.mkdir(directory, { recursive: true });

    for (const file of payload.files) {
      const png = decodePngDataUrl(file.dataUrl);
      const name = safeName(file.name, 'slide.png');
      await fs.writeFile(path.join(directory, name.endsWith('.png') ? name : `${name}.png`), png);
    }

    return { saved: true, directory, count: payload.files.length };
  });

  ipcMain.handle('file:save-project', async (_event, payload: SaveProjectPayload) => {
    const suggested = safeName(payload.defaultName, 'albums-collector-project.json');
    const result = await showSaveDialog({
      title: 'Save project',
      defaultPath: suggested.endsWith('.json') ? suggested : `${suggested}.json`,
      buttonLabel: 'Save project',
      filters: [{ name: 'Albums Collector project', extensions: ['json'] }],
    });

    if (result.canceled || !result.filePath) {
      return { saved: false, canceled: true };
    }

    await fs.writeFile(result.filePath, payload.content, 'utf8');
    return { saved: true, path: result.filePath };
  });

  ipcMain.handle('file:open-project', async () => {
    const result = await showOpenDialog({
      title: 'Open project',
      buttonLabel: 'Open project',
      properties: ['openFile'],
      filters: [{ name: 'Albums Collector project', extensions: ['json'] }],
    });

    if (result.canceled || result.filePaths.length === 0) {
      return { opened: false, canceled: true };
    }

    const filePath = result.filePaths[0];
    const content = await fs.readFile(filePath, 'utf8');
    return {
      opened: true,
      name: path.basename(filePath),
      path: filePath,
      content,
    };
  });

  ipcMain.handle('clipboard:write', (_event, text: string) => {
    clipboard.writeText(String(text ?? ''));
    return true;
  });
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1520,
    height: 980,
    minWidth: 1120,
    minHeight: 720,
    show: false,
    backgroundColor: '#07080C',
    title: 'Albums Collector Studio',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    const currentUrl = mainWindow?.webContents.getURL();
    if (currentUrl && url !== currentUrl) {
      event.preventDefault();
    }
  });

  if (devServerUrl) {
    void mainWindow.loadURL(devServerUrl);
  } else {
    void mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();

if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  void app.whenReady().then(() => {
    registerIpcHandlers();

    if (process.platform === 'win32') {
      app.setAppUserModelId('com.albumscollector.studio');
    }

    if (isMac) {
      Menu.setApplicationMenu(
        Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]),
      );
    } else {
      Menu.setApplicationMenu(null);
    }

    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (!isMac) app.quit();
  });
}
