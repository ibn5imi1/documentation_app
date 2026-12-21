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
  employees: {
    list: () => ipcRenderer.invoke('employees:list'),
    save: (emp) => ipcRenderer.invoke('employees:save', emp),
    remove: (id) => ipcRenderer.invoke('employees:delete', id),
  },
  attendance: {
    day: (date) => ipcRenderer.invoke('attendance:day', date), // { employeeId: 'present' | 'absent' | 'leave' }
    set: (date, employeeId, status) => ipcRenderer.invoke('attendance:set', date, employeeId, status), // status = null للمسح
    range: (from, to) => ipcRenderer.invoke('attendance:range', from, to), // [{ date, employeeId, status }]
    month: (year, month) => ipcRenderer.invoke('attendance:month', year, month), // [{ date, employeeId, status }]
    fillMonth: (year, month) => ipcRenderer.invoke('attendance:fill-month', year, month),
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
    add: (opts) => ipcRenderer.invoke('files:add', opts), // opts: { multiple: false } لملف واحد
    open: (stored) => ipcRenderer.invoke('files:open', stored),
    download: (stored, fileName) => ipcRenderer.invoke('files:download', stored, fileName),
    remove: (stored) => ipcRenderer.invoke('files:remove', stored),
    saveExcel: (fileName, bytes) => ipcRenderer.invoke('files:save-excel', fileName, bytes), // يُرجع المسار أو null
    image: (stored) => ipcRenderer.invoke('files:image', stored), // صورة كـ data URL
    // add({ multiple: false, images: true }) لاختيار صورة واحدة
  },
});

contextBridge.exposeInMainWorld('appInfo', {
  platform: process.platform,
});
