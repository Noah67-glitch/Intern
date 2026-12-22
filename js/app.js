// 起点：打开资料库，决定要显示哪一页。
import * as store from './store.js';
import { isDate, setToday, today } from './dates.js';
import { back, moved, replace } from './nav.js';
import { h, icon, swap, toast } from './ui.js';
import { keepData, setup } from './pwa.js';
import { autoSync } from './sync.js';
import { home } from './views/home.js';
import { dayView } from './views/day.js';
import { notesView } from './views/notes.js';
import { growthView } from './views/growth.js';
import { envView, reportView } from './views/report.js';
import { organizeView } from './views/organize.js';
import { settingsView } from './views/settings.js';

const TABS = [['log', '#/', '记录'], ['notes', '#/notes', '笔记'], ['growth', '#/growth', '成长'], ['report', '#/report', '月报']];

// 网址 # 后面的部分 → 页面
function route() {
  const [, page = '', arg = ''] = decodeURIComponent(location.hash || '#/').split('/');
  switch (page) {
    case 'week': return home(arg);
    case 'today': return dayView(today());
    case 'day': return isDate(arg) ? dayView(arg) : home();
    case 'organize': return organizeView(arg);
    case 'notes': return notesView(arg);
    case 'growth': return growthView();
    case 'report': return reportView(arg);
    case 'env': return envView();
    case 'settings': return settingsView(arg);
    default: return home();
  }
}

const app = document.getElementById('app');
let view = null; let shown = ''; const scrolls = new Map();

const rail = h('nav', { class: 'rail', 'aria-label': '主要页面' }, h('a', { class: 'brand', href: '#/' }, h('img', { src: 'icons/icon.svg', alt: '', width: 32, height: 32 }), '一线'),
  TABS.map(([id, href, text]) => h('a', { href, 'data-tab': id }, icon(id), h('span', {}, text))), h('a', { href: '#/settings', 'data-tab': 'settings', class: 'rail-end' }, icon('gear'), h('span', {}, '设置')));
const head = h('header', { class: 'head' });
const main = h('main', { id: 'main', tabindex: '-1' });

// reuse：同一页重画一次；stay：换内容但停在原来的高度（翻周数）
async function render(reuse, stay) {
  const from = shown; const to = location.hash || '#/';
  moved(to);
  if (view?.leave && !reuse) await view.leave();
  if (from && view?.keepScroll) scrolls.set(from, scrollY);
  const y = reuse || stay ? scrollY : null;
  view = route(); shown = to;
  document.title = `${view.title} | 一线`;
  document.body.classList.toggle('sub', Boolean(view.back));
  for (const a of rail.querySelectorAll('[data-tab]')) { if (a.dataset.tab === (view.tab || (view.title === '设置' ? 'settings' : ''))) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
  swap(head, view.back ? h('a', { class: 'icon-btn', href: view.back, 'aria-label': '返回', 'data-back': '' }, icon('back')) : null, h('div', { class: 'head-t' }, h('h1', {}, view.title), view.sub && h('span', {}, view.sub)), view.extra, !view.back && h('a', { class: 'icon-btn gear', href: '#/settings', 'aria-label': '设置' }, icon('gear')));
  swap(main, view.el);
  scrollTo(0, y ?? (view.keepScroll ? scrolls.get(to) || 0 : 0));
  if (!reuse && from) main.focus({ preventScroll: true });
}

async function boot() {
  const only = 'demo' in document.documentElement.dataset; // 只给人试用的版本
  const demo = only || new URLSearchParams(location.search).has('demo');
  await store.start(demo, only);
  if (demo) {
    setToday('2027-01-28');
    const { seed } = await import('./demo.js'); await seed();
  }
  swap(app, demo && h('p', { class: 'demo' }, only ? '试用版。资料是编的，重开就会还原。' : ['这是示例，资料是编的，不会动到你的记录。', h('a', { href: './' }, '离开示例')]), h('div', { class: 'shell' }, rail, h('div', { class: 'body' }, head, main)));
  addEventListener('hashchange', () => render(false));
  store.onChange((what) => { if (what === 'local') return; if (view?.live || (what === 'remote' && view?.keepScroll)) render(true); else if (what === 'merge' && view?.keepScroll) render(true); });
  // 切换前一天、后一天、月份时不留在历史里，按返回才会回到上一层
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[data-replace], a[data-back]');
    if (!a || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    if ('back' in a.dataset) back(a.getAttribute('href'));
    else { replace(a.getAttribute('href')); render(false, Boolean(a.closest('.home'))); }
  });
  setup(() => { if (view?.live) render(true); }, !only);
  await render(false);
  if (demo) return;
  autoSync();
  if (store.liveDays().length) keepData(); // 有记录了，请浏览器不要自动清掉
}

boot().catch((e) => {
  console.error(e);
  swap(app, h('div', { class: 'broken' }, h('h1', {}, '打不开'), h('p', {}, `${e.message || e}`), h('p', {}, '如果你在用无痕模式，请改用普通模式，因为无痕模式不能存资料。'), h('button', { type: 'button', class: 'btn main', onclick: () => location.reload() }, '再试一次')));
  toast('打不开资料库', { bad: true });
});
