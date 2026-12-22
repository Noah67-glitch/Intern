// 写一天的记录。边写边自动存。
import { CATS, HOLIDAYS, KINDS, LEVELS } from '../config.js';
import { addDays, dateZh, dowZh, inTerm, today, weekOf } from '../dates.js';
import { autoIntro, autoTitle, BLANK, CJK, hasContent, hoursText, overtime, workedMinutes } from '../logic.js';
import { PHRASES, sentence } from '../data/phrases.js';
import * as store from '../store.js';
import { back } from '../nav.js';
import { photoUrl, shrink } from '../photos.js';
import { choose, confirmBox, field, grow, h, icon, plug, sheet, swap, toast } from '../ui.js';
import { fixDialog, fixCard } from './notes.js';

// 帮你回想的开头，点了就接在描述后面
const STARTERS = ['到了之后发现', '技术员先检查', '原来是因为', '试了', '最后', '我负责', '今天学到'];

export function dayView(iso) {
  const d = store.draft(iso);
  let dirty = false; let timer = 0; let saving = Promise.resolve();
  const status = h('span', { class: 'saved', role: 'status' }, store.day(iso) ? '存好了' : '');
  const touch = () => { dirty = true; status.textContent = '…'; clearTimeout(timer); timer = setTimeout(flush, 500); };
  const put = (k) => (e) => { d[k] = e.target.value; touch(); };
  function flush() {
    clearTimeout(timer);
    if (!dirty) return saving;
    dirty = false;
    saving = saving.then(() => store.saveDay(d)).then(() => { if (!dirty) status.textContent = '存好了'; }, (e) => { dirty = true; status.textContent = '没存到'; toast(`没存到：${e.message}`, { bad: true }); });
    return saving;
  }
  const onHide = () => { if (document.visibilityState === 'hidden') flush(); };
  document.addEventListener('visibilitychange', onHide); addEventListener('pagehide', flush);

  // ── 上班以外的日子 ──
  const remark = h('input', { type: 'text', value: d.remark || '', placeholder: '例如 Chinese New Year', oninput: put('remark') });
  const restPart = h('section', { class: 'part' }, field('说明（英文，会写进月报）', remark));

  // ── 地点 ──
  const visits = h('input', { type: 'number', inputmode: 'numeric', min: 0, max: 20, value: d.visits ?? '', placeholder: '几家', 'aria-label': '去了几家客户', oninput: (e) => { d.visits = e.target.value; touch(); drawIntro(); } });
  const visitBox = h('label', { class: 'visits' }, '去了', visits, '家客户');
  const place = h('div', { class: 'row' }, choose([['onsite', '出外勤'], ['office', '在公司']], d.place, (v) => { d.place = v; store.set('_place', v); visitBox.hidden = v !== 'onsite'; touch(); drawIntro(); }, { label: '在哪里' }), visitBox);
  visitBox.hidden = d.place !== 'onsite';

  const plugBox = h('div', {});
  const drawPlug = () => swap(plugBox, plug(d.cats, (v) => { d.cats = v; touch(); drawIntro(); }));

  // ── 描述 ──
  const brief = h('input', { type: 'text', value: d.brief || '', placeholder: '例如：去客户那边装打印机', maxlength: 60, oninput: put('brief') });
  const story = grow({ class: 'story', value: d.story || '', placeholder: '像讲给朋友听那样写就好。去了哪里，看到什么，哪里坏了，怎么找到原因，最后怎么解决？', oninput: put('story') });
  const starters = h('div', { class: 'starters' }, STARTERS.map((t) => h('button', { type: 'button', onclick: () => {
    const v = story.value; story.value = v && !/[\s，。]$/.test(v) ? `${v}。${t}` : v + t;
    d.story = story.value; story.dispatchEvent(new Event('input')); story.focus(); story.setSelectionRange(story.value.length, story.value.length);
  } }, `${t}…`)));

  // ── 英文 ──
  const title = h('input', { type: 'text', value: d.title || '', lang: 'en', oninput: put('title') });
  const intro = grow({ value: d.intro || '', lang: 'en', oninput: put('intro') });
  const drawIntro = () => { title.placeholder = autoTitle(d); intro.placeholder = autoIntro(d); };
  const list = h('ul', { class: 'items' });
  function drawItems() {
    swap(list, d.items.map((it, i) => {
      const p = PHRASES.find((x) => x.id === it.pid);
      const text = grow({ value: it.en, lang: 'en', class: CJK.test(it.en) || BLANK.test(it.en) ? 'warn' : '', 'aria-label': `第 ${i + 1} 句英文`, oninput: (e) => { it.en = e.target.value; it.pid = null; e.target.classList.toggle('warn', CJK.test(it.en) || BLANK.test(it.en)); touch(); } });
      return h('li', {}, text, h('div', { class: 'item-foot' },
        p?.fixed ? h('small', {}, it.zh) : choose(LEVELS.map((l) => [l.id, l.zh]), it.lv, (lv) => { it.lv = lv; if (p) { it.en = sentence(p, lv); drawItems(); } touch(); }, { label: '你的参与程度', small: true }),
        h('button', { type: 'button', class: 'icon-btn', 'aria-label': '删掉这句', onclick: () => { d.items.splice(i, 1); drawItems(); touch(); } }, icon('close', 18))));
    }));
    if (!d.items.length) list.append(h('li', { class: 'empty' }, '还没有英文。从句库点选最快，也可以先写中文，周末再一次交给 AI 整理。'));
    drawIntro();
  }
  const addItems = (arr) => {
    d.items.push(...arr);
    const used = new Set(arr.map((i) => PHRASES.find((p) => p.id === i.pid)?.cat).filter(Boolean)); // 选了换碳粉，就是做了打印机的工作
    if ([...used].some((c) => !d.cats.includes(c))) { d.cats = CATS.map((c) => c.id).filter((c) => d.cats.includes(c) || used.has(c)); drawPlug(); }
    drawItems(); touch();
  };
  const english = h('section', { class: 'part' }, h('h2', {}, '写进月报的英文'),
    list,
    h('div', { class: 'row' },
      h('button', { type: 'button', class: 'btn', onclick: () => phrasePicker(d, addItems) }, icon('plus', 18), '从句库选'),
      h('button', { type: 'button', class: 'btn', onclick: () => { addItems([{ id: store.newId(), en: '', zh: '', lv: 'help', skills: [] }]); list.lastElementChild.querySelector('textarea').focus(); } }, '自己写'),
      h('button', { type: 'button', class: 'btn', onclick: async () => { if (!(d.story || '').trim() && !(d.brief || '').trim()) { toast('先在上面写几句中文，AI 才有东西可以整理'); story.focus(); return; } await flush(); location.hash = `#/organize/${iso}`; } }, '用 AI 整理')),
    h('details', { class: 'more', open: Boolean(d.title || d.intro) }, h('summary', {}, '标题和开头句（不写会自动产生）'), field('这一天的标题', title), field('开头句', intro)));

  // ── 问题 ──
  const fixList = h('div', {});
  const drawFixes = () => swap(fixList, store.fixes().filter((f) => f.date === iso).map((f) => fixCard(f, drawFixes)));
  const problems = h('section', { class: 'part' }, h('h2', {}, '遇到的问题'), fixList,
    h('button', { type: 'button', class: 'btn', onclick: () => fixDialog({ date: iso, cat: d.cats[0] || 'print' }, drawFixes) }, icon('plus', 18), '记下问题和解决方法'));

  // ── 照片 ──
  const photos = photoSection(iso);

  // ── 工时 ──
  const sum = h('p', { class: 'sum', role: 'status' });
  const drawSum = () => { const m = workedMinutes({ ...d, cats: ['x'] }); const ot = overtime({ ...d, cats: ['x'] }, store.profile()); sum.textContent = m ? `共 ${hoursText(m)} 小时${ot ? `，比平常多 ${hoursText(ot)} 小时` : ''}` : '填好上下班时间，会自动算'; };
  const time = (k, label) => field(label, h('input', { type: 'time', value: d[k] || '', oninput: (e) => { d[k] = e.target.value; touch(); drawSum(); } }));
  const hours = h('section', { class: 'part' }, h('h2', {}, '工时和津贴'),
    h('div', { class: 'times' }, time('start', '上班'), time('end', '下班'), field('休息（分钟）', h('input', { type: 'number', inputmode: 'numeric', min: 0, step: 5, value: d.brk ?? '', oninput: (e) => { d.brk = e.target.value; touch(); drawSum(); } }))),
    sum,
    h('div', { class: 'grid2' }, field('额外津贴（RM）', h('input', { type: 'number', inputmode: 'decimal', min: 0, step: '0.01', value: d.extra ?? '', placeholder: '0', oninput: put('extra') })), field('备注', h('input', { type: 'text', value: d.extraNote || '', placeholder: '例如：过路费、加班', oninput: put('extraNote') }))));

  const work = h('div', { class: 'work' },
    h('div', { class: 'col' },
      h('section', { class: 'part' }, place, h('h2', {}, '做了哪类工作'), plugBox, h('p', { class: 'hint' }, '8 条线照水晶头 T568B 的顺序排。')),
      h('section', { class: 'part' }, field('一句话', brief), field('今天发生了什么', story), starters, h('p', { class: 'hint' }, '客户用代号就好，例如“A 客户”。')),
      problems),
    h('div', { class: 'col' }, english, photos, hours));

  const kinds = choose(KINDS.map((k) => [k.id, k.zh]), d.kind, (v) => {
    d.kind = v;
    if (v === 'ph' && !d.remark && HOLIDAYS[iso]) { d.remark = HOLIDAYS[iso].en; remark.value = d.remark; }
    drawKind(); touch();
  }, { label: '这一天是' });
  function drawKind() { work.hidden = d.kind !== 'work'; restPart.hidden = d.kind === 'work' || d.kind === 'off'; }

  drawPlug(); drawItems(); drawFixes(); drawSum(); drawKind();

  const near = (n) => { const x = addDays(iso, n); return inTerm(x) && x <= today() ? x : null; };
  const el = h('div', { class: 'editor' }, h('div', { class: 'kinds' }, kinds), restPart, work,
    h('div', { class: 'row' },
        near(-1) && h('a', { class: 'btn', href: `#/day/${near(-1)}`, 'data-replace': '' }, '前一天'),
        near(1) && h('a', { class: 'btn', href: `#/day/${near(1)}`, 'data-replace': '' }, '后一天'),
        hasContent(store.day(iso)) && h('button', { type: 'button', class: 'btn danger-text', onclick: async () => {
          if (!await confirmBox({ title: '删掉这天的记录？', text: '文字和照片都会删掉，不能还原。故障笔记会留着。', ok: '删掉', danger: true })) return;
          dirty = false; clearTimeout(timer); await saving; await store.removeDay(iso); toast('删掉了'); back(`#/week/${weekOf(iso)}`);
        } }, '删掉这天')));

  return {
    title: `${dateZh(iso)} 星期${dowZh(iso)}`, sub: inTerm(iso) ? `第 ${weekOf(iso)} 周` : '实习以外', back: `#/week/${weekOf(iso)}`, el,
    extra: [status, h('a', { class: 'btn main small', href: `#/week/${weekOf(iso)}`, 'data-back': '' }, '完成')],
    leave: async () => { document.removeEventListener('visibilitychange', onHide); removeEventListener('pagehide', flush); await flush(); },
  };
}

