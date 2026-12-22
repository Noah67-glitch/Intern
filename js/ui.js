// 画面小工具：建立元素、图标、提示、对话框。
import { CAT, CATS } from './config.js';

const SVG = 'http://www.w3.org/2000/svg';
const SVG_TAGS = new Set(['svg', 'path', 'circle', 'rect', 'g', 'line', 'defs', 'pattern', 'clipPath', 'text']);

// h('button', { class: 'btn', onclick: fn }, '文字', 子元素…)
export function h(tag, props, ...kids) {
  const el = SVG_TAGS.has(tag) ? document.createElementNS(SVG, tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') for (const [a, b] of Object.entries(v)) el.style.setProperty(a, b);
    else if (k === 'value' || k === 'checked' || k === 'selected' || k === 'open') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  add(el, kids);
  return el;
}
export function add(el, kids) {
  for (const k of kids.flat(Infinity)) if (k !== null && k !== undefined && k !== false) el.append(k instanceof Node ? k : String(k));
  return el;
}
export const swap = (el, ...kids) => { el.replaceChildren(); return add(el, kids); };

// ── 图标 ──────────────────────────────────────────────
const ICONS = {
  log: 'M6 3v3M18 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm4 9 2 2 4-4',
  notes: 'M7 3h11a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM9 3v18M12.5 8H16M12.5 12H16',
  growth: 'M5 20v-6M12 20V9M19 20V4',
  report: 'M7 3h7l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Zm7 0v5h5M9 13h7M9 17h5',
  gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5',
  back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', plus: 'M12 5v14M5 12h14', close: 'M6 6l12 12M18 6L6 18',
  camera: 'M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Zm8 9a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z',
  check: 'M5 12.5 10 17 19 7', search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm5-2 5 5', copy: 'M9 9h10v11H9zM15 9V4H5v11h4',
};
export const icon = (name, size = 22) => h('svg', { viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }, h('path', { d: ICONS[name] }));

// ── 线 ────────────────────────────────────────────────
export const wire = (id, cls = '') => h('i', { class: `wire ${CAT[id].stripe ? 'stripe' : ''} ${cls}`, style: { '--c': CAT[id].color }, title: `${CAT[id].zh}（${CAT[id].wire}）` });
export const wires = (ids) => h('span', { class: 'wires', role: 'img', 'aria-label': ids.map((i) => CAT[i].zh).join('、') }, ids.map((i) => wire(i)));

// 水晶头：8 条线就是 8 个类别，点一下插上
export function plug(selected, onchange) {
  const on = new Set(selected);
  return h('div', { class: 'plug', role: 'group', 'aria-label': '做了哪类工作' },
    h('div', { class: 'plug-head', 'aria-hidden': 'true' }),
    CATS.map((c) => h('button', {
      type: 'button', class: 'pin', 'aria-pressed': String(on.has(c.id)), 'aria-label': `${c.zh}，${c.wire}`,
      onclick: (e) => {
        on.has(c.id) ? on.delete(c.id) : on.add(c.id);
        e.currentTarget.setAttribute('aria-pressed', String(on.has(c.id)));
        onchange(CATS.map((x) => x.id).filter((x) => on.has(x)));
      },
    }, h('span', { class: 'pin-slot' }), wire(c.id, 'pin-wire'), h('span', { class: 'pin-name' }, c.zh.replace('系统支持', '系统')))));
}

// ── 单选按钮组 ────────────────────────────────────────
export function choose(options, value, onchange, { label, small } = {}) {
  const box = h('div', { class: `seg ${small ? 'seg-s' : ''}`, role: 'radiogroup', 'aria-label': label });
  const btns = options.map(([id, text]) => h('button', {
    type: 'button', role: 'radio', 'aria-checked': String(id === value), tabindex: id === value ? 0 : -1,
    onclick: () => pick(id),
    onkeydown: (e) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const i = options.findIndex(([x]) => x === value);
      const n = (i + step + options.length) % options.length;
      pick(options[n][0]); btns[n].focus();
    },
  }, text));
  function pick(id) {
    if (id === value) return;
    value = id;
    btns.forEach((b, i) => { const me = options[i][0] === id; b.setAttribute('aria-checked', String(me)); b.tabIndex = me ? 0 : -1; });
    onchange(id);
  }
  return add(box, btns);
}

// ── 输入框 ────────────────────────────────────────────
let uid = 0;
export function field(label, input, hint) {
  const id = `f${++uid}`; input.id = id;
  if (hint) input.setAttribute('aria-describedby', `${id}h`);
  return h('div', { class: 'field' }, h('label', { for: id }, label), input, hint && h('p', { class: 'hint', id: `${id}h` }, hint));
}
// 会跟着内容长高的输入框
export function grow(props) {
  const t = h('textarea', { rows: 1, ...props });
  const fit = () => { if (!t.isConnected) return; t.style.height = 'auto'; t.style.height = `${t.scrollHeight + 3}px`; };
  t.addEventListener('input', fit);
  new ResizeObserver(() => { if (t.offsetWidth !== t.lastW) { t.lastW = t.offsetWidth; fit(); } }).observe(t);
  return t;
}

// ── 提示 ──────────────────────────────────────────────
export function toast(text, { bad, action, ms } = {}) {
  const box = document.getElementById('toasts');
  const el = h('div', { class: `toast ${bad ? 'bad' : ''}` }, h('span', {}, text), action && h('button', { type: 'button', onclick: () => { el.remove(); action.run(); } }, action.text));
  box.replaceChildren(el);
  setTimeout(() => el.remove(), ms || (bad || action ? 7000 : 2600));
}

// ── 对话框（手机上从底部升起） ─────────────────────────
export function sheet({ title, body, foot, wide, onclose }) {
  const d = h('dialog', { class: `sheet ${wide ? 'wide' : ''}`, 'aria-label': title },
    h('header', {}, h('h2', { tabindex: '-1', autofocus: true }, title), h('button', { type: 'button', class: 'icon-btn', 'aria-label': '关闭', onclick: () => d.close() }, icon('close'))),
    h('div', { class: 'sheet-body' }, body), foot && h('footer', {}, foot));
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  d.addEventListener('close', () => { d.remove(); onclose?.(); });
  document.body.append(d);
  d.showModal();
  return d;
}
export function confirmBox({ title, text, ok, danger }) {
  return new Promise((done) => {
    let yes = false;
    const d = sheet({
      title, body: h('p', {}, text), onclose: () => done(yes),
      foot: [h('button', { type: 'button', class: 'btn', onclick: () => d.close() }, '取消'), h('button', { type: 'button', class: `btn ${danger ? 'danger' : 'main'}`, onclick: () => { yes = true; d.close(); } }, ok)],
    });
  });
}

export async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const t = h('textarea', { style: { position: 'fixed', opacity: '0' } }); t.value = text; document.body.append(t); t.select();
    const ok = document.execCommand('copy'); t.remove(); return ok;
  }
}
