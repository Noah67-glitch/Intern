// 在这个文件夹打开终端，输入 node --test 就会跑。改了计算部分之后跑一次，确认没有弄坏。
import test from 'node:test';
import assert from 'node:assert/strict';
import { HOLIDAYS, PERIODS, SKILL, TASKS } from '../js/config.js';
import { rangeEn, today, TOTAL_WEEKS, weekOf, weeksIn } from '../js/dates.js';
import { autoTitle, buildReport, dayStatus, firstPerson, overtime, resumeText, skillStats, tidy, weekStatus, workedMinutes } from '../js/logic.js';
import { PHRASES, sentence } from '../js/data/phrases.js';
import { HANDBOOK } from '../js/data/handbook.js';
import { buildPrompt, parseReply } from '../js/ai.js';

const work = (date, o = {}) => ({ date, kind: 'work', place: 'onsite', cats: ['print'], items: [], start: '09:00', end: '18:00', brk: 60, ...o });
const map = (...list) => new Map(list.map((d) => [d.date, d]));
const profile = { week: { start: '09:00', end: '18:00', brk: 60 }, sat: { start: '09:00', end: '13:00', brk: 0 } };
const report = (days, o = {}) => buildReport({ period: PERIODS[0], weeks: weeksIn(PERIODS[0].from, PERIODS[0].to), days, photos: [], now: '2027-01-31', ...o });

