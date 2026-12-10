const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSetting: (key, value) => ipcRenderer.invoke('settings:set', key, value),
  readPhotoFolder: (folderPath) => ipcRenderer.invoke('photos:readFolder', folderPath),
  updateTray: () => ipcRenderer.invoke('tray:update'),
  getAppVersion: () => ipcRenderer.invoke('app:version'),
  checkForUpdates: () => ipcRenderer.invoke('app:checkUpdate'),
  openExternal: (url) => ipcRenderer.invoke('app:openExternal', url),
  syncPhotos: (photos) => ipcRenderer.invoke('photos:sync', photos),
  quitApp: () => ipcRenderer.invoke('app:quit'),

  onOpenSettings: (callback) => {
    const handler = () => callback();
    ipcRenderer.on('ui:openSettings', handler);
    return () => ipcRenderer.removeListener('ui:openSettings', handler);
  },

  onSettingsInit: (callback) => {
    const handler = (_e, settings) => callback(settings);
    ipcRenderer.on('settings:init', handler);
    return () => ipcRenderer.removeListener('settings:init', handler);
  },
  onSettingsUpdate: (callback) => {
    const handler = (_e, data) => callback(data);
    ipcRenderer.on('settings:update', handler);
    return () => ipcRenderer.removeListener('settings:update', handler);
  },
  onPhotosLoaded: (callback) => {
    const handler = (_e, photos) => callback(photos);
    ipcRenderer.on('photos:loaded', handler);
    return () => ipcRenderer.removeListener('photos:loaded', handler);
  },
  onSystemLock: (callback) => {
    const handler = () => callback();
    ipcRenderer.on('system:lock', handler);
    return () => ipcRenderer.removeListener('system:lock', handler);
  },
  onSystemUnlock: (callback) => {
    const handler = () => callback();
    ipcRenderer.on('system:unlock', handler);
    return () => ipcRenderer.removeListener('system:unlock', handler);
  },
  onSystemIdle: (callback) => {
    const handler = (_e, idle) => callback(idle);
    ipcRenderer.on('system:idle', handler);
    return () => ipcRenderer.removeListener('system:idle', handler);
  },
  onSystemResume: (callback) => {
    const handler = () => callback();
    ipcRenderer.on('system:resume', handler);
    return () => ipcRenderer.removeListener('system:resume', handler);
  },
});

contextBridge.exposeInMainWorld('isElectron', true);