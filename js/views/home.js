// 首页「记录」：20 周面板、今天、这一周。
import { CAT, HOLIDAYS, INTERNSHIP, KIND, TASKS } from '../config.js';
import { clampWeek, dateZh, dayNo, diffDays, dow, dowZh, rangeZh, today, TOTAL_WEEKS, untilZh, weekEnd, weekOf, weekStart } from '../dates.js';
import { dayCats, dayStatus, hoursText, needsEnglish, weekStatus, workedMinutes } from '../logic.js';
import { lastBackup } from '../files.js';
import * as store from '../store.js';
import { h, icon, toast, wires } from '../ui.js';
import { canInstall, install, installed } from '../pwa.js';

const go = (hash) => { location.hash = hash; };
const week = (n) => ({ href: `#/week/${n}`, 'data-replace': '' }); // 翻周数不留在历史里
let lastFull = null; // 记住上次有哪些周写完，新写完的那周才播放插线动画

// ── 20 口面板 ─────────────────────────────────────────
function panel(selected) {
  const now = today();
  const all = Array.from({ length: TOTAL_WEEKS }, (_, i) => weekStatus(i + 1, store.S.days, now));
  const full = new Set(all.filter((w) => w.full).map((w) => w.no));
  const fresh = lastFull ? [...full].filter((n) => !lastFull.has(n)) : [];
  lastFull = full;
  if (fresh.length) toast(`第 ${fresh.join('、')} 周写完了`);
  const port = (w) => {
    const led = w.full ? 'ok' : w.missing ? 'miss' : w.logged ? 'part' : 'off';
    const say = w.full ? '写完了' : w.future ? '还没到' : `记了 ${w.logged} 天${w.missing ? `，漏了 ${w.missing} 天` : ''}`;
    const c = { '--c': CAT[w.cat]?.color || '#7d8b93' }; const stripe = CAT[w.cat]?.stripe;
    return h('a', {
      ...week(w.no), class: `port${w.no === selected ? ' sel' : ''}${w.current ? ' now' : ''}${fresh.includes(w.no) ? ' fresh' : ''}`,
      'aria-label': `第 ${w.no} 周，${rangeZh(weekStart(w.no), weekEnd(w.no))}，${say}`, 'aria-current': w.no === selected ? 'true' : null,
    },
    h('span', { class: 'port-top' }, h('span', { class: 'port-no' }, w.no), h('span', { class: `led ${led}` })),
    h('span', { class: 'jack' }, w.full && h('span', { class: `boot${stripe ? ' stripe' : ''}`, style: c })),
    h('span', { class: 'cord' }, w.full && h('i', { class: stripe ? 'stripe' : '', style: c })));
  };
  return h('section', { class: 'panel', 'aria-label': `实习 ${TOTAL_WEEKS} 周，写完 ${full.size} 周` },
    h('div', { class: 'ports' }, all.map(port)),
    h('p', { class: 'panel-plate' }, h('span', {}, `写完一周，插上一条线`), h('span', {}, `${full.size} / ${TOTAL_WEEKS}`)));
}

// ── 今天 ──────────────────────────────────────────────
function todayBox() {
  const now = today(); const d = store.day(now); const st = dayStatus(now, d, now); const hol = HOLIDAYS[now];
  const box = (title, text, ...btns) => h('section', { class: 'today' }, h('h2', {}, title), text && h('p', {}, text), btns.length > 0 && h('div', { class: 'row' }, btns));
  const write = (label) => h('button', { type: 'button', class: 'btn main big', onclick: () => go(`#/day/${now}`) }, label);
  if (now < INTERNSHIP.start) return box(`还有 ${diffDays(now, INTERNSHIP.start)} 天开始实习`, '', ...prep());
  if (now > INTERNSHIP.end) return box('实习结束了', '期末报告要用的内容，都可以从这里整理出来。', h('button', { type: 'button', class: 'btn main', onclick: () => go('#/report/all') }, '整理期末素材'));
  if (st === 'done') return box('今天记好了', `${dateZh(now)}，星期${dowZh(now)}。`, h('button', { type: 'button', class: 'btn', onclick: () => go(`#/day/${now}`) }, '打开今天的记录'));
  if (st === 'rest') return box(`今天${KIND[d.kind].zh}`, '', h('button', { type: 'button', class: 'btn', onclick: () => go(`#/day/${now}`) }, '改一改'));
  if (st === 'ask') return box(`今天是${hol.zh}`, hol.maybe ? '官方注明日期可能变动，看公司怎么安排。' : '', ...holidayBtns(now));
  if (st === 'sunday') return box('今天休息', '', h('button', { type: 'button', class: 'btn', onclick: () => go(`#/day/${now}`) }, '今天有上班，要记'));
  return box('今天还没记', `${dateZh(now)}，星期${dowZh(now)}。趁还记得，两分钟就好。`, write('记今天'));
}
const holidayBtns = (iso) => [
  h('button', { type: 'button', class: 'btn', onclick: () => store.saveDay({ ...store.draft(iso), kind: 'ph', remark: HOLIDAYS[iso].en }) }, '有放假'),
  h('button', { type: 'button', class: 'btn', onclick: () => go(`#/day/${iso}`) }, '有上班'),
];