test('实习刚好 20 周，跨月的周会切开', () => {
  assert.equal(TOTAL_WEEKS, 20);
  assert.equal(weekOf('2027-05-23'), 20);
  const all = PERIODS.flatMap((p) => weeksIn(p.from, p.to));
  assert.deepEqual([...new Set(all.map((w) => w.no))], Array.from({ length: 20 }, (_, i) => i + 1));
  assert.deepEqual(all.filter((w) => w.no === 13).map((w) => rangeEn(w.from, w.to)), ['29 – 31 Mar', '1 – 4 Apr']);
});
test('截止日照老师的公告，而且照日期排好', () => {
  assert.deepEqual(PERIODS.map((p) => p.due), ['2027-02-04', '2027-03-04', '2027-04-04', '2027-05-04', '2027-05-27']);
  assert.equal(TASKS.find((t) => t.id === 'final').due, '2027-05-10');
  assert.deepEqual(TASKS.map((t) => t.due), TASKS.map((t) => t.due).sort());
});
test('漏记、公假、休息日分得清楚', () => {
  const days = map(work('2027-01-04'));
  assert.equal(dayStatus('2027-01-04', days.get('2027-01-04'), '2027-01-06'), 'done');
  assert.equal(dayStatus('2027-01-05', null, '2027-01-06'), 'miss');
  assert.equal(dayStatus('2027-01-06', null, '2027-01-06'), 'today');
  assert.equal(dayStatus('2027-01-10', null, '2027-01-20'), 'sunday');
  assert.equal(dayStatus('2027-01-22', null, '2027-01-25'), 'ask');
  assert.equal(weekStatus(1, days, '2027-01-09').missing, 4);
  for (const d of Object.keys(HOLIDAYS)) assert.ok(d >= '2027-01-04' && d <= '2027-05-23');
});
test('星期一到六都有记录，这一周才算写完', () => {
  const six = ['04', '05', '06', '07', '08', '09'].map((d) => work(`2027-01-${d}`));
  assert.equal(weekStatus(1, map(...six), '2027-01-11').full, true);
  assert.equal(weekStatus(1, map(...six.slice(1)), '2027-01-11').full, false);
});
test('工时：扣休息、算加班、过午夜', () => {
  assert.equal(workedMinutes(work('2027-01-04')), 480);
  assert.equal(overtime(work('2027-01-04', { end: '20:00' }), profile), 120);
  assert.equal(workedMinutes(work('2027-01-04', { start: '22:00', end: '02:00', brk: 0 })), 240);
  assert.equal(overtime(work('2027-01-10', { end: '12:00', brk: 0 }), profile), 180, '星期日全部算加班');
  assert.equal(overtime(work('2027-01-09', { end: '13:00', brk: 0 }), profile), 0, '星期六半天');
});
test('月报：每天写一段', () => {
  const r = report(map(work('2027-01-04', { items: [{ en: 'Replaced the toner', lv: 'do', skills: ['Parts replacement'] }] }), { date: '2027-01-22', kind: 'ph', remark: 'Thaipusam' }, { date: '2027-01-05', kind: 'off' }));
  assert.equal(r.weeks[0].days[0].items[0], 'Replaced the toner.');
  assert.equal(r.weeks[2].days[0].title, 'Public Holiday (Thaipusam)');
  assert.equal(r.weeks[0].days.length, 1, '休息日不写进月报');
});
test('月报：每周列点，第一人称，重复的只写一次', () => {
  const it = { en: 'Assisted the technician in crimping cables.', lv: 'help', skills: [] };
  const r = report(map(work('2027-01-04', { items: [it] }), work('2027-01-05', { items: [it, { en: 'RAM was upgraded', lv: 'do', skills: [] }] })), { style: 'week' });
  assert.deepEqual(r.weeks[0].points, ['I assisted the technician in crimping cables.', 'RAM was upgraded.']);
  assert.equal(firstPerson('I checked it.'), 'I checked it.');
  for (const p of PHRASES) for (const lv of ['see', 'help', 'do']) assert.match(firstPerson(sentence(p, lv)), /^I [a-z]/, p.past);
});
test('月报：缺什么会列出来，中文不会混进去而不提醒', () => {
  const r = report(map(work('2027-01-04'), work('2027-01-05', { items: [{ en: '修打印机', lv: 'do', skills: [] }] }), work('2027-01-06', { items: [{ en: 'Completed an online lesson on [topic].', lv: 'do', skills: [] }] })));
  const has = (type, date) => r.issues.some((i) => i.type === type && i.date === date);
  assert.ok(has('noen', '2027-01-04') && has('cjk', '2027-01-05') && has('blank', '2027-01-06') && has('miss', '2027-01-07') && has('ask', '2027-01-22'));
});
test('技能统计：分看、帮忙、自己做', () => {
  const s = skillStats(map(work('2027-01-04', { items: [{ en: 'a', lv: 'see', skills: ['Network cabling'] }] }), work('2027-01-05', { items: [{ en: 'b', lv: 'do', skills: ['network cabling'] }] })));
  assert.equal(s.length, 1);
  assert.deepEqual([s[0].see, s[0].help, s[0].do, s[0].days, s[0].firstDo], [1, 0, 1, 2, '2027-01-05']);
  assert.equal(resumeText(s), 'Networking: Network cabling (2 days, 1 time independently)');
});
test('自动标题', () => {
  assert.equal(autoTitle(work('2027-01-04', { cats: ['print', 'net'] })), 'On-site Printer Servicing and Network Support');
  assert.equal(autoTitle(work('2027-01-04', { place: 'office', cats: ['learn', 'admin'] })), 'Office-based Training and Admin Tasks');
  assert.equal(tidy('  a  b '), 'a b.');
});
test('句库每一句都完整', () => {
  for (const p of PHRASES) {
    for (const lv of ['see', 'help', 'do']) assert.match(sentence(p, lv), /^[A-Z][^\u4e00-\u9fff]+\.$/, p.zh);
    for (const s of p.skills) assert.ok(SKILL[s.toLowerCase()], `${p.zh}: ${s}`);
  }
  assert.equal(new Set(HANDBOOK.map((c) => c.id)).size, HANDBOOK.length);
});
test('AI 的回答：前后有废话、多了逗号、被切断', () => {
  const good = '{"days":[{"date":"2027-01-18","title":"T","intro":"x","items":[{"en":"Checked the cable","lv":"do","skills":[]}],"fixes":[]}]}';
  for (const t of [good, `好的 {笑}\n\`\`\`json\n${good}\n\`\`\`\n加油 {ok}`, good.replace(']}]}', ']},]}')]) assert.equal(parseReply(t, ['2027-01-18']).days[0].items[0].en, 'Checked the cable.');
  assert.throws(() => parseReply(good.slice(0, 80), ['2027-01-18']), /切断/);
  assert.throws(() => parseReply(good, ['2027-01-19']), /日期对不上/);
  assert.throws(() => parseReply('', []), /还没有贴上/);
  assert.ok(buildPrompt([work('2027-01-18', { story: '拉网线' })]).includes('拉网线'));
});
test('凌晨 4 点前还算前一天', () => {
  const real = Date.now;
  try {
    Date.now = () => new Date(2027, 0, 29, 3, 30).getTime(); assert.equal(today(), '2027-01-28');
    Date.now = () => new Date(2027, 0, 29, 4, 1).getTime(); assert.equal(today(), '2027-01-29');
  } finally { Date.now = real; }
});
