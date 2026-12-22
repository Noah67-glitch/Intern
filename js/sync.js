// 选用：自动备份到你自己的 GitHub 私人仓库，手机和电脑就会同步。
// 仓库里会有 data.json（文字）和 photos/（照片）。每次有改动就是一个 commit。
// 流程：先拿远端的 → 跟这台合并（新的留下）→ 有不同才写回去。
import * as store from './store.js';
import { packKv, unpackKv } from './files.js';

const API = 'https://api.github.com';
let base = API; // 测试时会换成假的服务器
export const setApi = (url) => { base = url; };

const listeners = new Set();
export const onStatus = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
let state = { busy: false, text: '', bad: false };
const tell = (patch) => { state = { ...state, ...patch }; for (const fn of listeners) fn(state); };
export const status = () => state;
export const config = () => store.get('_sync') || null;

class ApiError extends Error { constructor(code, message) { super(message); this.code = code; } }
const WHY = { 401: 'token 不对或已经过期，请重新建一个', 403: 'token 没有写入这个仓库的权限，或今天用太多次了', 404: '找不到这个仓库。看看名字有没有打错，token 有没有选到它' };

async function call(c, path, { method = 'GET', accept = 'application/vnd.github+json', body, raw } = {}) {
  let r;
  try {
    // no-store：不然浏览器会拿 60 秒内的旧答案，同步就会乱掉
    r = await fetch(`${base}/repos/${c.repo}${path}`, { method, cache: 'no-store', headers: { Authorization: `Bearer ${c.token}`, Accept: accept }, body: body && JSON.stringify(body) });
  } catch { throw new ApiError(0, '连不上 GitHub，有网络时会再试'); }
  if (!r.ok) throw new ApiError(r.status, WHY[r.status] || `GitHub 回应 ${r.status}`);
  return raw ? r.blob() : r.json();
}
const missing = (e) => { if (e.code === 404) return null; throw e; };

const textToB64 = (s) => { const u8 = new TextEncoder().encode(s); let bin = ''; for (let i = 0; i < u8.length; i += 8192) bin += String.fromCharCode(...u8.subarray(i, i + 8192)); return btoa(bin); };
const b64ToText = (b) => new TextDecoder().decode(Uint8Array.from(atob(b.replace(/\s/g, '')), (c) => c.charCodeAt(0)));
const blobToB64 = async (blob) => { const u8 = new Uint8Array(await blob.arrayBuffer()); let bin = ''; for (let i = 0; i < u8.length; i += 8192) bin += String.fromCharCode(...u8.subarray(i, i + 8192)); return btoa(bin); };

// 开始同步之前先检查：仓库在不在、是不是私人的、能不能写
export async function connect({ repo, token }) {
  const c = { repo: repo.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '').replace(/\/+$/, ''), token: token.trim() };
  if (!/^[\w.-]+\/[\w.-]+$/.test(c.repo)) throw new Error('仓库要写成“用户名/仓库名”');
  if (!c.token) throw new Error('还没贴上 token');
  const info = await call(c, '');
  if (!info.private) throw new Error('这个仓库是公开的，记录会被所有人看到。先去把它改成 Private');
  if (info.permissions && !info.permissions.push) throw new Error(WHY[403]);
  await store.set('_sync', { on: true, repo: c.repo, token: c.token });
  return sync();
}
export const disconnect = () => { tell({ text: '', bad: false }); return store.set('_sync', null); };

