// 「笔记」：自己的故障笔记，加上内建的现场速查。
import { CAT, CATS } from '../config.js';
import { dateZh, today } from '../dates.js';
import { matches } from '../logic.js';
import { HANDBOOK } from '../data/handbook.js';
import * as store from '../store.js';
import { choose, confirmBox, copy, field, grow, h, icon, sheet, swap, toast, wire } from '../ui.js';

// ── 故障笔记 ──────────────────────────────────────────
export function fixDialog(f, done) {
  const v = { title: '', symptom: '', cause: '', fix: '', date: today(), cat: 'print', ...f };
  const words = () => [v.title, v.symptom, v.cause, v.fix].join('\n'); const before = f?.typed ?? words(); let kept = false;
  const input = (k, label, ph, hint) => field(label, grow({ value: v[k], placeholder: ph, oninput: (e) => { v[k] = e.target.value; } }), hint);
  const title = h('input', { type: 'text', value: v.title, placeholder: '例如：打印机换了 IP 后一直脱机', oninput: (e) => { v.title = e.target.value; } });
  const cat = h('select', { onchange: (e) => { v.cat = e.target.value; } }, CATS.map((c) => h('option', { value: c.id, selected: c.id === v.cat }, c.zh)));
  const d = sheet({
    title: v.id ? '改笔记' : '记下问题',
    // 不小心关掉也不会白写
    onclose: () => { if (!kept && words() !== before) toast('刚才写的还没存', { action: { text: '继续写', run: () => fixDialog({ ...v, typed: before }, done) }, ms: 12000 }); },
    body: h('div', { class: 'form' }, field('什么问题', title), input('symptom', '看到什么', '例如：Windows 显示脱机，但打印机网络灯是亮的'), input('cause', '原因', '找到原因了吗？不知道可以留空'), input('fix', '怎么解决', '一步一步写，下次照着做'), h('div', { class: 'grid2' }, field('类别', cat), field('日期', h('input', { type: 'date', value: v.date, oninput: (e) => { v.date = e.target.value; } }))), h('p', { class: 'hint' }, '不要写客户的密码、IP 或公司名字。')),
    foot: [h('button', { type: 'button', class: 'btn', onclick: () => { kept = true; d.close(); } }, '取消'), h('button', { type: 'button', class: 'btn main', onclick: async () => {
      if (!v.title.trim()) { toast('先写是什么问题'); title.focus(); return; }
      try { const rec = { ...v }; delete rec.typed; await store.saveFix(rec); kept = true; d.close(); toast('记好了'); done?.(); } catch (e) { toast(`没存到：${e.message}`, { bad: true }); }
    } }, '存起来')],
  });
  title.focus();
}
export function fixCard(f, done, open) {
  const row = (label, text) => text && h('div', { class: 'kv' }, h('dt', {}, label), h('dd', {}, text));
  return h('details', { class: 'note', open: Boolean(open) },
    h('summary', {}, wire(CAT[f.cat] ? f.cat : 'print'), h('span', {}, h('b', {}, f.title), h('small', {}, f.date ? dateZh(f.date) : ''))),
    h('dl', {}, row('看到什么', f.symptom), row('原因', f.cause || '还不知道'), row('怎么解决', f.fix)),
    h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn small', onclick: () => fixDialog(f, done) }, '改'), h('button', { type: 'button', class: 'btn small danger-text', onclick: async () => { if (await confirmBox({ title: '删掉这条笔记？', text: f.title, ok: '删掉', danger: true })) { await store.removeFix(f.id); done?.(); } } }, '删掉')));
}

// ── 速查卡 ────────────────────────────────────────────
const block = {
  p: (b) => h('p', {}, b.text), h: (b) => h('h3', {}, b.text), warn: (b) => h('p', { class: 'warnbox' }, b.text),
  steps: (b) => h('ol', {}, b.items.map((x) => h('li', {}, x))), list: (b) => h('ul', {}, b.items.map((x) => h('li', {}, x))),
  cmd: (b) => h('div', { class: 'cmd' }, b.note && h('small', {}, b.note), h('div', {}, h('code', {}, b.code), h('button', { type: 'button', class: 'icon-btn', 'aria-label': '复制指令', onclick: async () => toast(await copy(b.code) ? '复制好了' : '复制不了，请手动选取') }, icon('copy', 18)))),
  table: (b) => h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, b.head.map((x) => h('th', {}, x)))), h('tbody', {}, b.rows.map((r) => h('tr', {}, r.map((x) => h('td', {}, x))))))),
  wires: () => h('div', { class: 'plug big', role: 'img', 'aria-label': `由左到右：${CATS.map((c, i) => `${i + 1} ${c.wire}`).join('，')}` }, h('div', { class: 'plug-head' }), CATS.map((c, i) => h('span', { class: 'pin', 'aria-pressed': 'true' }, h('span', { class: 'pin-slot' }), wire(c.id, 'pin-wire'), h('span', { class: 'pin-name' }, `${i + 1} ${c.wire}`)))),
};
const bookText = (c) => JSON.stringify(c.body).replace(/"t":"\w+"/g, '');
export function bookCard(c, open) {
  return h('details', { class: 'note', id: `book-${c.id}`, open: Boolean(open) }, h('summary', {}, wire(c.cat), h('span', {}, h('b', {}, c.title))), h('div', { class: 'book' }, c.body.map((b) => block[b.t](b))));
}

