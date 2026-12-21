// ===== قاعدة البيانات (SQLite المدمج في Electron، بدون حزم إضافية) =====
// كل سجل صف مستقل: الحفظ والتعديل والحذف يلمس السجل نفسه فقط، لا الملف كله.
const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const BASE_KEYS = new Set(['id', 'number', 'date', 'entity', 'subject', 'attachments', 'createdAt', 'updatedAt']);

// "ت ب 12" ← 12
const numOf = (n) => {
  const m = /(\d+)\s*$/.exec(String(n || ''));
  return m ? Number(m[1]) : null;
};
const yearOf = (date) => (/^\d{4}/.test(date || '') ? Number(String(date).slice(0, 4)) : null);

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS records (
    id          TEXT PRIMARY KEY,
    collection  TEXT NOT NULL,
    number      TEXT NOT NULL,
    num         INTEGER,
    date        TEXT,
    year        INTEGER,
    entity      TEXT,
    subject     TEXT,
    extra       TEXT NOT NULL DEFAULT '{}',
    attachments TEXT NOT NULL DEFAULT '[]',
    created_at  TEXT,
    updated_at  TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_records_year_date ON records (collection, year, date);
  CREATE INDEX IF NOT EXISTS idx_records_year_num  ON records (collection, year, num);

  -- سجل الحضور: الموظفون + حالة كل موظف في كل يوم
  CREATE TABLE IF NOT EXISTS employees (
    id          TEXT PRIMARY KEY,
    name        TEXT NOT NULL,
    position    TEXT,
    photo       TEXT,
    created_at  TEXT,
    updated_at  TEXT
  );
  CREATE TABLE IF NOT EXISTS attendance (
    date        TEXT NOT NULL,
    employee_id TEXT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
    status      TEXT NOT NULL,
    PRIMARY KEY (date, employee_id)
  );
`;

const ATTENDANCE_STATUSES = new Set(['present', 'absent', 'leave']);
const isIsoDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ''));

const toEmployee = (row) => ({
  id: row.id,
  name: row.name,
  position: row.position || '',
  photo: row.photo || null,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

// هل الجدول موجود في قاعدة بيانات (النسخ الاحتياطية القديمة لا تحتوي جداول الحضور)
const hasTable = (db, name) => !!db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(name);

function openDb(file) {
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA);
  return db;
}

// صف ← سجل كما تستخدمه الواجهة
function toRecord(row) {
  return {
    ...JSON.parse(row.extra || '{}'),
    id: row.id,
    number: row.number,
    date: row.date || '',
    entity: row.entity || '',
    subject: row.subject || '',
    attachments: JSON.parse(row.attachments || '[]'),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// سجل ← قيم الصف
function toRow(collection, r) {
  const extra = Object.fromEntries(Object.entries(r).filter(([k]) => !BASE_KEYS.has(k)));
  return {
    id: r.id,
    collection,
    number: String(r.number || ''),
    num: numOf(r.number),
    date: r.date || '',
    year: yearOf(r.date),
    entity: r.entity || '',
    subject: r.subject || '',
    extra: JSON.stringify(extra),
    attachments: JSON.stringify(r.attachments || []),
    created_at: r.createdAt || null,
    updated_at: r.updatedAt || null,
  };
}

const UPSERT = `
  INSERT INTO records (id, collection, number, num, date, year, entity, subject, extra, attachments, created_at, updated_at)
  VALUES (:id, :collection, :number, :num, :date, :year, :entity, :subject, :extra, :attachments, :created_at, :updated_at)
  ON CONFLICT(id) DO UPDATE SET
    number = excluded.number, num = excluded.num, date = excluded.date, year = excluded.year,
    entity = excluded.entity, subject = excluded.subject, extra = excluded.extra,
    attachments = excluded.attachments, updated_at = excluded.updated_at`;

function transaction(db, fn) {
  db.exec('BEGIN');
  try {
    const res = fn();
    db.exec('COMMIT');
    return res;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

function createStore(dataDir) {
  fs.mkdirSync(dataDir, { recursive: true });
  const file = path.join(dataDir, 'documentation.db');
  const db = openDb(file);

  // ترحيل لمرة واحدة من data.json القديم
  const legacy = path.join(dataDir, 'data.json');
  if (fs.existsSync(legacy)) {
    const old = JSON.parse(fs.readFileSync(legacy, 'utf8') || '{}');
    const stmt = db.prepare(UPSERT);
    transaction(db, () => {
      for (const [collection, list] of Object.entries(old)) {
        for (const r of list || []) if (r?.id) stmt.run(toRow(collection, r));
      }
    });
    fs.renameSync(legacy, path.join(dataDir, `data.json.migrated-${Date.now()}`));
  }

  return {
    file,
    db,

    /** قائمة السجلات مع فلاتر اختيارية: السنة، من/إلى تاريخ، رقم التقرير */
    list(collection, { year, from, to, num } = {}) {
      const where = ['collection = :collection'];
      const params = { collection };
      if (year) { where.push('year = :year'); params.year = Number(year); }
      if (from) { where.push('date >= :from'); params.from = from; }
      if (to) { where.push('date <= :to'); params.to = to; }
      if (num !== undefined && num !== null && num !== '') { where.push('num = :num'); params.num = Number(num); }
      return db
        .prepare(`SELECT * FROM records WHERE ${where.join(' AND ')} ORDER BY date, num`)
        .all(params)
        .map(toRecord);
    },

    /** السنوات الموجودة في البيانات (لإضافتها لقائمة السنة المالية) */
    years() {
      return db.prepare('SELECT DISTINCT year FROM records WHERE year IS NOT NULL ORDER BY year DESC').all().map((r) => r.year);
    },

    get(id) {
      const row = db.prepare('SELECT * FROM records WHERE id = ?').get(id);
      return row ? toRecord(row) : null;
    },

    save(collection, record) {
      const now = new Date().toISOString();
      const existing = record.id ? this.get(record.id) : null;
      const saved = existing
        ? { ...existing, ...record, updatedAt: now }
        : { ...record, id: crypto.randomUUID(), createdAt: now, updatedAt: now };

      // منع تكرار نفس الرقم في نفس السنة
      const dup = db
        .prepare('SELECT id FROM records WHERE collection = ? AND number = ? AND year IS ? AND id <> ?')
        .get(collection, String(saved.number), yearOf(saved.date), saved.id);
      if (dup) throw new Error(`الرقم ${saved.number} مستخدم مسبقاً`);

      db.prepare(UPSERT).run(toRow(collection, saved));
      return saved;
    },

    remove(id) {
      const rec = this.get(id);
      db.prepare('DELETE FROM records WHERE id = ?').run(id);
      return rec;
    },

    /** كل المرفقات المستخدمة في كل السجلات */
    allStoredFiles() {
      const set = new Set();
      for (const row of db.prepare('SELECT attachments FROM records').all()) {
        for (const a of JSON.parse(row.attachments || '[]')) set.add(a.stored);
      }
      for (const row of db.prepare('SELECT photo FROM employees WHERE photo IS NOT NULL').all()) set.add(row.photo);
      return set;
    },

    // ===== الموظفون =====
    employees() {
      return db.prepare('SELECT * FROM employees ORDER BY created_at').all().map(toEmployee);
    },

    getEmployee(id) {
      const row = db.prepare('SELECT * FROM employees WHERE id = ?').get(id);
      return row ? toEmployee(row) : null;
    },

    saveEmployee(emp) {
      const name = String(emp?.name || '').trim();
      if (!name) throw new Error('اسم الموظف مطلوب');
      const now = new Date().toISOString();
      const existing = emp.id ? this.getEmployee(emp.id) : null;
      const saved = {
        id: existing?.id || crypto.randomUUID(),
        name,
        position: String(emp.position || '').trim(),
        photo: emp.photo || null,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };
      db.prepare(
        `INSERT INTO employees (id, name, position, photo, created_at, updated_at)
         VALUES (:id, :name, :position, :photo, :created_at, :updated_at)
         ON CONFLICT(id) DO UPDATE SET name = excluded.name, position = excluded.position,
           photo = excluded.photo, updated_at = excluded.updated_at`
      ).run({ id: saved.id, name, position: saved.position, photo: saved.photo, created_at: saved.createdAt, updated_at: now });
      return { saved, oldPhoto: existing?.photo && existing.photo !== saved.photo ? existing.photo : null };
    },

    /** حذف موظف مع كل سجلات حضوره، ويُرجع الموظف المحذوف (لحذف صورته) */
    removeEmployee(id) {
      const emp = this.getEmployee(id);
      db.prepare('DELETE FROM employees WHERE id = ?').run(id);
      return emp;
    },

    // ===== الحضور =====
    /** حالات الحضور ليوم معيّن: { employeeId: status } */
    attendanceDay(date) {
      if (!isIsoDate(date)) throw new Error('تاريخ غير صالح');
      const map = {};
      for (const row of db.prepare('SELECT employee_id, status FROM attendance WHERE date = ?').all(date)) map[row.employee_id] = row.status;
      return map;
    },

    /** كل حالات الحضور في شهر (month من 1 إلى 12) */
    attendanceMonth(year, month) {
      const prefix = `${Number(year)}-${String(Number(month)).padStart(2, '0')}-`;
      return db
        .prepare('SELECT date, employee_id AS employeeId, status FROM attendance WHERE date >= ? AND date <= ?')
        .all(prefix + '01', prefix + '31');
    },

    /** كل حالات الحضور بين تاريخين (للتقارير) */
    attendanceRange(from, to) {
      if (!isIsoDate(from) || !isIsoDate(to)) throw new Error('تاريخ غير صالح');
      return db
        .prepare('SELECT date, employee_id AS employeeId, status FROM attendance WHERE date >= ? AND date <= ?')
        .all(from, to);
    },

    /** تعيين حالة موظف في يوم (status = null يمسح الحالة) */
    setAttendance(date, employeeId, status) {
      if (!isIsoDate(date)) throw new Error('تاريخ غير صالح');
      if (status == null) {
        db.prepare('DELETE FROM attendance WHERE date = ? AND employee_id = ?').run(date, employeeId);
      } else {
        if (!ATTENDANCE_STATUSES.has(status)) throw new Error('حالة غير صالحة');
        db.prepare(
          'INSERT INTO attendance (date, employee_id, status) VALUES (?, ?, ?) ON CONFLICT(date, employee_id) DO UPDATE SET status = excluded.status'
        ).run(date, employeeId, status);
      }
      return true;
    },

    /** كل الموظفين حاضرون في كل أيام الشهر (month من 1 إلى 12) */
    fillMonth(year, month) {
      const y = Number(year);
      const m = Number(month);
      if (!Number.isInteger(y) || !Number.isInteger(m) || m < 1 || m > 12) throw new Error('شهر غير صالح');
      const days = new Date(y, m, 0).getDate();
      const ids = db.prepare('SELECT id FROM employees').all().map((r) => r.id);
      const stmt = db.prepare(
        "INSERT INTO attendance (date, employee_id, status) VALUES (?, ?, 'present') ON CONFLICT(date, employee_id) DO UPDATE SET status = 'present'"
      );
      transaction(db, () => {
        for (let d = 1; d <= days; d++) {
          const date = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          for (const id of ids) stmt.run(date, id);
        }
      });
      return { days, employees: ids.length };
    },

    // ===== النسخ الاحتياطي =====
    /** نسخة متسقة من قاعدة البيانات إلى ملف جديد */
    backupTo(targetFile) {
      db.exec(`VACUUM INTO '${targetFile.replace(/'/g, "''")}'`);
    },

    /**
     * استيراد من نسخة احتياطية.
     * mode = 'merge'  : إضافة السجلات الجديدة فقط (يتخطى الموجود أو المكرر)
     * mode = 'replace': حذف كل البيانات الحالية ثم إضافة بيانات النسخة
     * يُرجع { added, skipped, files } حيث files = المرفقات المطلوب نسخها
     */
    importFrom(sourceFile, mode) {
      const src = new DatabaseSync(sourceFile, { readOnly: true });
      let rows;
      let emps = [];
      let att = [];
      try {
        rows = src.prepare('SELECT * FROM records').all();
        if (hasTable(src, 'employees')) emps = src.prepare('SELECT * FROM employees').all();
        if (hasTable(src, 'attendance')) att = src.prepare('SELECT * FROM attendance').all();
      } finally {
        src.close();
      }
      const stmt = db.prepare(UPSERT);
      const exists = db.prepare('SELECT 1 FROM records WHERE id = ?');
      const dup = db.prepare('SELECT 1 FROM records WHERE collection = ? AND number = ? AND year IS ?');
      let added = 0;
      let skipped = 0;
      const files = [];

      transaction(db, () => {
        if (mode === 'replace') db.exec('DELETE FROM records; DELETE FROM attendance; DELETE FROM employees;');
        for (const row of rows) {
          if (mode === 'merge' && (exists.get(row.id) || dup.get(row.collection, row.number, row.year))) {
            skipped++;
            continue;
          }
          const { collection, ...rest } = row;
          stmt.run({ collection, ...rest });
          for (const a of JSON.parse(row.attachments || '[]')) files.push(a.stored);
          added++;
        }

        // الموظفون والحضور: الدمج يضيف الجديد فقط ولا يغيّر الموجود
        const empExists = db.prepare('SELECT 1 FROM employees WHERE id = ?');
        const empIns = db.prepare(
          'INSERT INTO employees (id, name, position, photo, created_at, updated_at) VALUES (:id, :name, :position, :photo, :created_at, :updated_at)'
        );
        for (const e of emps) {
          if (empExists.get(e.id)) { skipped++; continue; }
          empIns.run({ id: e.id, name: e.name, position: e.position, photo: e.photo, created_at: e.created_at, updated_at: e.updated_at });
          if (e.photo) files.push(e.photo);
          added++;
        }
        const attIns = db.prepare('INSERT OR IGNORE INTO attendance (date, employee_id, status) SELECT ?, ?, ? WHERE EXISTS (SELECT 1 FROM employees WHERE id = ?)');
        for (const a of att) attIns.run(a.date, a.employee_id, a.status, a.employee_id);
      });
      return { added, skipped, files };
    },

    close() {
      db.close();
    },
  };
}

module.exports = { createStore };
