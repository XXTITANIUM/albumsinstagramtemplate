export interface SavePngResult {
  saved: boolean;
  canceled?: boolean;
  path?: string;
}

export interface SavePngSequenceResult {
  saved: boolean;
  canceled?: boolean;
  directory?: string;
  count?: number;
}

export interface OpenProjectResult {
  opened: boolean;
  canceled?: boolean;
  name?: string;
  path?: string;
  content?: string;
}

export interface AlbumsAPI {
  isElectron: boolean;
  savePng: (payload: { defaultName: string; dataUrl: string }) => Promise<SavePngResult>;
  savePngSequence: (payload: {
    files: Array<{ name: string; dataUrl: string }>;
  }) => Promise<SavePngSequenceResult>;
  saveProject: (payload: { defaultName: string; content: string }) => Promise<SavePngResult>;
  openProject: () => Promise<OpenProjectResult>;
  copyText: (text: string) => Promise<boolean>;
}

declare global {
  interface Window {
    albumsAPI?: AlbumsAPI;
  }
}

export {};
