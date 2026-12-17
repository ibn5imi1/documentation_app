const { contextBridge, ipcRenderer } = require('electron');

// الوظائف المتاحة للواجهة عبر window.api
contextBridge.exposeInMainWorld('api', {
  records: {
    list: (collection) => ipcRenderer.invoke('records:list', collection),
    save: (collection, record) => ipcRenderer.invoke('records:save', collection, record),
    remove: (collection, id) => ipcRenderer.invoke('records:delete', collection, id),
  },
  win: {
    minimize: () => ipcRenderer.send('window:minimize'),
    toggleMaximize: () => ipcRenderer.send('window:toggle-maximize'),
    close: () => ipcRenderer.send('window:close'),
    isMaximized: () => ipcRenderer.invoke('window:is-maximized'),
    onMaximizeChange: (cb) => ipcRenderer.on('window:maximized', (_e, isMax) => cb(isMax)),
  },
  files: {
    add: () => ipcRenderer.invoke('files:add'),
    open: (stored) => ipcRenderer.invoke('files:open', stored),
    download: (stored, fileName) => ipcRenderer.invoke('files:download', stored, fileName),
    remove: (stored) => ipcRenderer.invoke('files:remove', stored),
  },
});

contextBridge.exposeInMainWorld('appInfo', {
  platform: process.platform,
});
