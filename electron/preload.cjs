const { contextBridge, ipcRenderer } = require('electron');

// الوظائف المتاحة للواجهة عبر window.api
contextBridge.exposeInMainWorld('api', {
  records: {
    // filters: { year, from, to, num }
    list: (collection, filters) => ipcRenderer.invoke('records:list', collection, filters),
    years: () => ipcRenderer.invoke('records:years'),
    save: (collection, record) => ipcRenderer.invoke('records:save', collection, record),
    remove: (collection, id) => ipcRenderer.invoke('records:delete', collection, id),
  },
  backup: {
    export: () => ipcRenderer.invoke('backup:export'),
    import: (mode) => ipcRenderer.invoke('backup:import', mode), // 'merge' | 'replace'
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
