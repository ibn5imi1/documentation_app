// أيقونة لكل نوع ملف: ورقة بلون النوع وعليها اختصاره
const types = [
  { exts: ['doc', 'docx', 'odt', 'rtf'], label: 'W', color: '#2b579a', kind: 'وورد' },
  { exts: ['xls', 'xlsx', 'xlsm', 'ods', 'csv'], label: 'X', color: '#217346', kind: 'إكسل' },
  { exts: ['ppt', 'pptx', 'odp'], label: 'P', color: '#d24726', kind: 'باوربوينت' },
  { exts: ['pdf'], label: 'PDF', color: '#e5252a', kind: 'PDF' },
  { exts: ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg', 'tif', 'tiff', 'heic'], label: 'IMG', color: '#8b5cf6', kind: 'صورة', image: true },
  { exts: ['zip', 'rar', '7z', 'tar', 'gz'], label: 'ZIP', color: '#a16207', kind: 'ملف مضغوط' },
  { exts: ['txt', 'md'], label: 'TXT', color: '#475569', kind: 'نص' },
  { exts: ['mp4', 'mov', 'avi', 'mkv'], label: 'VID', color: '#0891b2', kind: 'فيديو' },
  { exts: ['mp3', 'wav', 'm4a', 'ogg'], label: 'AUD', color: '#db2777', kind: 'صوت' },
];

const fallback = { label: 'FILE', color: '#64748b', kind: 'ملف' };

export function fileType(ext = '') {
  const e = ext.toLowerCase();
  return types.find((t) => t.exts.includes(e)) || { ...fallback, label: e ? e.slice(0, 4).toUpperCase() : fallback.label };
}

export function fileIcon(ext, size = 40) {
  const t = fileType(ext);
  const fontSize = t.label.length > 2 ? 7.5 : 11;
  // الصور: رسم صغير لجبل وشمس بدل النص
  const badge = t.image
    ? `<rect x="5" y="17" width="22" height="13" rx="2.5" fill="${t.color}"/>
       <circle cx="11" cy="21" r="1.8" fill="#fff"/>
       <path d="M7 28.5l5.5-5 3.5 3 4-4.5 5 6.5z" fill="#fff"/>`
    : `<rect x="3" y="17" width="26" height="13" rx="2.5" fill="${t.color}"/>
       <text x="16" y="26.5" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-weight="700" font-size="${fontSize}" fill="#fff" direction="ltr">${t.label}</text>`;

  return `<svg class="file-icon" width="${size}" height="${size}" viewBox="0 0 32 36" aria-hidden="true">
    <path d="M7 1h13l9 9v22a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V4a3 3 0 0 1 3-3z" fill="#fff" stroke="#dbe1ea"/>
    <path d="M20 1v6a3 3 0 0 0 3 3h6" fill="${t.color}" opacity=".18"/>
    ${badge}
  </svg>`;
}

export function formatSize(bytes = 0) {
  if (bytes < 1024) return `${bytes} بايت`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} ك.ب`;
  return `${(bytes / 1024 ** 2).toFixed(1)} م.ب`;
}
