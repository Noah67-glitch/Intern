// 把中文描述交给 AI 整理成英文：复制提示词 → 贴去任何 AI → 把回答贴回来。
import { LEVELS } from '../config.js';
import { dateZh, dowZh, eachDay, isDate, weekEnd, weekOf, weekStart } from '../dates.js';
import { hasContent, needsEnglish } from '../logic.js';
import { buildPrompt, parseReply } from '../ai.js';
import * as store from '../store.js';
import { back as goBack } from '../nav.js';
import { copy, h, swap, toast } from '../ui.js';

export function organizeView(scope) {
  const one = isDate(scope); const no = one ? weekOf(scope) : Number(String(scope).replace(/^w/, '')) || 1;
  const dates = one ? [scope] : eachDay(weekStart(no), weekEnd(no));
  const able = dates.map((x) => store.day(x)).filter((d) => d && hasContent(d) && (d.kind || 'work') === 'work' && ((d.story || '').trim() || (d.brief || '').trim()));
  const back = one ? `#/day/${scope}` : `#/week/${no}`;
  const title = one ? `整理 ${dateZh(scope)}` : `整理第 ${no} 周`;
  if (!able.length) return { title, back, el: h('div', { class: 'page' }, h('div', { class: 'empty' }, h('p', {}, '这几天还没有中文描述，没有东西可以整理。先去写几句今天发生了什么。'), h('a', { class: 'btn main', href: back, 'data-back': '' }, '去写'))) };

  const picked = new Set(able.filter((d) => one || needsEnglish(d)).map((d) => d.date));
  if (!picked.size) able.forEach((d) => picked.add(d.date));
  const prompt = () => buildPrompt(able.filter((d) => picked.has(d.date)));
  const preview = h('pre', {}); const result = h('div', {});
  const draw = () => { preview.textContent = picked.size ? prompt() : ''; const off = !picked.size; copyBtn.disabled = off; if (shareBtn) shareBtn.disabled = off; };
  const copyBtn = h('button', { type: 'button', class: 'btn main', onclick: async () => toast(await copy(prompt()) ? '复制好了，去贴给 AI' : '复制不了，请打开下面的提示词手动选取') }, '复制提示词');
  const shareBtn = navigator.share && !store.S.demo && h('button', { type: 'button', class: 'btn', onclick: () => navigator.share({ text: prompt() }).catch(() => {}) }, '直接传去 AI App');
  const reply = h('textarea', { rows: 6, class: 'reply', placeholder: '把 AI 的整段回答贴在这里', 'aria-label': 'AI 的回答', oninput: () => { swap(result); } });

  const check = () => {
    let r;
    try { r = parseReply(reply.value, able.map((d) => d.date)); } catch (e) { swap(result, h('p', { class: 'warnbox' }, e.message)); return; }
    const use = new Set(r.days.map((d) => d.date));
    const btn = h('button', { type: 'button', class: 'btn main big', onclick: () => apply(r.days.filter((d) => use.has(d.date))) }, '放进记录');
    swap(result, h('h2', {}, '看一遍，对了才放进去'), h('p', { class: 'hint' }, 'AI 有时会写得太夸张，或加上你没做过的事。放进去之后还能改。'),
      r.skipped.length > 0 && h('p', { class: 'warnbox' }, `有 ${r.skipped.length} 天没读到：${r.skipped.join('、')}`),
      r.days.map((d) => h('section', { class: 'part got' },
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: true, onchange: (e) => { e.target.checked ? use.add(d.date) : use.delete(d.date); btn.disabled = !use.size; } }), h('b', {}, `${dateZh(d.date)} 星期${dowZh(d.date)}`), store.day(d.date)?.items?.length > 0 && h('small', {}, '会换掉现有的英文')),
        h('div', { lang: 'en' }, h('h3', {}, d.title), d.intro && h('p', {}, d.intro), h('ul', {}, d.items.map((i) => h('li', {}, i.en, h('small', { lang: 'zh' }, LEVELS.find((l) => l.id === i.lv).zh))))),
        d.fixes.length > 0 && h('p', { class: 'hint' }, `另外会加 ${d.fixes.length} 条故障笔记：${d.fixes.map((f) => f.title).join('、')}`))), btn);
    result.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  async function apply(list) {
    try {
      for (const g of list) {
        const d = store.draft(g.date);
        await store.saveDay({ ...d, title: g.title, intro: g.intro, items: g.items.map((i) => ({ ...i, id: store.newId() })) });
        const had = store.fixes().filter((f) => f.date === g.date).map((f) => f.title);
        for (const f of g.fixes) if (!had.includes(f.title)) await store.saveFix({ ...f, date: g.date, cat: d.cats[0] || 'print' });
      }
      toast(`${list.length} 天的英文放好了`); goBack(back);
    } catch (e) { toast(`没存到：${e.message}`, { bad: true }); }
  }
  draw();
  return {
    title, back,
    el: h('div', { class: 'page narrow organize' },
      h('section', { class: 'part' }, h('h2', {}, '1. 把提示词交给 AI'), h('p', {}, '免费版的 Claude、ChatGPT、Gemini 都可以。里面已经写好规则：只用你写的内容，不能自己加。'),
        !one && h('ul', { class: 'pick' }, able.map((d) => h('li', {}, h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: picked.has(d.date), onchange: (e) => { e.target.checked ? picked.add(d.date) : picked.delete(d.date); draw(); } }), h('b', {}, `周${dowZh(d.date)}`), h('span', {}, d.brief || d.story.slice(0, 30)), !needsEnglish(d) && h('small', {}, '已有英文'))))),
        h('div', { class: 'row' }, copyBtn, shareBtn), h('details', { class: 'more' }, h('summary', {}, '看提示词写了什么'), preview)),
      h('section', { class: 'part' }, h('h2', {}, '2. 把回答贴回来'), reply,
        h('div', { class: 'row' }, navigator.clipboard?.readText && h('button', { type: 'button', class: 'btn', onclick: async () => { try { reply.value = await navigator.clipboard.readText(); check(); } catch { toast('浏览器不给读剪贴板，请长按输入框自己贴上'); reply.focus(); } } }, '从剪贴板贴上'), h('button', { type: 'button', class: 'btn', onclick: check }, '检查'))),
      result),
  };
}
