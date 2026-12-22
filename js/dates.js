// 日期工具。日期一律用 'YYYY-MM-DD' 文字，用 UTC 计算，不受时区影响。
import { INTERNSHIP } from './config.js';

const DAY = 86400000;
const pad = (n) => String(n).padStart(2, '0');
const parse = (iso) => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const format = (ms) => { const d = new Date(ms); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; };

let fakeToday = null;
export const setToday = (iso) => { fakeToday = iso; };
export function today() {
  if (fakeToday) return fakeToday;
  const d = new Date(Date.now() - 4 * 3600000); // 凌晨 4 点前还算前一天，半夜补记才不会记到隔天
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const addDays = (iso, n) => format(parse(iso) + n * DAY);
export const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / DAY); // b - a
export const dow = (iso) => ((new Date(parse(iso)).getUTCDay() + 6) % 7) + 1; // 1 = 星期一 … 7 = 星期日
export const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && format(parse(s)) === s;

export function eachDay(from, to) {
  const out = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

// 第几周：第 1 周从实习第一天（星期一）开始
export const TOTAL_WEEKS = Math.ceil((diffDays(INTERNSHIP.start, INTERNSHIP.end) + 1) / 7);
export const weekOf = (iso) => Math.floor(diffDays(INTERNSHIP.start, iso) / 7) + 1;
export const weekStart = (n) => addDays(INTERNSHIP.start, (n - 1) * 7);
export const weekEnd = (n) => addDays(weekStart(n), 6);
export const inTerm = (iso) => iso >= INTERNSHIP.start && iso <= INTERNSHIP.end;
export const clampWeek = (n) => Math.min(TOTAL_WEEKS, Math.max(1, n));

// 把一段日期切成一周一周。跨月的那一周会按月份切开。
export function weeksIn(from, to) {
  const out = [];
  for (let n = weekOf(from); n <= weekOf(to); n++) {
    const a = weekStart(n) < from ? from : weekStart(n);
    const b = weekEnd(n) > to ? to : weekEnd(n);
    out.push({ no: n, from: a, to: b, partial: a !== weekStart(n) || b !== weekEnd(n) });
  }
  return out;
}

const ZH_DOW = ['', '一', '二', '三', '四', '五', '六', '日'];
const EN_DOW = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const EN_MON = ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const md = (iso) => iso.split('-').map(Number);

export const dowZh = (iso) => ZH_DOW[dow(iso)];
export const dowEn = (iso) => EN_DOW[dow(iso)];
export const dateZh = (iso) => { const [, m, d] = md(iso); return `${m} 月 ${d} 日`; };
export const dayNo = (iso) => md(iso)[2];
export const dateEn = (iso) => { const [, m, d] = md(iso); return `${d} ${EN_MON[m].slice(0, 3)}`; };
export const dateEnLong = (iso) => { const [y, m, d] = md(iso); return `${d} ${EN_MON[m]} ${y}`; };
export function rangeZh(a, b) {
  const [, m1, d1] = md(a); const [, m2, d2] = md(b);
  return m1 === m2 ? `${m1} 月 ${d1} 日至 ${d2} 日` : `${m1} 月 ${d1} 日至 ${m2} 月 ${d2} 日`;
}
export function rangeEn(a, b) {
  const [, m1, d1] = md(a); const [, m2] = md(b);
  if (a === b) return dateEn(a);
  return m1 === m2 ? `${d1} – ${dateEn(b)}` : `${dateEn(a)} – ${dateEn(b)}`;
}
export function untilZh(iso, from = today()) {
  const n = diffDays(from, iso);
  if (n === 0) return '今天截止';
  if (n === 1) return '明天截止';
  return n > 0 ? `还有 ${n} 天` : `过了 ${-n} 天`;
}
export const minutes = (hhmm) => { const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm || ''); return m ? +m[1] * 60 + +m[2] : null; };
