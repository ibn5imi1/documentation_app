const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs/promises');
const fsSync = require('node:fs');
const crypto = require('node:crypto');

// ===== التخزين المحلي =====
// البيانات تُحفظ في مجلد بيانات التطبيق (userData):
//   documentation.db  قاعدة بيانات SQLite (كل سجل صف مستقل)
//   attachments/      نسخ من الملفات المرفقة
const { createStore } = require('./db.cjs');
const dataDir = () => app.getPath('userData');
const attachmentsDir = () => path.join(dataDir(), 'attachments');
let store = null;

// اسم الملف المخزّن يُولّده التطبيق فقط، ونرفض أي اسم آخر لمنع الوصول لملفات خارج المجلد
function storedPath(stored) {
  if (typeof stored !== 'string' || !/^[a-f0-9-]{36}(\.[\w]{1,10})?$/i.test(stored)) {
    throw new Error('اسم ملف غير صالح');
  }
  return path.join(attachmentsDir(), stored);
}

// ===== إنشاء نسخة احتياطية: مجلد فيه قاعدة البيانات والمرفقات =====
const BACKUP_DB = 'documentation.db';
const stamp = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`;
};

async function createBackup(parentDir, label = 'نسخة-احتياطية') {
  const folder = path.join(parentDir, `التوثيق-${label}-${stamp()}`);
  await fs.mkdir(path.join(folder, 'attachments'), { recursive: true });
  store.backupTo(path.join(folder, BACKUP_DB));
  for (const stored of store.allStoredFiles()) {
    const from = storedPath(stored);
    if (fsSync.existsSync(from)) await fs.copyFile(from, path.join(folder, 'attachments', stored));
  }
  return folder;
}

const IMAGE_EXTS = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp'];

const winOf = (e) => BrowserWindow.fromWebContents(e.sender);

function registerIpc() {
  // أزرار شريط العنوان المخصص
  ipcMain.on('window:minimize', (e) => winOf(e)?.minimize());
  ipcMain.on('window:toggle-maximize', (e) => {
    const w = winOf(e);
    if (w) w.isMaximized() ? w.unmaximize() : w.maximize();
  });
  ipcMain.on('window:close', (e) => winOf(e)?.close());
  ipcMain.handle('window:is-maximized', (e) => !!winOf(e)?.isMaximized());

  // ===== السجلات (كل عملية تلمس سجلاً واحداً فقط) =====
  ipcMain.handle('records:list', (_e, collection, filters) => store.list(collection, filters || {}));
  ipcMain.handle('records:years', () => store.years());
  ipcMain.handle('records:save', (_e, collection, record) => store.save(collection, record));
  ipcMain.handle('records:delete', async (_e, _collection, id) => {
    const record = store.remove(id);
    for (const f of record?.attachments || []) {
      await fs.rm(storedPath(f.stored), { force: true });
    }
    return true;
  });

  // ===== الموظفون والحضور =====
  ipcMain.handle('employees:list', () => store.employees());
  ipcMain.handle('employees:save', async (_e, emp) => {
    const { saved, oldPhoto } = store.saveEmployee(emp);
    if (oldPhoto) await fs.rm(storedPath(oldPhoto), { force: true }); // الصورة القديمة بعد استبدالها
    return saved;
  });
  ipcMain.handle('employees:delete', async (_e, id) => {
    const emp = store.removeEmployee(id);
    if (emp?.photo) await fs.rm(storedPath(emp.photo), { force: true });
    return true;
  });
  ipcMain.handle('attendance:day', (_e, date) => store.attendanceDay(date));
  ipcMain.handle('attendance:range', (_e, from, to) => store.attendanceRange(from, to));
  ipcMain.handle('attendance:month', (_e, year, month) => store.attendanceMonth(year, month));
  ipcMain.handle('attendance:set', (_e, date, employeeId, status) => store.setAttendance(date, employeeId, status));
  ipcMain.handle('attendance:fill-month', (_e, year, month) => store.fillMonth(year, month));

  // ===== النسخ الاحتياطي =====
  ipcMain.handle('backup:export', async (e) => {
    const { canceled, filePaths } = await dialog.showOpenDialog(winOf(e), {
      title: 'اختر مكان حفظ النسخة الاحتياطية',
      properties: ['openDirectory', 'createDirectory'],
    });
    if (canceled || !filePaths[0]) return null;
    const folder = await createBackup(filePaths[0]);
    return { folder };
  });

  ipcMain.handle('backup:import', async (e, mode) => {
    if (!['merge', 'replace'].includes(mode)) throw new Error('نوع استيراد غير صالح');
    const { canceled, filePaths } = await dialog.showOpenDialog(winOf(e), {
      title: 'اختر مجلد النسخة الاحتياطية',
      properties: ['openDirectory'],
    });
    if (canceled || !filePaths[0]) return null;

    const srcDir = filePaths[0];
    const srcDb = path.join(srcDir, BACKUP_DB);
    if (!fsSync.existsSync(srcDb)) throw new Error('هذا المجلد ليس نسخة احتياطية من التوثيق');

    // قبل الاستبدال: نسخة احتياطية تلقائية من البيانات الحالية للأمان
    let safety = null;
    if (mode === 'replace') {
      const dir = path.join(dataDir(), 'backups');
      await fs.mkdir(dir, { recursive: true });
      safety = await createBackup(dir, 'قبل-الاستبدال');
    }

    const result = store.importFrom(srcDb, mode);

    // نسخ مرفقات السجلات المستوردة
    await fs.mkdir(attachmentsDir(), { recursive: true });
    for (const stored of result.files) {
      const from = path.join(srcDir, 'attachments', path.basename(stored));
      const to = storedPath(stored);
      if (fsSync.existsSync(from) && !fsSync.existsSync(to)) await fs.copyFile(from, to);
    }

    // بعد الاستبدال: حذف مرفقات لم تعد مستخدمة
    if (mode === 'replace') {
      const used = store.allStoredFiles();
      for (const name of await fs.readdir(attachmentsDir())) {
        if (!used.has(name)) await fs.rm(path.join(attachmentsDir(), name), { force: true });
      }
    }
    return { added: result.added, skipped: result.skipped, safety };
  });

  // اختيار ملفات ونسخها إلى مجلد المرفقات
  ipcMain.handle('files:add', async (e, opts = {}) => {
    const win = BrowserWindow.fromWebContents(e.sender);
    const { canceled, filePaths } = await dialog.showOpenDialog(win, {
      title: opts.multiple === false ? 'اختر الملف' : 'اختر الملفات',
      properties: opts.multiple === false ? ['openFile'] : ['openFile', 'multiSelections'],
      ...(opts.images ? { filters: [{ name: 'الصور', extensions: IMAGE_EXTS }] } : {}),
    });
    if (canceled) return [];

    await fs.mkdir(attachmentsDir(), { recursive: true });
    const added = [];
    for (const src of filePaths) {
      const ext = path.extname(src).toLowerCase();
      const stored = crypto.randomUUID() + (/^\.[\w]{1,10}$/.test(ext) ? ext : '');
      await fs.copyFile(src, storedPath(stored));
      const { size } = await fs.stat(src);
      added.push({
        id: crypto.randomUUID(),
        name: path.basename(src, path.extname(src)), // الاسم بدون الامتداد
        ext: ext.replace('.', ''),
        size,
        stored,
        addedAt: new Date().toISOString(),
      });
    }
    return added;
  });

  // فتح الملف بالبرنامج الافتراضي (وورد، إكسل، ...)
  ipcMain.handle('files:open', async (_e, stored) => {
    const err = await shell.openPath(storedPath(stored));
    if (err) throw new Error(err);
    return true;
  });

  // تحميل: حفظ نسخة في المكان الذي يختاره المستخدم
  ipcMain.handle('files:download', async (e, stored, fileName) => {
    const win = BrowserWindow.fromWebContents(e.sender);
    const { canceled, filePath } = await dialog.showSaveDialog(win, {
      title: 'حفظ الملف',
      defaultPath: path.join(app.getPath('downloads'), path.basename(String(fileName))),
    });
    if (canceled || !filePath) return false;
    await fs.copyFile(storedPath(stored), filePath);
    return true;
  });

  // حفظ ملف Excel المُصدَّر في المكان الذي يختاره المستخدم
  ipcMain.handle('files:save-excel', async (e, fileName, bytes) => {
    const { canceled, filePath } = await dialog.showSaveDialog(winOf(e), {
      title: 'حفظ ملف Excel',
      defaultPath: path.join(app.getPath('documents'), path.basename(String(fileName))),
      filters: [{ name: 'Excel', extensions: ['xlsx'] }],
    });
    if (canceled || !filePath) return null;
    await fs.writeFile(filePath, Buffer.from(bytes));
    return filePath;
  });

  // عرض صورة مخزنة (صورة الموظف) داخل الواجهة
  ipcMain.handle('files:image', async (_e, stored) => {
    const ext = path.extname(String(stored)).slice(1).toLowerCase();
    if (!IMAGE_EXTS.includes(ext)) return null;
    const file = storedPath(stored);
    if (!fsSync.existsSync(file)) return null;
    const mime = ext === 'jpg' ? 'jpeg' : ext;
    return `data:image/${mime};base64,${(await fs.readFile(file)).toString('base64')}`;
  });

  ipcMain.handle('files:remove', async (_e, stored) => {
    await fs.rm(storedPath(stored), { force: true });
    return true;
  });
}

const isMac = process.platform === 'darwin';
const devUrl = process.env.VITE_DEV_SERVER_URL;
const iconPath = path.join(__dirname, '..', 'build', 'icon.png');
const SPLASH_MIN_MS = 3500; // أقل مدة لظهور شاشة الانطلاق

// تحميل صفحة من خادم التطوير أو من ملفات البناء
function loadPage(win, page) {
  if (devUrl) return win.loadURL(new URL(page, devUrl + '/').toString());
  return win.loadFile(path.join(__dirname, '..', 'dist', page));
}

// ===== شاشة الانطلاق =====
function createSplash() {
  const splash = new BrowserWindow({
    width: 560,
    height: 400,
    frame: false,
    resizable: false,
    maximizable: false,
    center: true,
    show: false,
    backgroundColor: '#fffaf3',
    icon: iconPath,
    webPreferences: { contextIsolation: true, nodeIntegration: false },
  });
  splash.once('ready-to-show', () => splash.show());
  loadPage(splash, 'splash.html');
  return splash;
}

// ===== النافذة الرئيسية =====
function createWindow(splash) {
  const startedAt = Date.now();
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: 'التوثيق',
    show: false, // تظهر بعد انتهاء شاشة الانطلاق
    frame: isMac, // بدون شريط النظام على ويندوز ولينكس (نستخدم شريطنا)
    titleBarStyle: isMac ? 'hidden' : undefined,
    backgroundColor: '#f9f7f3',
    icon: iconPath,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.once('ready-to-show', () => {
    const wait = Math.max(0, SPLASH_MIN_MS - (Date.now() - startedAt));
    setTimeout(() => {
      win.show();
      if (splash && !splash.isDestroyed()) splash.close();
      if (devUrl) win.webContents.openDevTools({ mode: 'detach' });
    }, wait);
  });

  // إبلاغ الواجهة بتغيّر حالة التكبير لتبديل أيقونة الزر
  const sendMax = () => win.webContents.send('window:maximized', win.isMaximized());
  win.on('maximize', sendMax);
  win.on('unmaximize', sendMax);

  loadPage(win, 'index.html');
}

app.whenReady().then(() => {
  store = createStore(dataDir());
  registerIpc();
  createWindow(createSplash());
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('will-quit', () => store?.close());

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
