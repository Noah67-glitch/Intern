// 「月报」：检查缺什么、预览、导出 Word。
import { PERIODS, TASKS, WHOLE } from '../config.js';
import { dateEn, dateZh, dowEn, rangeEn, rangeZh, today, untilZh, weeksIn } from '../dates.js';
import { buildReport, hoursText, skillStats } from '../logic.js';
import { fillTemplate, inspectTemplate, reportDocx } from '../docx.js';
import { download, envName, reportName, TYPES } from '../files.js';
import { photoUrl, withBytes } from '../photos.js';
import { photoPdf } from '../pdf.js';
import * as store from '../store.js';
import { choose, confirmBox, h, icon, swap, toast } from '../ui.js';
import { monthRows } from './growth.js';
import { photoSection } from './day.js';

// 先看还没交的那一份：2 月 1 日打开，应该看到 1 月
const current = () => PERIODS.find((p) => p.from <= today() && !store.submitted(p.id)) || PERIODS.find((p) => today() <= p.to) || PERIODS[PERIODS.length - 1];

// 哪里还没补好，一类一行，点日期就能去改
const SAY = {
  miss: (n) => `${n} 天没有记录`, ask: (n) => `${n} 天可能是公假，还没确认`, noen: (n) => `${n} 天还没写英文，不会出现在月报里`,
  cjk: (n) => `${n} 天的英文里夹着中文`, blank: (n) => `${n} 天的句子里还有 [ ] 没填`, caption: (n) => `${n} 天的照片没写说明`, nophoto: (n) => `${n} 周没有照片`,
};
function checklist({ issues, weeks }) {
  if (!issues.length && !weeks.some((w) => w.days.length)) return h('p', { class: 'empty' }, '这段时间还没有记录。');
  const kinds = Object.keys(SAY).map((k) => [k, issues.filter((i) => i.type === k)]).filter(([, l]) => l.length);
  if (!kinds.length) return h('p', { class: 'okbox' }, icon('check', 20), '都齐了，可以导出。');
  return h('ul', { class: 'gaps' }, kinds.map(([k, l]) => h('li', {}, h('b', {}, SAY[k](l.length)), h('span', {}, l.slice(0, 12).map((i) => h('a', { href: k === 'nophoto' ? `#/week/${i.week}` : `#/day/${i.date}` }, k === 'nophoto' ? `第 ${i.week} 周` : dateZh(i.date))), l.length > 12 && `还有 ${l.length - 12} 天`))));
}