const state = { tab: 'mine', q: '' };
export function notesView(arg) {
  if (arg === 'book') state.tab = 'book';
  const list = h('div', { class: 'notes' });
  const draw = () => {
    const mine = store.fixes(); const q = state.q.trim();
    if (q) {
      const a = mine.filter((f) => matches(q, f.title, f.symptom, f.cause, f.fix, CAT[f.cat]?.zh));
      const b = HANDBOOK.filter((c) => matches(q, c.title, c.tags, CAT[c.cat].zh, bookText(c)));
      const few = a.length + b.length <= 2;
      swap(list, a.length > 0 && [h('h2', {}, `我的笔记里有 ${a.length} 条`), a.map((f) => fixCard(f, draw, few))], b.length > 0 && [h('h2', {}, `速查里有 ${b.length} 张`), b.map((c) => bookCard(c, few))], !a.length && !b.length && h('p', { class: 'empty' }, `没有找到"${q}“。换个词试试，例如只打”脱机"。`));
      return;
    }
    if (state.tab === 'book') swap(list, CATS.map((c) => { const xs = HANDBOOK.filter((x) => x.cat === c.id); return xs.length > 0 && [h('h2', {}, c.zh), xs.map((x) => bookCard(x))]; }));
    else swap(list, mine.length ? mine.map((f) => fixCard(f, draw)) : h('div', { class: 'empty' }, h('p', {}, '还没有笔记。修好一个问题就记一条，下次遇到同样的，三秒就找得到。'), h('p', {}, '现在可以先看“现场速查”，常见的问题里面都有。')));
  };
  const tabs = choose([['mine', '我的笔记'], ['book', '现场速查']], state.tab, (v) => { state.tab = v; state.q = ''; search.value = ''; draw(); }, { label: '看哪一种' });
  const search = h('input', { type: 'search', value: state.q, placeholder: '搜问题、型号、指令', 'aria-label': '搜笔记和速查', oninput: (e) => { state.q = e.target.value; draw(); } });
  draw();
  return { title: '笔记', tab: 'notes', keepScroll: true, el: h('div', { class: 'page' }, h('div', { class: 'toolbar' }, search, h('div', { class: 'row' }, tabs, h('button', { type: 'button', class: 'btn main', onclick: () => fixDialog({}, () => { state.tab = 'mine'; state.q = ''; location.hash === '#/notes' ? dispatchEvent(new HashChangeEvent('hashchange')) : (location.hash = '#/notes'); }) }, icon('plus', 18), '记一条'))), list) };
}