// ── 照片区，工作环境照片页也用同一个 ───────────────────
export function photoSection(key, { title = '照片', hint = '老师的样本每周都要有 Pictures and Proof of Working。拍之前先问过客户，别拍到屏幕上的资料。', max = 0, report = true, slot = '', caption = '' } = {}) {
  const grid = h('div', { class: 'photos' });
  const mine = () => store.photosOf(key).filter((p) => (p.slot || '') === slot);
  const timers = {}; // 说明边写边存，离开页面也会存完
  const take = async (e) => {
    const files = [...e.target.files]; e.target.value = '';
    for (const f of files) {
      if (max && mine().length >= max) { toast(`这里最多 ${max} 张`); break; }
      try { await store.savePhoto({ ...await shrink(f), date: key, slot, caption: mine().length ? '' : caption }); draw(); } catch (err) { toast(err.message, { bad: true }); }
    }
  };
  // 手机上可以直接开相机；电脑只有选文件
  const phone = matchMedia('(pointer: coarse)').matches;
  const pick = h('input', { type: 'file', accept: 'image/*', multiple: max !== 1, hidden: true, onchange: take });
  const cam = phone && h('input', { type: 'file', accept: 'image/*', capture: slot === 'selfie' ? 'user' : 'environment', hidden: true, onchange: take });
  const addBtn = h('div', { class: 'row' }, phone && h('button', { type: 'button', class: 'btn', onclick: () => cam.click() }, icon('camera', 20), '拍照'), h('button', { type: 'button', class: 'btn', onclick: () => pick.click() }, !phone && icon('camera', 20), phone ? '从相册选' : '加照片'));
  function draw() {
    const list = mine();
    swap(grid, list.map((p) => h('figure', {},
      p.blob ? h('img', { src: photoUrl(p), alt: p.caption || '还没写说明的照片', loading: 'lazy' }) : h('div', { class: 'noimg' }, '图片还没同步过来'),
      h('button', { type: 'button', class: 'icon-btn on-img', 'aria-label': '删掉这张照片', onclick: async () => { if (await confirmBox({ title: '删掉这张照片？', text: '删了不能还原。', ok: '删掉', danger: true })) { await store.removePhoto(p.id); draw(); } } }, icon('close', 18)),
      grow({ lang: 'en', value: p.caption || '', placeholder: '英文说明', 'aria-label': '照片的英文说明', class: CJK.test(p.caption || '') ? 'warn' : '', oninput: (e) => {
        const text = e.target.value; e.target.classList.toggle('warn', CJK.test(text));
        clearTimeout(timers[p.id]); timers[p.id] = setTimeout(() => { const now = store.S.photos.get(p.id); if (now && !now.deleted) store.savePhoto({ ...now, caption: text.trim() }); }, 350);
      } }),
      report && h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: p.inReport !== false, onchange: (e) => store.savePhoto({ ...store.S.photos.get(p.id), inReport: e.target.checked }) }), '放进月报'))));
    addBtn.hidden = Boolean(max && list.length >= max);
  }
  draw();
  return h('section', { class: 'part' }, h('h2', {}, title), hint && h('p', { class: 'hint' }, hint), grid, addBtn, pick, cam);
}