// 开始实习之前的准备清单
function prep() {
  const items = [
    [Boolean(store.profile().name), '填名字、学号、公司', '月报和文件名会自动用上', () => go('#/settings')],
    [Boolean(store.get('template')), '放入老师的月报模板', 'FOCS_StudF03，放一次就好', () => go('#/report/2027-01')],
    [installed(), '装到主屏幕', canInstall() ? '像普通 App 一样打开' : '浏览器菜单里选“添加到主屏幕”', () => install()],
  ];
  return [h('ul', { class: 'prep' }, items.map(([done, title, sub, act]) => h('li', { class: done ? 'done' : '' },
    h('button', { type: 'button', onclick: act }, h('span', { class: 'tick' }, done && icon('check', 16)), h('span', {}, h('b', {}, title), h('small', {}, sub)))))),
  !store.S.demo && h('a', { class: 'btn', href: './?demo=1' }, '先看示例长什么样')];
}

// ── 提醒：截止日、备份 ────────────────────────────────
export function nextTask() { return TASKS.find((t) => !store.submitted(t.id)); }
function notices() {
  const out = []; const now = today(); const t = nextTask();
  if (t && now >= INTERNSHIP.start) {
    const n = diffDays(now, t.due);
    out.push(h('a', { class: `notice ${n <= 7 ? 'soon' : ''}`, href: t.go }, h('span', {}, `下一份要交：${t.zh}`), h('b', {}, `${dateZh(t.due)}，${untilZh(t.due)}`)));
  }
  const count = store.liveDays().length; const b = lastBackup();
  if (!store.S.demo && !store.get('_sync')?.on && count >= 3 && (!b || diffDays(b.at, now) >= 7)) out.push(h('a', { class: 'notice soon', href: '#/settings/backup' }, h('span', {}, b ? `上次备份是 ${diffDays(b.at, now)} 天前` : '还没备份过，记录只在这台设备里'), h('b', {}, '去备份')));
  return out;
}

// ── 这一周 ────────────────────────────────────────────
function dayRow(iso) {
  const now = today(); const d = store.day(iso); const st = dayStatus(iso, d, now); const hol = HOLIDAYS[iso];
  const open = () => go(`#/day/${iso}`);
  const date = h('span', { class: 'd' }, h('b', {}, dayNo(iso)), h('small', {}, `周${dowZh(iso)}`));
  if (st === 'ask' || (st === 'future' && hol)) {
    return h('li', { class: `day ${st}` }, date, h('span', { class: 'what' }, h('span', { class: 'line' }, hol.zh), h('small', {}, hol.maybe ? '日期可能变动' : '柔佛公假')), st === 'ask' && h('span', { class: 'row tight' }, holidayBtns(iso)));
  }
  let what; let side = '';
  if (st === 'done') {
    const min = workedMinutes(d);
    what = [h('span', { class: 'line' }, d.brief || d.title || (d.story || '').slice(0, 40) || '有记录'), h('span', { class: 'meta' }, dayCats(d).length > 0 && wires(dayCats(d)), h('small', { class: needsEnglish(d) ? 'todo' : '' }, needsEnglish(d) ? '还没写英文' : `${d.items.length} 句英文`), store.photosOf(iso).length > 0 && h('small', {}, `${store.photosOf(iso).length} 张照片`))];
    side = min ? `${hoursText(min)} 小时` : '';
  } else if (st === 'rest') what = [h('span', { class: 'line soft' }, KIND[d.kind].zh), d.remark && h('small', {}, d.remark)];
  else if (st === 'miss') { what = h('span', { class: 'line miss' }, '没有记录'); side = '补记'; }
  else if (st === 'today') { what = h('span', { class: 'line' }, '今天还没记'); side = '记今天'; }
  else if (st === 'sunday') what = h('span', { class: 'line soft' }, '休息日');
  else what = h('span', { class: 'line soft' }, dow(iso) === 7 ? '休息日' : '');
  if (st === 'future') return h('li', { class: 'day future' }, date, h('span', { class: 'what' }, what));
  return h('li', { class: `day ${st}` }, h('button', { type: 'button', onclick: open, 'aria-label': `${dateZh(iso)} 星期${dowZh(iso)}` }, date, h('span', { class: 'what' }, what), side && h('span', { class: `side ${['miss', 'today'].includes(st) ? 'cta' : ''}` }, side)));
}

function weekBox(no) {
  const w = weekStatus(no, store.S.days, today());
  const raw = w.dates.filter((x) => needsEnglish(store.day(x)));
  const say = w.future ? '还没到' : w.full ? '写完了' : `记了 ${w.logged} 天${w.missing ? `，漏了 ${w.missing} 天` : ''}`;
  return h('section', { class: 'week' },
    h('header', {},
      no > 1 ? h('a', { class: 'icon-btn', 'aria-label': '上一周', ...week(no - 1) }, icon('back')) : h('span', { class: 'icon-btn' }),
      h('div', {}, h('h2', {}, `第 ${no} 周`), h('p', {}, `${rangeZh(weekStart(no), weekEnd(no))}，${say}`)),
      no < TOTAL_WEEKS ? h('a', { class: 'icon-btn', 'aria-label': '下一周', ...week(no + 1) }, icon('next')) : h('span', { class: 'icon-btn' })),
    h('ul', { class: 'days' }, w.dates.map(dayRow)),
    raw.length > 0 && h('footer', {}, h('p', {}, `有 ${raw.length} 天还没写英文。`), h('a', { class: 'btn', href: `#/organize/w${no}` }, '用 AI 整理这一周')));
}

export function home(arg) {
  const now = today();
  const no = clampWeek(Number(arg) || weekOf(now));
  return {
    title: '记录', tab: 'log', live: true, keepScroll: true,
    el: h('div', { class: 'home' }, panel(no), h('div', { class: 'home-cols' }, h('div', { class: 'home-side' }, todayBox(), notices()), weekBox(no))),
  };
}
