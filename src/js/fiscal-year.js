// السنة المالية: قائمة السنوات والسنة المختارة (تُحفظ على الجهاز)
const KEY_LIST = 'fiscalYears';
const KEY_CURRENT = 'fiscalYear';
const thisYear = new Date().getFullYear();

function load() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY_LIST) || '[]').filter(Number.isInteger);
    return list.length ? list : [thisYear];
  } catch {
    return [thisYear];
  }
}

let years = load();
let current = Number(localStorage.getItem(KEY_CURRENT)) || thisYear;
if (!years.includes(current)) years.push(current);
years.sort((a, b) => b - a);

const save = () => {
  localStorage.setItem(KEY_LIST, JSON.stringify(years));
  localStorage.setItem(KEY_CURRENT, String(current));
};
save();

export const isValidYear = (y) => Number.isInteger(y) && y >= 1900 && y <= 2200;
export const getFiscalYears = () => [...years];
export const getFiscalYear = () => current;

export function addFiscalYear(y) {
  if (!isValidYear(y)) return false;
  if (!years.includes(y)) {
    years.push(y);
    years.sort((a, b) => b - a);
    save();
  }
  return true;
}

// تغيير السنة يُبلغ كل الصفحات المفتوحة عبر حدث fiscalyearchange
export function setFiscalYear(y) {
  if (!addFiscalYear(y) || y === current) return;
  current = y;
  save();
  window.dispatchEvent(new CustomEvent('fiscalyearchange', { detail: { year: y } }));
}
