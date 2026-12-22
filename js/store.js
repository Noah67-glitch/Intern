// 资料中心：启动时把资料读进内存，之后每次改动都马上写回数据库。
import * as db from './db.js';
import { INTERNSHIP } from './config.js';
import { dow, today } from './dates.js';
import { hasContent, newer } from './logic.js';

export const S = { days: new Map(), fixes: new Map(), photos: new Map(), kv: new Map(), demo: false, tryout: false };

const listeners = new Set();
export const onChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = (what) => { for (const fn of listeners) fn(what); };

// 同一个浏览器开了两个分页，一边改了，另一边也更新
const channel = 'BroadcastChannel' in self ? new BroadcastChannel('internlog') : null;
if (channel) channel.onmessage = async (e) => { if (e.data?.demo === S.demo) { await load(); emit('remote'); } };
const announce = (what) => { emit(what); channel?.postMessage({ demo: S.demo }); };

export async function start(demo = false, tryout = false) {
  S.demo = demo; S.tryout = tryout;
  await db.open(demo ? 'internlog-demo' : 'internlog');
  await load();
}
async function load() {
  const [days, fixes, photos, kv] = await Promise.all(['days', 'fixes', 'photos', 'kv'].map(db.all));
  S.days = new Map(days.map((r) => [r.date, r]));
  S.fixes = new Map(fixes.map((r) => [r.id, r]));
  S.photos = new Map(photos.map((r) => [r.id, r]));
  S.kv = new Map(kv.map((r) => [r.k, r]));
}

// ── 设置 ──────────────────────────────────────────────
const PROFILE = {
  name: '', studentId: '', programme: 'DCS', company: '',
  week: { start: '09:00', end: '18:00', brk: 60 },
  sat: { start: '09:00', end: '13:00', brk: 0 },
  payMonth: 0, payDay: 0,
};
export const get = (k, fallback = null) => (S.kv.has(k) ? S.kv.get(k).v : fallback);
export async function set(k, v) {
  const rec = { k, v, updatedAt: Date.now() };
  await db.put('kv', rec);
  S.kv.set(k, rec);
  announce(k.startsWith('_') ? 'local' : 'kv'); // _ 开头的是这台设备自己的设定，不用同步
}
export const profile = () => ({ ...PROFILE, ...get('profile', {}) });
export const saveProfile = (patch) => set('profile', { ...profile(), ...patch });
export const submitted = (taskId) => get(`task:${taskId}`);
export const setSubmitted = (taskId, on) => set(`task:${taskId}`, on ? { at: today() } : null);

// ── 每天的记录 ────────────────────────────────────────
export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
export const day = (iso) => { const d = S.days.get(iso); return d && !d.deleted ? d : null; };

// 拿一份可以改的副本；还没有记录的话，先填好平常的上班时间
export function draft(iso) {
  const d = day(iso);
  const blank = { date: iso, kind: 'work', place: 'onsite', visits: '', cats: [], brief: '', story: '', title: '', intro: '', items: [], remark: '', start: '', end: '', brk: 0, extra: '', extraNote: '' };
  if (d) return { ...blank, ...structuredClone(d) };
  const p = profile();
  const t = dow(iso) === 6 ? p.sat : p.week;
  return { ...blank, place: get('_place', 'onsite'), start: t.start, end: t.end, brk: t.brk };
}
export async function saveDay(d) {
  const rec = { ...structuredClone(d), updatedAt: Date.now() };
  delete rec.deleted;
  await db.put('days', rec);
  S.days.set(rec.date, rec);
  announce('days');
}
export async function removeDay(iso) {
  const rec = { date: iso, deleted: true, updatedAt: Date.now() };
  await db.put('days', rec);
  S.days.set(iso, rec);
  for (const p of photosOf(iso)) await removePhoto(p.id);
  announce('days');
}
export const liveDays = () => [...S.days.values()].filter(hasContent);

// ── 故障笔记 ──────────────────────────────────────────
export const fixes = () => [...S.fixes.values()].filter((f) => !f.deleted).sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.updatedAt - a.updatedAt);
export const fix = (id) => { const f = S.fixes.get(id); return f && !f.deleted ? f : null; };
export async function saveFix(f) {
  const rec = { ...f, id: f.id || newId(), updatedAt: Date.now() };
  await db.put('fixes', rec);
  S.fixes.set(rec.id, rec);
  announce('fixes');
  return rec;
}
export async function removeFix(id) {
  const rec = { id, deleted: true, updatedAt: Date.now() };
  await db.put('fixes', rec);
  S.fixes.set(id, rec);
  announce('fixes');
}

// ── 照片 ──────────────────────────────────────────────
export const livePhotos = () => [...S.photos.values()].filter((p) => !p.deleted).sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order);
export const photosOf = (key) => livePhotos().filter((p) => p.date === key);
export async function savePhoto(p) {
  const rec = { inReport: true, caption: '', order: Date.now(), ...p, id: p.id || newId(), updatedAt: Date.now() };
  await db.put('photos', rec);
  S.photos.set(rec.id, rec);
  announce('photos');
  return rec;
}
export async function removePhoto(id) {
  const rec = { id, date: S.photos.get(id)?.date || '', order: 0, deleted: true, updatedAt: Date.now() };
  await db.put('photos', rec);
  S.photos.set(id, rec);
  announce('photos');
}

// ── 合并另一台设备的资料 ───────────────────────────────
// 每一笔都比更新时间，新的留下。只有一边有的，直接加进来。
export async function merge(data, quiet) {
  const n = { days: 0, fixes: 0, photos: 0, kv: 0 };
  const take = async (store, map, key, list, prepare = (r) => r) => {
    const win = (list || []).filter((r) => r && r[key] && newer(map.get(r[key]), r)).map(prepare);
    await db.put(store, win);
    for (const r of win) map.set(r[key], r);
    n[store] += win.length;
  };
  await take('days', S.days, 'date', data.days);
  await take('fixes', S.fixes, 'id', data.fixes);
  // 照片的说明可能先到、图片后到：没带图片时，保留手上原有的图
  await take('photos', S.photos, 'id', data.photos, (r) => (r.deleted || r.blob ? r : { ...r, blob: S.photos.get(r.id)?.blob || null }));
  await take('kv', S.kv, 'k', (data.kv || []).filter((r) => !r.k?.startsWith('_')));
  if (!quiet || Object.values(n).some(Boolean)) announce('merge');
  return n;
}
// 同步时补上图片，不算改动，所以不更新时间
export async function fillPhoto(id, blob) {
  const p = S.photos.get(id);
  if (!p || p.deleted) return;
  const rec = { ...p, blob };
  await db.put('photos', rec);
  S.photos.set(id, rec);
  announce('merge');
}
export const snapshot = () => ({
  days: [...S.days.values()], fixes: [...S.fixes.values()], photos: [...S.photos.values()],
  kv: [...S.kv.values()].filter((r) => !r.k.startsWith('_')), // _ 开头的只属于这台设备
});
export async function wipe() { await db.clearAll(); await load(); announce('wipe'); }
export const beforeStart = () => today() < INTERNSHIP.start;
