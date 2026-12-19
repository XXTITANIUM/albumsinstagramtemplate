import { contextBridge, ipcRenderer } from 'electron';

const albumsAPI = {
  isElectron: true,
  savePng: (payload: { defaultName: string; dataUrl: string }) =>
    ipcRenderer.invoke('file:save-png', payload),
  saveMp4: (payload: { defaultName: string; dataUrl: string }) =>
    ipcRenderer.invoke('file:save-mp4', payload),
  saveVideo: (payload: { defaultName: string; dataUrl: string; format: 'mp4' | 'webm' }) =>
    ipcRenderer.invoke('file:save-video', payload),
  savePngSequence: (payload: { files: Array<{ name: string; dataUrl: string }> }) =>
    ipcRenderer.invoke('file:save-png-sequence', payload),
  saveProject: (payload: { defaultName: string; content: string }) =>
    ipcRenderer.invoke('file:save-project', payload),
  openProject: () => ipcRenderer.invoke('file:open-project'),
  copyText: (text: string) => ipcRenderer.invoke('clipboard:write', text),
};

contextBridge.exposeInMainWorld('albumsAPI', albumsAPI);
