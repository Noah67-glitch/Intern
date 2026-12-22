// 文件名、下载、分享、备份。
import { S, get, merge, set, snapshot } from './store.js';
import { today } from './dates.js';

const upper = (s) => (s || '').trim().replace(/\s+/g, ' ').toUpperCase() || 'FULL NAME';
const safe = (s) => s.replace(/[\\/:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim();
// 照老师公告的命名规则
export const reportName = (period, pf) => safe(period.id === 'all' ? `FINAL REPORT MATERIAL_${upper(pf.name)}_${upper(pf.programme)}` : `${period.file} REPORT_${upper(pf.name)}_${upper(pf.programme)}`);
export const envName = (pf) => safe(`Working Environment _ ${upper(pf.name)}_${upper(pf.programme)}`);

export const TYPES = { docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', pdf: 'application/pdf', json: 'application/json', txt: 'text/plain' };
export function download(data, name, type) {
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  if (globalThis.saveFile) return globalThis.saveFile(blob, name); // 放在别的网页里显示时，由外面那层来存
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

// ── 备份 ──────────────────────────────────────────────
const toB64 = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
export const fromB64 = (b64, type) => { const bin = atob(b64); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); return type ? new Blob([u8], { type }) : u8; };

export async function packKv(list) {
  return Promise.all(list.map(async (r) => (r.v?.bytes instanceof Uint8Array ? { ...r, v: { ...r.v, bytes: undefined, b64: await toB64(new Blob([r.v.bytes])) } } : r)));
}
export const unpackKv = (list) => (list || []).map((r) => (r.v?.b64 ? { ...r, v: { ...r.v, b64: undefined, bytes: fromB64(r.v.b64) } } : r));

// 一段一段拼，照片很多也不会把手机的内存撑爆
export async function backupBlob() {
  const s = snapshot();
  const parts = [`{"app":"internlog","version":1,"savedAt":${JSON.stringify(new Date().toISOString())},"days":${JSON.stringify(s.days)},"fixes":${JSON.stringify(s.fixes)},"kv":${JSON.stringify(await packKv(s.kv))},"photos":[`];
  for (let i = 0; i < s.photos.length; i++) {
    const { blob, ...meta } = s.photos[i];
    parts.push(`${i ? ',' : ''}${JSON.stringify({ ...meta, b64: blob ? await toB64(blob) : undefined })}`);
  }
  parts.push(']}');
  return new Blob(parts, { type: TYPES.json });
}
export const backupName = () => `internlog backup ${today()}`;
export const markBackup = () => set('_backup', { at: today(), days: [...S.days.values()].filter((d) => !d.deleted).length });
export const lastBackup = () => get('_backup');

export async function restore(file) {
  let data;
  try { data = JSON.parse(await file.text()); } catch { throw new Error('这个文件读不懂，请选从这里导出的备份'); }
  if (data?.app !== 'internlog') throw new Error('这不是实习记录的备份文件');
  const photos = (data.photos || []).map(({ b64, ...m }) => ({ ...m, blob: b64 ? fromB64(b64, 'image/jpeg') : null }));
  return merge({ days: data.days, fixes: data.fixes, kv: unpackKv(data.kv), photos });
}