function paper(rep, pf, dates) {
  const week = (w) => h('tr', {}, h('td', { class: 'no' }, h('b', {}, w.no), dates && h('small', {}, `(${rangeEn(w.from, w.to)})`)), h('td', {},
    rep.style === 'week'
      ? [w.points.length > 0 && h('ol', {}, w.points.map((t) => h('li', {}, t))), w.days.filter((d) => d.rest).map((d) => h('p', {}, `${dowEn(d.date)}, ${dateEn(d.date)}: ${d.title}`))]
      : w.days.map((d) => h('section', {}, h('h4', {}, h('a', { href: `#/day/${d.date}` }, `${dowEn(d.date)}: ${d.title}`)), d.intro && h('p', {}, d.intro), d.items.length > 0 && h('ul', {}, d.items.map((t) => h('li', {}, t))))),
    w.photos.length > 0 && [h('p', { class: 'pics-title' }, 'Pictures and Proof of Working:'), h('div', { class: 'pics' }, w.photos.map((p) => h('figure', {}, p.blob && h('img', { src: photoUrl(p), alt: p.caption || '' }), p.caption && h('figcaption', {}, p.caption))))]));
  return h('div', { class: 'paper', lang: 'en', tabindex: 0, role: 'region', 'aria-label': '月报预览' }, h('h3', {}, rep.period.id === 'all' ? 'FINAL REPORT MATERIAL' : 'MONTHLY PROGRESS REPORT'), h('p', { class: 'mid' }, rep.period.en), h('p', { class: 'mid small' }, [pf.name, pf.studentId, pf.programme].filter(Boolean).join(', ')),
    h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Week'), h('th', {}, 'Projects / Activities'))), h('tbody', {}, rep.weeks.filter((w) => rep.period.id !== 'all' || w.days.length || w.photos.length).map(week))));
}

export function reportView(arg) {
  const period = [...PERIODS, WHOLE].find((p) => p.id === arg) || current();
  const pf = store.profile(); const whole = period.id === 'all';
  const opt = { style: 'day', dates: true, ...store.get('_report', {}) };
  const weeks = weeksIn(period.from, period.to);
  const build = (photos = store.livePhotos()) => buildReport({ period, weeks, days: store.S.days, photos, style: opt.style });
  const task = TASKS.find((t) => t.id === (whole ? 'final' : period.id));
  const slot = h('div', {}); const gaps = h('div', {}); const tplBox = h('div', {}); const after = h('div', {});

  const draw = () => { const rep = build(); swap(slot, paper(rep, pf, opt.dates)); swap(gaps, !pf.name && h('p', { class: 'warnbox' }, '还没填名字，文件名和月报会缺资料。', h('a', { href: '#/settings' }, '去填')), checklist(rep)); };
  const change = (patch) => { Object.assign(opt, patch); store.set('_report', opt); draw(); };

  async function make() {
    const tpl = whole ? null : store.get('template');
    const rep = build(await withBytes(store.livePhotos().filter((p) => p.date >= period.from && p.date <= period.to)));
    const extras = whole ? { fixes: store.fixes().slice().reverse(), skills: skillStats(store.S.days), hours: monthRows().map((r) => [r.p.en, `${r.days}`, hoursText(r.min)]) } : null;
    return tpl ? fillTemplate(tpl.bytes, rep, pf, { dates: opt.dates }) : reportDocx(rep, pf, { dates: opt.dates, extras });
  }
  const btn = h('button', { type: 'button', class: 'btn main big', onclick: async () => {
    btn.disabled = true;
    try {
      const name = `${reportName(period, pf)}.docx`;
      await download(await make(), name, TYPES.docx);
      swap(after, h('div', { class: 'okbox tall' }, h('b', {}, `已导出 ${name}`), whole ? h('p', {}, '这是素材，不是可以直接交的期末报告。正式的要照 FOCS_StudF04 的格式写。') : h('ol', {}, h('li', {}, '用 Word 打开，从头看一遍'), h('li', {}, '另存为 PDF，文件名不用改'), h('li', {}, '交到 Google Classroom'))));
    } catch (e) { toast(e.message, { bad: true, ms: 9000 }); } finally { btn.disabled = false; }
  } }, '导出 Word');

  // ── 学校的模板 ──
  const pick = h('input', { type: 'file', accept: '.docx,.dotx,.doc', hidden: true, onchange: async (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const bytes = new Uint8Array(await f.arrayBuffer()); const info = inspectTemplate(bytes);
      if (!info.tables) throw new Error('这份文件里找不到写着 Week 和 Projects / Activities 的表格，请确认是 FOCS_StudF03');
      await store.set('template', { name: f.name, bytes }); drawTpl(); toast('模板放好了，之后导出都会用它');
    } catch (err) { toast(err.message, { bad: true, ms: 9000 }); }
  } });
  function drawTpl() {
    const t = store.get('template');
    btn.textContent = t && !whole ? '填进模板，导出 Word' : '导出 Word';
    swap(tplBox, whole ? null : t
      ? h('div', { class: 'tpl' }, h('p', {}, '用的模板：', h('b', {}, t.name)), h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn small', onclick: () => pick.click() }, '换一份'), h('button', { type: 'button', class: 'btn small danger-text', onclick: async () => { if (await confirmBox({ title: '不用这份模板了？', text: '之后会用 App 自己的版面导出。', ok: '拿掉' })) { await store.set('template', null); drawTpl(); } } }, '拿掉')))
      : h('div', { class: 'tpl' }, h('p', {}, h('b', {}, '老师规定要用 FOCS_StudF03。'), '先在 Word 里填好名字、学号、公司，再把它放进来，之后每个月会自动填好活动那张表。'), h('button', { type: 'button', class: 'btn', onclick: () => pick.click() }, '放入模板')));
  }

  const done = store.submitted(task.id);
  const doneBox = h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: Boolean(done), onchange: (e) => store.setSubmitted(task.id, e.target.checked) }), whole ? '期末报告交了' : '这份交了');
  draw(); drawTpl();

  return {
    title: '月报', tab: 'report', keepScroll: true,
    el: h('div', { class: 'page report' },
      h('nav', { class: 'periods', 'aria-label': '哪一份' }, [...PERIODS, WHOLE].map((p) => h('a', { href: `#/report/${p.id}`, 'aria-current': p.id === period.id ? 'page' : null, 'data-replace': '' }, p.zh, store.submitted(p.id === 'all' ? 'final' : p.id) && icon('check', 16)))),
      h('div', { class: 'report-cols' },
        h('div', { class: 'col' },
          h('section', { class: 'part' }, h('h2', {}, whole ? '期末报告' : `${period.zh}月报`), h('p', {}, `${rangeZh(period.from, period.to)}。`, h('b', {}, `${dateZh(task.due)}要交，${done ? '已经交了' : untilZh(task.due)}。`)),
            whole && h('p', { class: 'hint' }, '期末报告比实习结束早 13 天截止，别等到最后一周才写。这里会把所有活动、解决过的问题、技能和工时整理成一份 Word，给你当素材。'),
            gaps),
          h('section', { class: 'part' }, h('h2', {}, '写法'), choose([['day', '每天写一段'], ['week', '每周列点']], opt.style, (v) => change({ style: v }), { label: '写法' }), h('p', { class: 'hint' }, '两种都是老师给的样本，挑一种，每个月都用同一种。'),
            h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: opt.dates, onchange: (e) => change({ dates: e.target.checked }) }), '周数下面加上日期'), tplBox, pick, btn, after, doneBox),
          !whole && period.id === '2027-01' && h('section', { class: 'part' }, h('h2', {}, '第一个月还要交照片'), h('p', {}, '工位自拍和公司环境照，合成一份 PDF，跟 1 月月报一起交。'), h('a', { class: 'btn', href: '#/env' }, '准备照片 PDF'))),
        h('section', { class: 'preview' }, h('h2', {}, '预览'), h('p', { class: 'hint' }, '点标题可以回去改那一天。'), slot))),
  };
}

