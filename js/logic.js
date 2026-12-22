// 纯计算，不碰画面也不碰数据库，所以可以单独测试（tests/）。
import { CATS, CAT, HOLIDAYS, KIND, SKILL } from './config.js';
import { addDays, dow, eachDay, inTerm, minutes, today, weekEnd, weekStart } from './dates.js';

export const CJK = /[\u3400-\u9fff\uf900-\ufaff\u3000-\u303f\uff00-\uffef]/;
export const BLANK = /\[[^\]]*\]/; // 句库里等着填的 [topic]

// ── 一天的状态 ────────────────────────────────────────
export function hasContent(d) {
  if (!d || d.deleted) return false;
  if (d.kind && d.kind !== 'work') return true;
  return Boolean((d.brief || '').trim() || (d.story || '').trim() || d.items?.length || d.cats?.length);
}

// done 有记录 / rest 放假 / miss 漏记 / ask 可能放假要确认 / today 今天还没记 / future 还没到 / sunday 平常的休息日 / out 实习以外
export function dayStatus(iso, d, now = today()) {
  if (!inTerm(iso)) return 'out';
  if (hasContent(d)) return d.kind && d.kind !== 'work' ? 'rest' : 'done';
  if (iso > now) return 'future';
  if (dow(iso) === 7) return 'sunday';
  if (HOLIDAYS[iso]) return 'ask';
  return iso === now ? 'today' : 'miss';
}

export function weekStatus(no, days, now = today()) {
  const dates = eachDay(weekStart(no), weekEnd(no)).filter(inTerm);
  const need = dates.filter((x) => dow(x) !== 7);
  const st = need.map((x) => dayStatus(x, days.get(x), now));
  const count = (...k) => st.filter((s) => k.includes(s)).length;
  const logged = count('done', 'rest');
  const full = need.length > 0 && logged === need.length;
  const current = now >= weekStart(no) && now <= weekEnd(no);
  return { no, dates, need: need.length, logged, worked: count('done'), missing: count('miss'), ask: count('ask'), full, current, future: weekStart(no) > now, cat: topCat(dates.map((x) => days.get(x))) };
}

export function catCounts(list) {
  const n = {};
  for (const d of list) if (hasContent(d) && (d.kind || 'work') === 'work') for (const c of dayCats(d)) n[c] = (n[c] || 0) + 1;
  return n;
}
export function topCat(list) {
  const n = catCounts(list);
  return CATS.map((c) => c.id).filter((id) => n[id]).sort((a, b) => n[b] - n[a])[0] || null;
}
// 手动选的类别为主；没选就从英文句子的技能推回来
export function dayCats(d) {
  if (d.cats?.length) return d.cats;
  const found = new Set((d.items || []).flatMap((i) => i.skills || []).map((s) => SKILL[s.toLowerCase()]?.cat).filter(Boolean));
  return CATS.map((c) => c.id).filter((id) => found.has(id));
}

// ── 工时 ──────────────────────────────────────────────
export function workedMinutes(d) {
  if (!hasContent(d) || (d.kind || 'work') !== 'work') return 0;
  const a = minutes(d.start); const b = minutes(d.end);
  if (a === null || b === null) return 0;
  const span = b >= a ? b - a : b + 1440 - a; // 过了午夜
  return Math.max(0, span - (Number(d.brk) || 0));
}
export function standardMinutes(iso, profile) {
  const w = dow(iso);
  if (w === 7 || HOLIDAYS[iso]) return 0;
  const s = w === 6 ? profile.sat : profile.week;
  if (!s) return 0;
  const a = minutes(s.start); const b = minutes(s.end);
  return a === null || b === null ? 0 : Math.max(0, b - a - (Number(s.brk) || 0));
}
export const overtime = (d, profile) => Math.max(0, workedMinutes(d) - standardMinutes(d.date, profile));
export const hoursText = (min) => { const h = min / 60; return Number.isInteger(h) ? `${h}` : h.toFixed(1).replace(/\.0$/, ''); };

