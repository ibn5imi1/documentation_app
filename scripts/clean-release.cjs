// بعد البناء: إبقاء ملف documentation.exe فقط داخل مجلد release وحذف الباقي
const fs = require('node:fs');
const path = require('node:path');

const dir = path.join(__dirname, '..', 'release');
if (!fs.existsSync(dir)) process.exit(0);

for (const name of fs.readdirSync(dir)) {
  if (name.toLowerCase() === 'documentation.exe') continue;
  fs.rmSync(path.join(dir, name), { recursive: true, force: true });
}
console.log('✓ release/documentation.exe');