async function readRemote(c) {
  const f = await call(c, '/contents/data.json', { accept: 'application/vnd.github.object+json' }).catch(missing);
  if (!f) return { sha: undefined, text: '', data: null };
  // 超过 1 MB 时 GitHub 不直接给内容，要另外拿原文
  const text = f.content && f.encoding === 'base64' ? b64ToText(f.content) : await (await call(c, '/contents/data.json', { accept: 'application/vnd.github.raw+json', raw: true })).text();
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('仓库里的 data.json 坏了。到 GitHub 看它的历史记录，还原到上一版'); }
  if (data.app !== 'internlog') throw new Error('这个仓库的 data.json 不是实习记录，换一个空的仓库');
  return { sha: f.sha, text, data };
}
const sorted = (list, key) => list.slice().sort((a, b) => String(a[key]).localeCompare(String(b[key])));
async function localText() {
  const s = store.snapshot();
  const photos = s.photos.map((p) => { const m = { ...p }; delete m.blob; return m; });
  // 一行一笔，在 GitHub 上看 diff 才看得懂改了哪一天
  const lines = (list) => (list.length ? `[\n${list.map((r) => JSON.stringify(r)).join(',\n')}\n]` : '[]');
  return `{"app":"internlog","version":1,\n"days":${lines(sorted(s.days, 'date'))},\n"fixes":${lines(sorted(s.fixes, 'id'))},\n"photos":${lines(sorted(photos, 'id'))},\n"kv":${lines(sorted(await packKv(s.kv), 'k'))}}\n`;
}

async function syncPhotos(c) {
  const here = store.snapshot().photos;
  if (!here.length) return;
  const dir = await call(c, '/contents/photos').catch(missing);
  const there = new Map((Array.isArray(dir) ? dir : []).map((f) => [f.name, f.sha]));
  // GitHub 规定写入要一个一个来，不能同时
  for (const p of here) {
    const name = `${p.id}.jpg`;
    if (p.deleted && there.has(name)) await call(c, `/contents/photos/${name}`, { method: 'DELETE', body: { message: `remove photo ${p.id}`, sha: there.get(name) } }).catch(missing);
    else if (!p.deleted && p.blob && !there.has(name)) await call(c, `/contents/photos/${name}`, { method: 'PUT', body: { message: `photo ${p.date}`, content: await blobToB64(p.blob) } });
    else if (!p.deleted && !p.blob && there.has(name)) {
      const blob = await call(c, `/contents/photos/${name}`, { accept: 'application/vnd.github.raw+json', raw: true });
      await store.fillPhoto(p.id, new Blob([blob], { type: 'image/jpeg' }));
    }
  }
}

let running = null; let again = false;
export function sync() {
  if (!config()?.on) return Promise.resolve();
  if (running) { again = true; return running; }
  running = run().finally(() => { running = null; if (again) { again = false; sync(); } });
  return running;
}
async function run() {
  const c = config();
  tell({ busy: true, text: '同步中', bad: false });
  try {
    for (let tries = 0; ; tries++) {
      const remote = await readRemote(c);
      if (remote.data) await store.merge({ ...remote.data, kv: unpackKv(remote.data.kv) }, true);
      await syncPhotos(c);
      const text = await localText();
      if (text === remote.text) break;
      try {
        await call(c, '/contents/data.json', { method: 'PUT', body: { message: message(), content: textToB64(text), sha: remote.sha } });
        break;
      } catch (e) { if (![409, 422].includes(e.code) || tries >= 3) throw e; } // 另一台刚好也在写：重新拿一次再合并
    }
    await store.set('_synced', { at: Date.now() });
    tell({ busy: false, text: '同步好了', bad: false });
  } catch (e) { tell({ busy: false, text: e.message, bad: true, offline: e.code === 0 }); }
}
const message = () => { const last = [...store.S.days.values()].sort((a, b) => b.updatedAt - a.updatedAt)[0]; return last ? `log ${last.date}` : 'update'; };

// 什么时候自动同步：打开时、恢复网络时、改动后安静 6 秒
let timer = 0;
export function autoSync() {
  store.onChange((what) => { if (['days', 'fixes', 'photos', 'kv'].includes(what) && config()?.on) { clearTimeout(timer); timer = setTimeout(() => { timer = 0; sync(); }, 6000); } });
  addEventListener('online', () => sync());
  // 存完马上关掉 App：不等了，趁还没被关掉先上传
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && timer) { clearTimeout(timer); timer = 0; sync(); } });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - (store.get('_synced')?.at || 0) > 60000) sync(); });
  sync();
}