// ── 句库 ──────────────────────────────────────────────
function phrasePicker(d, done) {
  const used = {}; for (const x of store.liveDays()) for (const i of x.items || []) if (i.pid) used[i.pid] = (used[i.pid] || 0) + 1;
  const chosen = new Map(); let lv = 'help'; let cat = d.cats[0] || 'print'; let q = '';
  const list = h('ul', { class: 'phrases' });
  const ok = h('button', { type: 'button', class: 'btn main', onclick: () => { done([...chosen.values()].map(({ p, lv: l }) => ({ id: store.newId(), pid: p.id, en: sentence(p, l), zh: p.zh, lv: l, skills: p.skills }))); box.close(); } });
  const tabs = h('div', { class: 'tabs' }, CATS.map((c) => h('button', { type: 'button', onclick: () => { cat = c.id; q = ''; search.value = ''; draw(); list.scrollTop = 0; } }, h('i', { class: `wire ${c.stripe ? 'stripe' : ''}`, style: { '--c': c.color } }), c.zh)));
  const search = h('input', { type: 'search', placeholder: '找句子，例如：碳粉', 'aria-label': '找句子', oninput: (e) => { q = e.target.value.trim().toLowerCase(); draw(); } });
  const draw = () => {
    const show = PHRASES.filter((p) => (q ? `${p.zh} ${p.past}`.toLowerCase().includes(q) : p.cat === cat)).sort((a, b) => (used[b.id] || 0) - (used[a.id] || 0)); // 常用的排前面
    [...tabs.children].forEach((b, i) => b.setAttribute('aria-pressed', String(!q && CATS[i].id === cat)));
    swap(list, show.map((p) => {
      const on = chosen.get(p.id); const had = d.items.some((i) => i.pid === p.id);
      return h('li', {}, h('button', { type: 'button', 'aria-pressed': String(Boolean(on)), onclick: () => { on ? chosen.delete(p.id) : chosen.set(p.id, { p, lv: p.fixed || lv }); draw(); } },
        h('span', { class: 'tick' }, on && icon('check', 16)), h('span', {}, h('b', {}, p.zh, had && h('small', {}, '（这天已经有了）')), h('span', { lang: 'en' }, sentence(p, on ? on.lv : lv)))));
    }), !show.length && h('li', { class: 'empty' }, '没有这一句。可以关掉，用“自己写”。'));
    ok.textContent = chosen.size ? `加进去（${chosen.size} 句）` : '加进去'; ok.disabled = !chosen.size;
  };
  const box = sheet({
    title: '从句库选', wide: true,
    body: [h('div', { class: 'pick-top' }, h('div', { class: 'row' }, h('span', {}, '我是'), choose(LEVELS.map((l) => [l.id, l.full]), lv, (v) => { lv = v; draw(); }, { label: '你的参与程度' })), search, tabs), list],
    foot: [h('p', { class: 'hint' }, '只选真的做过的，老师和公司主管都会看。'), ok],
  });
  draw();
}