// ── 英文 ──────────────────────────────────────────────
const joinAnd = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);

export function autoTitle(d) {
  const n = {};
  for (const i of d.items || []) for (const s of i.skills || []) { const c = SKILL[s.toLowerCase()]?.cat; if (c) n[c] = (n[c] || 0) + 1; }
  const cats = dayCats(d).slice().sort((a, b) => (n[b] || 0) - (n[a] || 0)).slice(0, 2);
  const parts = cats.map((c) => CAT[c].part);
  if (!parts.length) return d.place === 'onsite' ? 'On-site Service Work' : 'Office-based Tasks';
  return `${d.place === 'onsite' ? 'On-site' : 'Office-based'} ${joinAnd(parts)}`;
}
const NUM = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
export function autoIntro(d) {
  const v = Number(d.visits) || 0; const k = d.date ? Number(d.date.slice(8)) % 3 : 0; // 照日期轮流用三种写法，读起来才不会每天一样
  const n = NUM[v] || v; const s = v > 1 ? 's' : '';
  const where = d.place !== 'onsite' ? ['The day was spent at the office.', 'Work on this day was carried out at the office.', 'This was an office-based day.'][k]
    : v ? [`The day was spent at ${n} client site${s}.`, `Service work was carried out at ${n} client site${s}.`, `${String(n)[0].toUpperCase()}${String(n).slice(1)} client site${s} ${v > 1 ? 'were' : 'was'} visited on this day.`][k]
      : ['The day was spent on service work at client sites.', 'Service work was carried out at client sites.', 'This was an on-site working day.'][k];
  return (d.items || []).length > 1 ? `${where} ${['The following tasks were carried out:', 'The main tasks were as follows:', 'The following work was completed:'][k]}` : where;
}
// "Assisted the technician…" → "I assisted the technician…"
// 只有过去式动词开头的句子才加 I；"RAM was upgraded" 这种就照原样
const PAST = new Set('agreed began bought brought built came chose cut did drew drove dug fed felt found gave got held kept knew laid learnt led left lent made met put ran read saw sent set shut sold spent split spoke stood swept taught thought told took understood undid went wore wound wrote'.split(' '));
export function firstPerson(en) {
  const s = en.trim();
  const w = (s.match(/^[A-Za-z]+/)?.[0] || '').toLowerCase();
  return /[^e]ed$/.test(w) || PAST.has(w) ? `I ${s[0].toLowerCase()}${s.slice(1)}` : s;
}
export const tidy = (en) => { const s = (en || '').replace(/\s+/g, ' ').trim(); return s && !/[.!?:]$/.test(s) ? `${s}.` : s; };
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export const usableItems = (d) => (d?.items || []).filter((i) => (i.en || '').trim());
export const needsEnglish = (d) => hasContent(d) && (d.kind || 'work') === 'work' && usableItems(d).length === 0;

