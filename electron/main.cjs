const { app, BrowserWindow, ipcMain, dialog, shell } = require("electron");
const path = require("node:path");
const fs = require("node:fs/promises");
const crypto = require("node:crypto");

// ===== التخزين المحلي =====
// البيانات تُحفظ في مجلد بيانات التطبيق (userData):
//   data.json      كل السجلات
//   attachments/   نسخ من الملفات المرفقة
const dataDir = () => app.getPath("userData");
const dbFile = () => path.join(dataDir(), "data.json");
const attachmentsDir = () => path.join(dataDir(), "attachments");

async function readDb() {
  try {
    return JSON.parse(await fs.readFile(dbFile(), "utf8"));
  } catch {
    return {};
  }
}

async function writeDb(db) {
  const tmp = dbFile() + ".tmp";
  await fs.writeFile(tmp, JSON.stringify(db, null, 2), "utf8");
  await fs.rename(tmp, dbFile()); // كتابة آمنة: لا يتلف الملف لو انقطع التطبيق أثناء الحفظ
}

// اسم الملف المخزّن يُولّده التطبيق فقط، ونرفض أي اسم آخر لمنع الوصول لملفات خارج المجلد
function storedPath(stored) {
  if (
    typeof stored !== "string" ||
    !/^[a-f0-9-]{36}(\.[\w]{1,10})?$/i.test(stored)
  ) {
    throw new Error("اسم ملف غير صالح");
  }
  return path.join(attachmentsDir(), stored);
}

function registerIpc() {
  ipcMain.handle("records:list", async (_e, collection) => {
    const db = await readDb();
    return db[collection] || [];
  });

  ipcMain.handle("records:save", async (_e, collection, record) => {
    const db = await readDb();
    const list = db[collection] || [];
    const now = new Date().toISOString();
    let saved;
    const idx = record.id ? list.findIndex((r) => r.id === record.id) : -1;
    if (idx >= 0) {
      saved = { ...list[idx], ...record, updatedAt: now };
      list[idx] = saved;
    } else {
      saved = {
        ...record,
        id: crypto.randomUUID(),
        createdAt: now,
        updatedAt: now,
      };
      list.push(saved);
    }
    db[collection] = list;
    await writeDb(db);
    return saved;
  });

  ipcMain.handle("records:delete", async (_e, collection, id) => {
    const db = await readDb();
    const list = db[collection] || [];
    const record = list.find((r) => r.id === id);
    db[collection] = list.filter((r) => r.id !== id);
    await writeDb(db);
    for (const f of record?.attachments || []) {
      await fs.rm(storedPath(f.stored), { force: true });
    }
    return true;
  });

  // اختيار ملفات ونسخها إلى مجلد المرفقات
  ipcMain.handle("files:add", async (e) => {
    const win = BrowserWindow.fromWebContents(e.sender);
    const { canceled, filePaths } = await dialog.showOpenDialog(win, {
      title: "اختر الملفات",
      properties: ["openFile", "multiSelections"],
    });
    if (canceled) return [];

    await fs.mkdir(attachmentsDir(), { recursive: true });
    const added = [];
    for (const src of filePaths) {
      const ext = path.extname(src).toLowerCase();
      const stored =
        crypto.randomUUID() + (/^\.[\w]{1,10}$/.test(ext) ? ext : "");
      await fs.copyFile(src, storedPath(stored));
      const { size } = await fs.stat(src);
      added.push({
        id: crypto.randomUUID(),
        name: path.basename(src, path.extname(src)), // الاسم بدون الامتداد
        ext: ext.replace(".", ""),
        size,
        stored,
        addedAt: new Date().toISOString(),
      });
    }
    return added;
  });

  // فتح الملف بالبرنامج الافتراضي (وورد، إكسل، ...)
  ipcMain.handle("files:open", async (_e, stored) => {
    const err = await shell.openPath(storedPath(stored));
    if (err) throw new Error(err);
    return true;
  });

  // تحميل: حفظ نسخة في المكان الذي يختاره المستخدم
  ipcMain.handle("files:download", async (e, stored, fileName) => {
    const win = BrowserWindow.fromWebContents(e.sender);
    const { canceled, filePath } = await dialog.showSaveDialog(win, {
      title: "حفظ الملف",
      defaultPath: path.join(
        app.getPath("downloads"),
        path.basename(String(fileName)),
      ),
    });
    if (canceled || !filePath) return false;
    await fs.copyFile(storedPath(stored), filePath);
    return true;
  });

  ipcMain.handle("files:remove", async (_e, stored) => {
    await fs.rm(storedPath(stored), { force: true });
    return true;
  });
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: "التوثيق",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    win.loadURL(devUrl);
    win.webContents.openDevTools({ mode: "detach" });
  } else {
    win.loadFile(path.join(__dirname, "..", "dist", "index.html"));
  }
}

app.whenReady().then(() => {
  registerIpc();
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
