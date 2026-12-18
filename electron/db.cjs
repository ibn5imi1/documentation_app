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
`;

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
      return set;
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
      try {
        rows = src.prepare('SELECT * FROM records').all();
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
        if (mode === 'replace') db.exec('DELETE FROM records');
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
      });
      return { added, skipped, files };
    },

    close() {
      db.close();
    },
  };
}

module.exports = { createStore };