// ── 月报内容 ──────────────────────────────────────────
// style: 'day' 每天写（样本 1） / 'week' 每周列点（样本 2）
export function buildReport({ period, weeks, days, photos, style = 'day', now = today() }) {
  const issues = [];
  const rows = weeks.map((w) => {
    const list = eachDay(w.from, w.to);
    const out = { ...w, days: [], points: [], photos: [] };
    const seen = new Set();
    for (const iso of list) {
      const d = days.get(iso);
      const st = dayStatus(iso, d, now);
      if (st === 'miss' || st === 'ask' || (st === 'today')) issues.push({ type: st === 'ask' ? 'ask' : 'miss', date: iso });
      if (st === 'rest') {
        const k = KIND[d.kind];
        if (!k.en) continue;
        const remark = (d.remark || '').trim();
        const text = remark && !CJK.test(remark) ? `${k.en} (${remark})` : k.en;
        if (remark && CJK.test(remark)) issues.push({ type: 'cjk', date: iso });
        out.days.push({ date: iso, rest: true, title: text, intro: '', items: [] });
        continue;
      }
      if (st !== 'done') continue;
      const items = usableItems(d).map((i) => tidy(i.en));
      const title = (d.title || '').trim() || autoTitle(d);
      const intro = items.length ? tidy(d.intro) || autoIntro(d) : '';
      if (!items.length) issues.push({ type: 'noen', date: iso });
      if ([title, intro, ...items].some((x) => CJK.test(x))) issues.push({ type: 'cjk', date: iso });
      if ([title, intro, ...items].some((x) => BLANK.test(x))) issues.push({ type: 'blank', date: iso });
      if (items.length) out.days.push({ date: iso, title, intro, items });
      for (const t of items) { const key = norm(t); if (!seen.has(key)) { seen.add(key); out.points.push(firstPerson(t)); } }
      for (const p of photos.filter((x) => x.date === iso && !x.deleted && x.inReport !== false)) {
        out.photos.push(p);
        if (!(p.caption || '').trim()) issues.push({ type: 'caption', date: iso });
        else if (CJK.test(p.caption)) issues.push({ type: 'cjk', date: iso });
      }
    }
    if (!out.photos.length && out.days.some((x) => !x.rest)) issues.push({ type: 'nophoto', week: w.no, date: w.from });
    return out;
  });
  const once = new Set();
  return { period, style, weeks: rows, issues: issues.filter((i) => { const k = `${i.type}${i.date}`; return !once.has(k) && once.add(k); }) };
}

// ── 技能统计 ──────────────────────────────────────────
export function skillStats(days) {
  const map = new Map();
  for (const d of [...days.values()].filter(hasContent).sort((a, b) => (a.date < b.date ? -1 : 1))) {
    if ((d.kind || 'work') !== 'work') continue;
    for (const it of usableItems(d)) {
      for (const raw of new Set(it.skills || [])) {
        const known = SKILL[raw.toLowerCase()];
        const name = known?.en || raw;
        if (!map.has(name)) map.set(name, { name, zh: known?.zh || raw, cat: known?.cat || null, see: 0, help: 0, do: 0, days: new Set(), firstDo: null, log: [] });
        const s = map.get(name);
        const lv = ['see', 'help', 'do'].includes(it.lv) ? it.lv : 'help';
        s[lv] += 1;
        s.days.add(d.date);
        if (lv === 'do' && !s.firstDo) s.firstDo = d.date;
        s.log.push({ date: d.date, lv, en: it.en, zh: it.zh });
      }
    }
  }
  return [...map.values()].map((s) => ({ ...s, total: s.see + s.help + s.do, days: s.days.size })).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
}
export function resumeText(stats) {
  const n = (x, w) => `${x} ${w}${x > 1 ? 's' : ''}`;
  const by = CATS.map((c) => ({ c, list: stats.filter((s) => s.cat === c.id && s.do + s.help > 0) })).filter((x) => x.list.length);
  return by.map(({ c, list }) => {
    const levels = !['learn', 'admin'].includes(c.id); // 上课、文书不分"看、帮忙、自己做"
    return `${c.en}: ${list.map((s) => `${s.name} (${n(s.days, 'day')}${levels ? (s.do ? `, ${n(s.do, 'time')} independently` : ', assisted') : ''})`).join('; ')}`;
  }).join('\n');
}

// ── 笔记搜索：空格分开的每个词都要出现 ─────────────────
export function matches(query, ...fields) {
  const text = fields.filter(Boolean).join(' ').toLowerCase();
  return query.toLowerCase().split(/\s+/).filter(Boolean).every((w) => text.includes(w));
}

// ── 合并：同一笔资料，谁比较新就用谁 ───────────────────
export function newer(mine, theirs) {
  if (!mine) return true;
  return (theirs.updatedAt || 0) > (mine.updatedAt || 0);
}
export const nextDays = (iso, n) => eachDay(iso, addDays(iso, n));