// ── 工作环境照片 ──────────────────────────────────────
export function envView() {
  const pf = store.profile(); const all = () => store.photosOf('env');
  const by = (s) => all().filter((p) => p.slot === s);
  const btn = h('button', { type: 'button', class: 'btn main big', onclick: async () => {
    const list = [...by('selfie'), ...by('place')];
    if (!by('selfie').length) return toast('还差一张工位自拍', { bad: true });
    if (!by('place').length) return toast('还差公司环境的照片，至少一张', { bad: true });
    const name = `${envName(pf)}.pdf`;
    try { await download(photoPdf({ title: 'Working Environment', lines: [['Name', pf.name], ['Student ID', pf.studentId], ['Programme', pf.programme], ['Company', pf.company]], photos: await withBytes(list) }), name, TYPES.pdf); toast(`已导出 ${name}`, { ms: 6000 }); } catch (e) { toast(e.message, { bad: true }); }
  } }, '合成 PDF');
  return {
    title: '工作环境照片', back: '#/report/2027-01',
    el: h('div', { class: 'page narrow' },
      h('p', { class: 'lead' }, '第一个月内拍好，2 月 4 日跟 1 月月报一起交。'),
      !pf.name && h('p', { class: 'warnbox' }, '还没填名字，文件名会缺资料。', h('a', { href: '#/settings' }, '去填')),
      photoSection('env', { title: '工位自拍，1 张', hint: '在你的座位上拍，看得到人和桌面。', max: 1, report: false, slot: 'selfie', caption: 'Selfie at my workstation' }),
      photoSection('env', { title: '公司设施和环境，1 到 5 张', hint: '办公室、工作间、仓库都可以。先问公司能不能拍，避开客户资料和电脑屏幕。', max: 5, report: false, slot: 'place' }),
      h('section', { class: 'part' }, btn, h('p', { class: 'hint' }, `文件名会是：${envName(pf)}.pdf`),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: Boolean(store.submitted('env')), onchange: (e) => store.setSubmitted('env', e.target.checked) }), '照片交了'))),
  };
}
