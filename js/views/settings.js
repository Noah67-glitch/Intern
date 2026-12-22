// 设置：个人资料、上班时间、津贴、备份。
import { dateZh } from '../dates.js';
import { backupBlob, backupName, download, lastBackup, markBackup, restore, TYPES } from '../files.js';
import * as store from '../store.js';
import { confirmBox, field, h, swap, toast } from '../ui.js';
import { canInstall, install, installed, keepData } from '../pwa.js';
import { syncSection } from './sync.js';

export function settingsView(arg) {
  const p = store.profile(); let timer = 0;
  const save = () => { clearTimeout(timer); timer = setTimeout(() => store.saveProfile(p).catch((e) => toast(`没存到：${e.message}`, { bad: true })), 400); };
  const text = (k, label, ph, hint) => field(label, h('input', { type: 'text', value: p[k] || '', placeholder: ph, autocomplete: 'off', oninput: (e) => { p[k] = e.target.value; save(); } }), hint);
  const time = (g, k, label) => field(label, h('input', { type: 'time', value: p[g][k], oninput: (e) => { p[g] = { ...p[g], [k]: e.target.value }; save(); } }));
  const rest = (g) => field('休息（分钟）', h('input', { type: 'number', inputmode: 'numeric', min: 0, step: 5, value: p[g].brk, oninput: (e) => { p[g] = { ...p[g], brk: Number(e.target.value) || 0 }; save(); } }));
  const num = (k, label, hint) => field(label, h('input', { type: 'number', inputmode: 'decimal', min: 0, step: '0.01', value: p[k] || '', placeholder: '0', oninput: (e) => { p[k] = Number(e.target.value) || 0; save(); } }), hint);

  // ── 备份 ──
  const last = h('p', {});
  const drawLast = () => { const b = lastBackup(); swap(last, b ? `上次备份：${dateZh(b.at)}，当时有 ${b.days} 天的记录。` : '还没备份过。'); };
  const canShare = !store.S.tryout && (() => { try { return navigator.canShare?.({ files: [new File(['x'], 'a.txt', { type: TYPES.txt })] }); } catch { return false; } })();
  const file = h('input', { type: 'file', accept: '.json,.txt,application/json,text/plain', hidden: true, onchange: async (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { const n = await restore(f); toast(`合并好了：${n.days} 天记录、${n.fixes} 条笔记、${n.photos} 张照片是新的`, { ms: 6000 }); } catch (err) { toast(err.message, { bad: true }); }
  } });
  const busy = (fn) => async (e) => { const b = e.currentTarget; b.disabled = true; try { await fn(); } catch (err) { if (err.name !== 'AbortError') toast(`没成功：${err.message}`, { bad: true }); } finally { b.disabled = false; } };
  const kept = h('p', { class: 'hint' }, '');
  keepData().then((ok) => { kept.textContent = ok ? '浏览器已经答应不会自动清掉这些记录。不过自己清除浏览器数据，或卸载 App，还是会不见。' : '浏览器还没答应长期保留。装到主屏幕之后，通常就会答应。'; });
  drawLast();

  const backup = h('section', { class: 'part', id: 'backup' }, h('h2', {}, '备份和换设备'),
    h('p', {}, '记录只存在这台设备里。每个星期备份一次，存到 Google Drive，或传给自己。'), last,
    h('div', { class: 'row' },
      h('button', { type: 'button', class: 'btn main', onclick: busy(async () => { await download(await backupBlob(), `${backupName()}.json`, TYPES.json); await markBackup(); drawLast(); toast('备份下载好了，记得放去别的地方'); }) }, '下载备份'),
      canShare && h('button', { type: 'button', class: 'btn', onclick: busy(async () => { await navigator.share({ files: [new File([await backupBlob()], `${backupName()}.txt`, { type: TYPES.txt })] }); await markBackup(); drawLast(); }) }, '分享备份'),
      h('button', { type: 'button', class: 'btn', onclick: () => file.click() }, '放入备份'), file),
    h('p', { class: 'hint' }, '在电脑上放入手机的备份，就能在电脑出月报。两边都改过也没关系，同一天会留比较新的那份。'), kept);

  const el = h('div', { class: 'page narrow settings' },
    h('section', { class: 'part' }, h('h2', {}, '个人资料'), h('p', { class: 'hint' }, '只存在这台设备，用在月报和文件名。'),
      text('name', '全名', '照学生证上的写法', '文件名会自动变成大写。'), h('div', { class: 'grid2' }, text('studentId', '学号', ''), text('programme', '课程代码', 'DCS')), text('company', '公司名称', '')),
    h('section', { class: 'part' }, h('h2', {}, '平常的上班时间'), h('p', { class: 'hint' }, '新的一天会先填好这个，超过的部分算加班。'),
      h('h3', {}, '星期一到五'), h('div', { class: 'times' }, time('week', 'start', '上班'), time('week', 'end', '下班'), rest('week')),
      h('h3', {}, '星期六'), h('div', { class: 'times' }, time('sat', 'start', '上班'), time('sat', 'end', '下班'), rest('sat'))),
    h('section', { class: 'part' }, h('h2', {}, '固定津贴'), h('div', { class: 'grid2' }, num('payMonth', '每个月（RM）'), num('payDay', '每个上班日（RM）'))),
    backup, syncSection(),
    !store.S.tryout && h('section', { class: 'part' }, h('h2', {}, '这个 App'),
      h('p', {}, installed() ? '已经装在主屏幕，没有网络也能用。' : '装到主屏幕之后，打开更快，没有网络也能用。'),
      h('div', { class: 'row' }, !installed() && h('button', { type: 'button', class: 'btn', onclick: install }, canInstall() ? '装到主屏幕' : '怎么装到主屏幕'), !store.S.demo && h('a', { class: 'btn', href: './?demo=1' }, '看示例'))),
    h('section', { class: 'part' }, h('h2', {}, '全部清空'), h('p', {}, '把这台设备上的记录、笔记、照片、设置全部删掉。'),
      h('button', { type: 'button', class: 'btn danger-text', onclick: async () => {
        if (!await confirmBox({ title: '真的要全部清空？', text: '删了不能还原。还没备份的话，先取消，下载一份备份再来。', ok: '全部清空', danger: true })) return;
        await store.wipe(); toast('清空了'); location.hash = '#/';
      } }, '全部清空')));
  if (arg === 'backup' || arg === 'sync') requestAnimationFrame(() => el.querySelector(`#${arg}`)?.scrollIntoView());
  return { title: '设置', back: '#/', el, leave: async () => { if (timer) { clearTimeout(timer); await store.saveProfile(p); } } };
}
