const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  platform: process.platform,
  checkUpdates: () => ipcRenderer.send('check-updates'),
  onUpdate: (cb) => ipcRenderer.on('update-available', (_e, u) => cb(u)),
  onProgress: (cb) => { if (typeof cb === 'function') ipcRenderer.on('update-progress', (_e, p) => cb(p)); },
  onError: (cb) => ipcRenderer.on('update-error', () => cb()),
  installUpdate: () => ipcRenderer.send('install-update'),
  openExternal: (url) => ipcRenderer.send('open-external', url),
  quit: () => ipcRenderer.send('quit'),
});
