// 用任何一个 AI 帮忙把中文描述整理成英文。
// 这里不连接任何服务：只负责产生一段提示词，再读懂 AI 回答的内容。
import { CAT, SKILLS } from './config.js';
import { dowEn, isDate } from './dates.js';
import { CJK, tidy } from './logic.js';

export function buildPrompt(days) {
  const notes = days.map((d) => {
    const cats = (d.cats || []).map((c) => CAT[c].en).join(', ');
    const where = d.place === 'onsite' ? `on-site${Number(d.visits) ? `, ${d.visits} client site(s)` : ''}` : 'office';
    return [`[${d.date} ${dowEn(d.date)} | ${where}${cats ? ` | ${cats}` : ''}]`, d.brief && `Summary: ${d.brief.trim()}`, d.story && `Story: ${d.story.trim()}`].filter(Boolean).join('\n');
  }).join('\n\n');
  return `You are helping an IT intern turn his rough Chinese notes into English for a monthly internship report. The technician is the senior staff he follows.

Rules
1. Use only facts in the notes. Never add devices, brands, numbers, results or places that are not written there. If something is unclear, leave it out.
2. Leave out client names, people's names, passwords, IP addresses and phone numbers.
3. Write simple, formal British English in the past tense.
4. "title": 3 to 7 words naming the day's main work, such as "On-site Printer Installation". No weekday and no date.
5. "intro": one sentence that says what the day was mainly about, ending with a full stop.
6. "items": 2 to 6 activities per day. Each "en" is one sentence of 8 to 25 words that starts with a past-tense verb and has no subject (write "Replaced the toner cartridge", not "I replaced the toner cartridge"). "zh" is the same thing in a few Chinese words.
7. "lv": "see" if he only watched, "help" if he assisted, "do" if he did it himself. When the notes do not say, use "help". For "see" start with "Observed the technician", for "help" start with "Assisted the technician in".
8. "skills": 1 to 3 per item, copied exactly from this list: ${SKILLS.map((s) => s.en).join('; ')}.
9. "fixes": only when the notes describe a problem and how it was handled. Write these fields in Simplified Chinese: "title", "symptom", "cause", "fix". Use "" for anything the notes do not say. Otherwise use [].

Answer with one JSON code block and nothing else, in this shape:
\`\`\`json
{"days":[{"date":"2027-01-18","title":"","intro":"","items":[{"en":"","zh":"","lv":"help","skills":[""]}],"fixes":[{"title":"","symptom":"","cause":"","fix":""}]}]}
\`\`\`

Notes
${notes}
`;
}

// 从一个大括号找到跟它配对的那个
function balanced(s, from) {
  let depth = 0; let inStr = false;
  for (let i = from; i < s.length; i++) {
    const c = s[i];
    if (inStr) { if (c === '\\') i++; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return s.slice(from, i + 1);
  }
  return '';
}
// 多了逗号、引号被换成中文引号，都试着救回来
function loose(body) {
  const noComma = (t) => t.replace(/,\s*([}\]])/g, '$1');
  for (const t of [body, noComma(body), noComma(body.replace(/[“”]/g, '"'))]) { try { return JSON.parse(t); } catch { /* 试下一种 */ } }
  return null;
}

// AI 有时会在前后多说几句，只取我们要的那一段
export function parseReply(text, allowed) {
  const src = String(text || '').trim();
  if (!src) throw new Error('还没有贴上 AI 的回答');
  if (!src.includes('{')) throw new Error('里面找不到整理好的资料。请把 AI 的整段回答复制过来，要包含大括号 { } 那一段');
  let data = null;
  for (let at = src.indexOf('{'); at >= 0 && !data; at = src.indexOf('{', at + 1)) {
    const body = balanced(src, at);
    if (!body) break; // 大括号没有关上：回答被切断了
    data = loose(body);
    if (data && !data.days && !data.date) data = null; // 只是句子里的一对大括号，继续找
    else if (data) break;
    at += body.length - 1;
  }
  if (!data) throw new Error('AI 的回答好像被切断了，或格式坏了。请让它“重新输出完整的 JSON”，再复制一次');
  const list = Array.isArray(data) ? data : data.days || (data.date ? [data] : []);
  const str = (v) => (typeof v === 'string' ? v.trim() : '');
  const days = []; const skipped = [];
  for (const d of list) {
    if (!isDate(d?.date) || !allowed.includes(d.date)) { skipped.push(str(d?.date) || '没有日期'); continue; }
    const items = (Array.isArray(d.items) ? d.items : []).map((i) => ({
      en: tidy(str(i?.en)), zh: str(i?.zh), lv: ['see', 'help', 'do'].includes(i?.lv) ? i.lv : 'help',
      skills: (Array.isArray(i?.skills) ? i.skills : []).map(str).filter(Boolean).slice(0, 3),
    })).filter((i) => i.en && !CJK.test(i.en));
    const fixes = (Array.isArray(d.fixes) ? d.fixes : []).map((f) => ({ title: str(f?.title), symptom: str(f?.symptom), cause: str(f?.cause), fix: str(f?.fix) })).filter((f) => f.title && (f.fix || f.cause || f.symptom));
    if (!items.length) { skipped.push(d.date); continue; }
    days.push({ date: d.date, title: str(d.title).replace(/[.:]$/, ''), intro: tidy(str(d.intro)), items, fixes });
  }
  if (!days.length) throw new Error('读到了资料，但日期对不上这几天的记录。请确认贴的是同一份提示词的回答');
  return { days, skipped };
}
