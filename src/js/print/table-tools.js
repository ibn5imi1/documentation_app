import { icon } from '../icons.js';
import { alertDialog } from '../components/modal.js';
import { getFiscalYear } from '../fiscal-year.js';
import { exportToExcel } from './excel-export.js';
import { openPrintDesignerWith } from './print-designer.js';

/**
 * زرا "تصدير Excel" و"طباعة" لأي جدول.
 * كل صفحة تعطي دالة getData() تُرجع:
 *   { title, notes?: [نصوص], head: [عناوين], rows: [[قيم]], widths?: [عرض كل عمود بالحروف], fileName? }
 */
export function tableToolsHtml() {
  return `
    <div class="table-tools">
      <button type="button" class="btn btn-soft" data-tool="excel">${icon('excel', 18)} تصدير Excel</button>
      <button type="button" class="btn btn-soft" data-tool="print">${icon('printer', 18)} طباعة</button>
    </div>`;
}

const noData = () => alertDialog({ title: 'تنبيه', message: 'لا توجد بيانات في الجدول للتصدير أو الطباعة.', tone: 'error' });

// جدول HTML بسيط يُرسل إلى مصمم الطباعة
function buildTable({ head, rows }) {
  const table = document.createElement('table');
  const thead = table.createTHead().insertRow();
  head.forEach((h) => {
    const th = document.createElement('th');
    th.textContent = h;
    thead.append(th);
  });
  const body = table.createTBody();
  rows.forEach((r) => {
    const tr = body.insertRow();
    r.forEach((v) => (tr.insertCell().textContent = v ?? ''));
  });
  return table;
}

export async function runTableTool(tool, getData) {
  const data = await getData();
  if (!data || !data.rows?.length) return noData();
  const notes = data.notes ?? [];

  if (tool === 'excel') {
    return exportToExcel({
      fileName: data.fileName || data.title,
      sheetName: data.sheetName || data.title,
      title: data.title,
      notes,
      widths: data.widths ?? [],
      freezeHeader: true,
      tables: [{ head: data.head, body: data.rows.map((r) => r.map((v) => v ?? '')) }],
    });
  }
  if (tool === 'print') {
    return openPrintDesignerWith({
      title: data.title,
      notes,
      tables: [buildTable(data)],
      fields: { 'السنة المالية': String(getFiscalYear()) },
    });
  }
}

/** ربط الزرين داخل العنصر el */
export function bindTableTools(el, getData) {
  el.querySelectorAll('[data-tool]').forEach((b) => b.addEventListener('click', () => runTableTool(b.dataset.tool, getData)));
}
