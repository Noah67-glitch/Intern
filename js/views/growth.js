// 「成长」：技能、工时、津贴。
import { CAT, CATS, PERIODS } from '../config.js';
import { dateZh, today } from '../dates.js';
import { catCounts, hasContent, hoursText, overtime, resumeText, skillStats, workedMinutes } from '../logic.js';
import * as store from '../store.js';
import { copy, h, sheet, toast, wire } from '../ui.js';

const money = (n) => `RM ${n.toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// 每个月的天数、工时、津贴
export function monthRows(profile = store.profile(), now = today()) {
  return PERIODS.filter((p) => p.from <= now).map((p) => {
    const list = store.liveDays().filter((d) => d.date >= p.from && d.date <= p.to && (d.kind || 'work') === 'work');
    const min = list.reduce((a, d) => a + workedMinutes(d), 0);
    const ot = list.reduce((a, d) => a + overtime(d, profile), 0);
    const extra = list.reduce((a, d) => a + (Number(d.extra) || 0), 0);
    const pay = list.length ? (Number(profile.payMonth) || 0) + list.length * (Number(profile.payDay) || 0) + extra : 0;
    return { p, days: list.length, min, ot, extra, pay };
  });
}

export function growthView() {
  const days = store.S.days; const stats = skillStats(days);
  const counts = catCounts([...days.values()]); const most = Math.max(1, ...Object.values(counts));
  const rows = monthRows(); const sum = (k) => rows.reduce((a, r) => a + r[k], 0);
  if (![...days.values()].some(hasContent)) {
    return { title: '成长', tab: 'growth', live: true, el: h('div', { class: 'page' }, h('div', { class: 'empty' }, h('p', {}, '记了几天之后，这里会看到你练过哪些技能、哪些已经能自己做，还有每个月的工时和津贴。'), h('a', { class: 'btn', href: '#/' }, '去记录'))) };
  }
  const firsts = stats.filter((s) => s.firstDo && !['learn', 'admin'].includes(s.cat)).sort((a, b) => b.firstDo.localeCompare(a.firstDo)).slice(0, 3);
  const bar = (s) => h('span', { class: 'lv', role: 'img', 'aria-label': `看 ${s.see} 次，帮忙 ${s.help} 次，自己做 ${s.do} 次` }, ['see', 'help', 'do'].map((k) => s[k] > 0 && h('i', { class: k, style: { 'flex-grow': String(s[k]) } }, s[k])));
  const top = Math.max(1, ...stats.map((s) => s.total));
  const line = (s) => h('li', {}, h('button', { type: 'button', onclick: () => detail(s) }, s.cat && wire(s.cat), h('span', { class: 'name' }, s.zh), h('span', { class: 'lv-box' }, h('span', { style: { width: `${(s.total / top) * 100}%`, 'min-width': `${['see', 'help', 'do'].filter((k) => s[k]).length * 24}px` } }, bar(s)))));
  const detail = (s) => sheet({ title: s.zh, body: [h('p', { class: 'hint' }, `${s.name}，练过 ${s.days} 天。`), h('ul', { class: 'evidence' }, s.log.slice().reverse().map((l) => h('li', {}, h('small', {}, `${dateZh(l.date)}，${{ see: '看', help: '帮忙', do: '自己做' }[l.lv]}`), h('span', { lang: 'en' }, l.en))))] });

  return {
    title: '成长', tab: 'growth', live: true, keepScroll: true,
    el: h('div', { class: 'page growth' },
      h('section', { class: 'part' }, h('h2', {}, '练过的技能'),
        firsts.length > 0 && h('p', { class: 'lead' }, `最近开始能自己做：${firsts.map((s) => s.zh).join('、')}。`),
        stats.length > 0 ? [h('p', { class: 'legend' }, h('i', { class: 'see' }), '看', h('i', { class: 'help' }), '帮忙', h('i', { class: 'do' }), '自己做'),
          h('ul', { class: 'skills' }, stats.slice(0, 12).map(line)),
          stats.length > 12 && h('details', { class: 'more' }, h('summary', {}, `另外 ${stats.length - 12} 种`), h('ul', { class: 'skills' }, stats.slice(12).map(line))),
          h('button', { type: 'button', class: 'btn', onclick: async () => toast(await copy(resumeText(stats)) ? '复制好了，贴去履历里再修一修' : '复制不了') }, '复制成英文，写履历用')]
          : h('p', { class: 'empty' }, '写了英文句子之后，技能会自动统计。')),
      h('div', { class: 'col' },
        h('section', { class: 'part' }, h('h2', {}, '时间都花在哪里'),
          h('ul', { class: 'runs' }, CATS.filter((c) => counts[c.id]).map((c) => h('li', {}, h('span', {}, c.zh), h('span', { class: 'run' }, h('i', { class: `wire lie ${c.stripe ? 'stripe' : ''}`, style: { '--c': CAT[c.id].color, width: `${(counts[c.id] / most) * 100}%` } })), h('b', {}, `${counts[c.id]} 天`))))),
        h('section', { class: 'part' }, h('h2', {}, '工时和津贴'),
          h('div', { class: 'scroll' }, h('table', { class: 'num' },
            h('thead', {}, h('tr', {}, ['月份', '天数', '工时', '加班', '津贴'].map((x) => h('th', {}, x)))),
            h('tbody', {}, rows.map((r) => h('tr', {}, h('td', {}, r.p.zh), h('td', {}, r.days), h('td', {}, hoursText(r.min)), h('td', {}, hoursText(r.ot)), h('td', {}, money(r.pay))))),
            rows.length > 1 && h('tfoot', {}, h('tr', {}, h('td', {}, '合计'), h('td', {}, sum('days')), h('td', {}, hoursText(sum('min'))), h('td', {}, hoursText(sum('ot'))), h('td', {}, money(sum('pay'))))))),
          h('p', { class: 'hint' }, '加班是超过平常上下班时间的部分。固定津贴在设置里填，每天的额外津贴在当天的记录里填。'))),
    ),
  };
}
