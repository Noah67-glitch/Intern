// 产生 Word 文件（.docx）。docx 其实是一个 zip，里面是 XML。
//   reportDocx()   用自己的版面做一份月报
//   fillTemplate() 打开学校的模板，把每周内容填进 "Week / Projects / Activities" 那张表
import { strFromU8, strToU8, unzipSync, zipSync } from '../vendor/fflate.js';
import { dateEn, dateEnLong, dowEn, rangeEn } from './dates.js';

const NS = {
  w: 'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
  r: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
  wp: 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing',
  a: 'http://schemas.openxmlformats.org/drawingml/2006/main',
  pic: 'http://schemas.openxmlformats.org/drawingml/2006/picture',
};
const XMLNS = Object.entries(NS).map(([k, v]) => `xmlns:${k}="${v}"`).join(' ');
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const EMU_CM = 360000;

const esc = (s) => String(s ?? '')
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ── 段落和文字 ────────────────────────────────────────
// base 是从学校模板抄来的字体设定，自己的版面就留空，用文件预设的 Times New Roman 12
function run(text, { b, i, u, sz, color } = {}, base = '') {
  const own = `${b ? '<w:b/><w:bCs/>' : ''}${i ? '<w:i/><w:iCs/>' : ''}${color ? `<w:color w:val="${color}"/>` : ''}${sz ? `<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/>` : ''}${u ? '<w:u w:val="single"/>' : ''}`;
  const props = mergeProps(base, own);
  return `<w:r>${props ? `<w:rPr>${props}</w:rPr>` : ''}<w:t xml:space="preserve">${esc(text)}</w:t></w:r>`;
}
// Word 规定字体属性要照顺序排，这里把模板的字体、字号跟自己的粗体、底线合在一起
const ORDER = ['rStyle', 'rFonts', 'b', 'bCs', 'i', 'iCs', 'color', 'sz', 'szCs', 'u', 'lang'];
function mergeProps(base, own) {
  const got = {};
  for (const src of [base, own]) for (const m of src.matchAll(/<w:(\w+)\b[^>]*\/>/g)) if (ORDER.includes(m[1])) got[m[1]] = m[0];
  return ORDER.map((k) => got[k] || '').join('');
}
function para(runs, { jc, before = 0, after = 0, num, keepNext, ind } = {}) {
  return `<w:p><w:pPr>${keepNext ? '<w:keepNext/>' : ''}${num ? `<w:numPr><w:ilvl w:val="0"/><w:numId w:val="${num}"/></w:numPr>` : ''}<w:spacing w:before="${before}" w:after="${after}" w:line="240" w:lineRule="auto"/>${ind ? `<w:ind w:left="${ind}"/>` : ''}${jc ? `<w:jc w:val="${jc}"/>` : ''}</w:pPr>${runs}</w:p>`;
}

function picture(n, rel, { w, h, caption }, box) {
  const k = Math.min(box / w, box / h);
  const cx = Math.round(w * k); const cy = Math.round(h * k);
  const alt = esc(caption || `Photo ${n}`);
  return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${n}" name="Photo ${n}" descr="${alt}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="${NS.pic}"><pic:pic><pic:nvPicPr><pic:cNvPr id="${n}" name="Photo ${n}" descr="${alt}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rel}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
}

const LINE = (sz = 4) => ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map((s) => `<w:${s} w:val="single" w:sz="${sz}" w:space="0" w:color="000000"/>`).join('');
const NOLINE = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map((s) => `<w:${s} w:val="nil"/>`).join('');
const cell = (width, inner, { fill, v } = {}) => `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/>${fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${fill}"/>` : ''}${v ? `<w:vAlign w:val="${v}"/>` : ''}</w:tcPr>${inner}</w:tc>`;
const row = (cells, head, whole) => `<w:tr>${head || whole ? `<w:trPr>${whole ? '<w:cantSplit/>' : ''}${head ? '<w:tblHeader/>' : ''}</w:trPr>` : ''}${cells}</w:tr>`;
function table(cols, rows, borders = LINE(), margin = 100, pad = 0) {
  return `<w:tbl><w:tblPr><w:tblW w:w="${cols.reduce((a, b) => a + b, 0)}" w:type="dxa"/><w:tblBorders>${borders}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar>${pad ? `<w:top w:w="${pad}" w:type="dxa"/>` : ''}<w:left w:w="${margin}" w:type="dxa"/>${pad ? `<w:bottom w:w="${pad}" w:type="dxa"/>` : ''}<w:right w:w="${margin}" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${cols.map((c) => `<w:gridCol w:w="${c}"/>`).join('')}</w:tblGrid>${rows}</w:tbl>`;
}

// ── 每周那一格的内容（两种版面共用） ───────────────────
// ctx.list('bullet' | 'number') 拿编号，ctx.photo(p) 登记图片
function weekContent(week, style, ctx, width, base = '') {
  const out = [];
  if (style === 'week') {
    const num = week.points.length ? ctx.list('number') : 0;
    for (const t of week.points) out.push(para(run(t, {}, base), { num, jc: 'both', after: 40 }));
    for (const d of week.days.filter((x) => x.rest)) out.push(para(run(`${dowEn(d.date)}, ${dateEn(d.date)}: ${d.title}`, {}, base), { before: 80 }));
  } else {
    week.days.forEach((d, i) => {
      out.push(para(run(`${dowEn(d.date)}: ${d.title}`, { b: 1, u: 1 }, base), { before: i ? 220 : 0, keepNext: !d.rest }));
      if (d.intro) out.push(para(run(d.intro, {}, base), { jc: 'both', keepNext: true }));
      const num = d.items.length ? ctx.list('bullet') : 0;
      for (const t of d.items) out.push(para(run(t, {}, base), { num, jc: 'both' }));
    });
  }
  if (!out.length) out.push(para(''));
  if (week.photos.length) {
    const col = Math.floor(width / 2);
    const box = Math.min(6.2 * EMU_CM, (col - 160) * 635); // 1 DXA = 635 EMU
    const rows = [];
    for (let i = 0; i < week.photos.length; i += 2) {
      // 标题放在第一排照片的格子里，整排不拆开，换页时才不会只剩标题
      const top = (k) => (i ? '' : para(k ? '' : run('Pictures and Proof of Working:', {}, base), { before: 200, after: 40, ind: k ? 0 : -60 }));
      rows.push(row([week.photos[i], week.photos[i + 1]].map((p, k) => cell(col, top(k) + (p
        ? para(ctx.photo(p, box), { jc: 'center', before: 40, after: p.caption ? 0 : 120 }) + (p.caption ? para(run(p.caption, { sz: 20 }, base), { jc: 'center', before: 40, after: 120 }) : '')
        : para('')))).join(''), false, true));
    }
    out.push(table([col, col], rows.join(''), NOLINE, 60));
    out.push(para('')); // 表格后面一定要有一个段落，Word 才打得开
  }
  return out.join('');
}

// ── 编号定义 ──────────────────────────────────────────
const abstractNum = (id, kind) => `<w:abstractNum w:abstractNumId="${id}"><w:multiLevelType w:val="singleLevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="${kind === 'bullet' ? 'bullet' : 'decimal'}"/><w:lvlText w:val="${kind === 'bullet' ? '•' : '%1.'}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${kind === 'bullet' ? 284 : 426}" w:hanging="${kind === 'bullet' ? 284 : 426}"/></w:pPr>${kind === 'bullet' ? '<w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" w:hint="default"/></w:rPr>' : ''}</w:lvl></w:abstractNum>`;
const numDef = (id, abs, restart) => `<w:num w:numId="${id}"><w:abstractNumId w:val="${abs}"/>${restart ? '<w:lvlOverride w:ilvl="0"><w:startOverride w:val="1"/></w:lvlOverride>' : ''}</w:num>`;

function makeContext({ firstNum = 1, firstPic = 1, relPrefix = 'rIdPhoto' } = {}) {
  let bullet = 0; let next = firstNum; const numbers = []; const media = [];
  return {
    list(kind) {
      if (kind === 'bullet') { if (!bullet) bullet = next++; return bullet; }
      numbers.push(next); return next++; // 每周的 1. 2. 3. 都从头开始
    },
    photo(p, box) {
      const n = firstPic + media.length; const id = `${relPrefix}${media.length + 1}`;
      media.push({ id, file: `media/log_photo_${media.length + 1}.jpg`, bytes: p.bytes });
      return picture(n, id, p, box);
    },
    get bullet() { return bullet; }, numbers, media,
  };
}
const photoRels = (media) => media.map((m) => `<Relationship Id="${m.id}" Type="${REL}/image" Target="${m.file}"/>`).join('');

const weekLabel = (w, dates) => [String(w.no), ...(dates ? [`(${rangeEn(w.from, w.to)})`] : [])];

// ── 自己的版面 ────────────────────────────────────────
export function reportDocx(report, profile, { dates = true, extras = null } = {}) {
  const ctx = makeContext();
  const cols = [1250, 7776]; const inner = cols[1] - 200;
  const { period } = report;
  const info = [['Name', profile.name], ['Student ID', profile.studentId], ['Programme', profile.programme], ['Company', profile.company], ['Reporting period', `${dateEnLong(period.from)} to ${dateEnLong(period.to)}`]].filter(([, v]) => v);
  const body = [
    para(run(period.id === 'all' ? 'FINAL REPORT MATERIAL' : 'MONTHLY PROGRESS REPORT', { b: 1, sz: 28 }), { jc: 'center', after: 60 }),
    para(run(period.en, { b: 1 }), { jc: 'center', after: 240 }),
    table([2200, 6826], info.map(([k, v]) => row(cell(2200, para(run(k, { b: 1 }), { before: 30, after: 30 })) + cell(6826, para(run(v), { before: 30, after: 30 })))).join(''), NOLINE),
    para('', { after: 120 }),
    table(cols, row(cell(cols[0], para(run('Week', { b: 1 }), { jc: 'center', before: 30, after: 30 })) + cell(cols[1], para(run('Projects / Activities', { b: 1 }), { jc: 'center', before: 30, after: 30 })), true)
      + report.weeks.filter((w) => period.id !== 'all' || w.days.length || w.photos.length).map((w) => row(
        cell(cols[0], weekLabel(w, dates).map((t, i) => para(run(t, i ? { sz: 18 } : { b: 1 }), { jc: 'center' })).join(''))
        + cell(cols[1], weekContent(w, report.style, ctx, inner)))).join(''), LINE(), 100, 60),
  ];
  if (extras) body.push(...extraSections(extras));
  body.push('<w:sectPr><w:footerReference w:type="default" r:id="rIdFooter"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr>');

  const files = {
    '[Content_Types].xml': `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`,
    '_rels/.rels': `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`,
    'docProps/core.xml': `${HEAD}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${esc(`Progress Report ${period.en}`)}</dc:title><dc:creator>${esc(profile.name)}</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().slice(0, 19)}Z</dcterms:created></cp:coreProperties>`,
    'word/document.xml': `${HEAD}<w:document ${XMLNS}><w:body>${body.join('')}</w:body></w:document>`,
    'word/styles.xml': `${HEAD}<w:styles xmlns:w="${NS.w}"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="SimSun" w:cs="Times New Roman"/><w:sz w:val="24"/><w:szCs w:val="24"/><w:lang w:val="en-GB" w:eastAsia="zh-CN" w:bidi="ar-SA"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style></w:styles>`,
    'word/settings.xml': `${HEAD}<w:settings xmlns:w="${NS.w}"><w:defaultTabStop w:val="720"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>`,
    'word/numbering.xml': `${HEAD}<w:numbering xmlns:w="${NS.w}">${abstractNum(0, 'bullet')}${abstractNum(1, 'number')}${ctx.bullet ? numDef(ctx.bullet, 0) : ''}${ctx.numbers.map((n) => numDef(n, 1, true)).join('')}</w:numbering>`,
    'word/footer1.xml': `${HEAD}<w:ftr xmlns:w="${NS.w}"><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:sz w:val="20"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:rPr><w:sz w:val="20"/></w:rPr><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:rPr><w:sz w:val="20"/></w:rPr><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:rPr><w:sz w:val="20"/></w:rPr><w:t>1</w:t></w:r><w:r><w:rPr><w:sz w:val="20"/></w:rPr><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`,
    'word/_rels/document.xml.rels': `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdStyles" Type="${REL}/styles" Target="styles.xml"/><Relationship Id="rIdNumbering" Type="${REL}/numbering" Target="numbering.xml"/><Relationship Id="rIdSettings" Type="${REL}/settings" Target="settings.xml"/><Relationship Id="rIdFooter" Type="${REL}/footer" Target="footer1.xml"/>${photoRels(ctx.media)}</Relationships>`,
  };
  const zip = Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)]));
  for (const m of ctx.media) zip[`word/${m.file}`] = [m.bytes, { level: 0 }]; // 照片已经压缩过，不用再压
  return zipSync(zip);
}

// 期末素材多附三段：解决过的问题、技能、工时
function extraSections({ fixes = [], skills = [], hours = [] }) {
  const title = (t) => para(run(t, { b: 1, sz: 26 }), { before: 480, after: 160, keepNext: true });
  const grid = (cols, head, rows) => table(cols, row(head.map((t, i) => cell(cols[i], para(run(t, { b: 1, sz: 21 }), { before: 50, after: 50 }), { fill: 'E7ECEE' })).join(''), true)
    + rows.map((r) => row(r.map((t, i) => { const lines = String(t).split('\n').filter(Boolean); return cell(cols[i], (lines.length ? lines : ['']).map((x) => para(run(x, { sz: 21 }), { before: 30, after: 30 })).join('')); }).join(''))).join(''), LINE(), 100, 20);
  const out = [];
  if (fixes.length) out.push(title('Problems solved'), grid([1150, 2700, 2300, 2876], ['Date', 'Problem', 'Cause', 'Solution'], fixes.map((f) => [f.date ? dateEn(f.date) : '', [f.title, f.symptom].filter(Boolean).join('\n'), f.cause || '', f.fix || ''])));
  if (skills.length) out.push(title('Skills practised'), grid([3476, 1150, 1350, 1350, 1700], ['Skill', 'Days', 'Observed', 'Assisted', 'Independent'], skills.map((s) => [s.name, `${s.days}`, `${s.see}`, `${s.help}`, `${s.do}`])));
  if (hours.length) out.push(title('Working hours'), grid([4026, 2500, 2500], ['Month', 'Days worked', 'Hours'], hours));
  out.push(para(''));
  return out;
}

// ── 填学校的模板 ──────────────────────────────────────
const kids = (el, name) => [...el.childNodes].filter((n) => n.nodeType === 1 && n.localName === name && n.namespaceURI === NS.w);
// 表格的行和格子有时会包在“内容控件”里，要拆开来看
function through(el, name) {
  const out = [];
  for (const n of el.childNodes) {
    if (n.nodeType !== 1 || n.namespaceURI !== NS.w) continue;
    if (n.localName === name) out.push(n);
    else if (n.localName === 'sdt') for (const c of kids(n, 'sdtContent')) out.push(...through(c, name));
  }
  return out;
}
const textOf = (el) => [...el.getElementsByTagNameNS(NS.w, 't')].map((t) => t.textContent).join('').replace(/\s+/g, ' ').trim();
const parseXml = (bytes, what) => {
  const doc = new DOMParser().parseFromString(strFromU8(bytes), 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error(`模板里的 ${what} 读不懂，请用 Word 打开它，另存一份新的 .docx 再试`);
  return doc;
};
const serialize = (doc) => strToU8(HEAD + new XMLSerializer().serializeToString(doc).replace(/^<\?xml[^>]*\?>\s*/, ''));

function openTemplate(bytes) {
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf) throw new Error('这是旧格式的 .doc，请用 Word 打开，另存为 .docx 再放进来');
  let files;
  try { files = unzipSync(bytes); } catch { throw new Error('这个文件打不开，请确认它是 Word 的 .docx 文件'); }
  if (!files['word/document.xml']) throw new Error('这不是 Word 文件，请选 .docx');
  return files;
}
function findTables(doc) {
  const found = [];
  for (const tbl of doc.getElementsByTagNameNS(NS.w, 'tbl')) {
    const rows = through(tbl, 'tr');
    for (let r = 0; r < Math.min(rows.length, 6); r++) {
      const cells = through(rows[r], 'tc').map(textOf);
      const week = cells.findIndex((t) => /\bweek/i.test(t) && t.length < 40);
      const act = cells.findIndex((t, i) => i !== week && /activit|project|task|work\s*done/i.test(t) && t.length < 80);
      if (week >= 0 && act >= 0) { found.push({ tbl, rows, head: r, week, act, headers: cells }); break; }
    }
  }
  return found;
}
// 先看看模板合不合用，给画面显示结果
export function inspectTemplate(bytes) {
  const files = openTemplate(bytes);
  const tables = findTables(parseXml(files['word/document.xml'], '内容'));
  const text = strFromU8(files['word/document.xml']).replace(/<[^>]+>/g, '');
  return { tables: tables.length, headers: tables[0]?.headers || [], tags: [...new Set(text.match(/\{\{\w+\}\}/g) || [])] };
}

const isBlankRow = (tr, act) => { const c = through(tr, 'tc'); return c.length > act && c.every((x, i) => { const t = textOf(x); return !t || (i !== act && /^(week\s*)?\d{0,2}\.?$/i.test(t)); }); };

export function fillTemplate(bytes, report, profile, { dates = true } = {}) {
  const files = openTemplate(bytes);
  const doc = parseXml(files['word/document.xml'], '内容');
  const target = findTables(doc)[0];
  if (!target) throw new Error('模板里找不到写着 Week 和 Projects / Activities 的表格');
  const { tbl, rows, head, week, act } = target;

  // 1. 找一行空白的当样板，照它的框线、宽度、字体来做每一周
  const blanks = [];
  for (const tr of rows.slice(head + 1)) { if (isBlankRow(tr, act)) blanks.push(tr); else break; }
  const model = (blanks[0] || rows[head]).cloneNode(true);
  const anchor = blanks.length ? blanks[blanks.length - 1].nextSibling : rows[head].nextSibling;
  const parent = rows[head].parentNode;
  for (const el of [model, ...model.getElementsByTagName('*')]) for (const a of ['w14:paraId', 'w14:textId']) el.removeAttribute(a);
  for (const pr of kids(model, 'trPr')) {
    for (const n of [...pr.childNodes]) if (['tblHeader', 'cantSplit'].includes(n.localName)) n.remove();
    for (const hgt of kids(pr, 'trHeight')) if (hgt.getAttributeNS(NS.w, 'hRule') === 'exact') hgt.setAttributeNS(NS.w, 'w:hRule', 'atLeast'); // 固定行高会把内容切掉
  }
  const width = cellWidth(tbl, model, act);

  // 2. 编号和图片要登记在模板的其他文件里
  const maxId = (xml, re) => Math.max(0, ...[...xml.matchAll(re)].map((m) => +m[1]));
  const rels = parseXml(files['word/_rels/document.xml.rels'] || strToU8('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>'), '关联');
  const relOf = (type) => [...rels.documentElement.children].find((r) => r.getAttribute('Type')?.endsWith(`/${type}`));
  const numRel = relOf('numbering');
  const numPath = numRel ? new URL(numRel.getAttribute('Target'), 'x:/word/').pathname.replace(/^\/+/, '') : 'word/numbering.xml';
  const oldNum = files[numPath] ? strFromU8(files[numPath]) : '';
  const nextAbs = oldNum ? maxId(oldNum, /w:abstractNumId="(\d+)"/g) + 1 : 0;
  const ctx = makeContext({
    firstNum: maxId(oldNum, /w:numId="(\d+)"/g) + 1,
    firstPic: maxId(strFromU8(files['word/document.xml']), /<wp:docPr[^>]*\bid="(\d+)"/g) + 1,
    relPrefix: 'rIdLogPhoto',
  });

  // 3. 做出每一周的行
  const made = report.weeks.map((w) => {
    const tr = model.cloneNode(true);
    const cells = through(tr, 'tc');
    cells.forEach((tc, i) => {
      const font = fontOf(tc);
      const align = tc.getElementsByTagNameNS(NS.w, 'jc')[0]?.getAttributeNS(NS.w, 'val');
      for (const pr of kids(tc, 'tcPr')) for (const m of kids(pr, 'vMerge')) m.remove();
      for (const n of [...tc.childNodes]) if (!(n.localName === 'tcPr')) n.remove();
      let xml;
      if (i === week) xml = weekLabel(w, dates).map((t, k) => para(run(t, k ? { sz: 18 } : { b: 1 }, font), { jc: align || 'center' })).join('');
      else if (i === act) xml = weekContent(w, report.style, ctx, width, font);
      else xml = para('');
      for (const n of fragment(doc, xml)) tc.appendChild(n);
    });
    return tr;
  });
  for (const b of blanks) b.remove();
  for (const tr of made) parent.insertBefore(tr, anchor && anchor.parentNode === parent ? anchor : null);

  // 4. {{NAME}} 这类记号换成真的资料
  const { period } = report;
  const tags = { NAME: profile.name, STUDENT_ID: profile.studentId, PROGRAMME: profile.programme, COMPANY: profile.company, MONTH: period.en, FROM: dateEnLong(period.from), TO: dateEnLong(period.to) };
  for (const p of doc.getElementsByTagNameNS(NS.w, 'p')) replaceTags(p, tags);
  files['word/document.xml'] = serialize(doc);
  for (const path of Object.keys(files)) {
    if (!/^word\/(header|footer)\d*\.xml$/.test(path) || !strFromU8(files[path]).includes('{{')) continue;
    const part = parseXml(files[path], '页首页尾');
    for (const p of part.getElementsByTagNameNS(NS.w, 'p')) replaceTags(p, tags);
    files[path] = serialize(part);
  }

  // 5. 写回编号、图片、文件类型
  const defs = { abs: [], num: [] };
  if (ctx.bullet) { defs.abs.push(abstractNum(nextAbs, 'bullet')); defs.num.push(numDef(ctx.bullet, nextAbs)); }
  if (ctx.numbers.length) { defs.abs.push(abstractNum(nextAbs + 1, 'number')); defs.num.push(...ctx.numbers.map((n) => numDef(n, nextAbs + 1, true))); }
  if (defs.num.length) {
    if (oldNum) {
      const nd = parseXml(files[numPath], '编号'); const root = nd.documentElement;
      const firstNum = kids(root, 'num')[0] || kids(root, 'numIdMacAtCleanup')[0] || null;
      for (const n of fragment(nd, defs.abs.join(''))) root.insertBefore(n, firstNum);
      const end = kids(root, 'numIdMacAtCleanup')[0] || null;
      for (const n of fragment(nd, defs.num.join(''))) root.insertBefore(n, end);
      files[numPath] = serialize(nd);
    } else files[numPath] = strToU8(`${HEAD}<w:numbering xmlns:w="${NS.w}">${defs.abs.join('')}${defs.num.join('')}</w:numbering>`);
  }
  const addRel = (id, type, tgt) => { const r = rels.createElementNS(rels.documentElement.namespaceURI, 'Relationship'); r.setAttribute('Id', id); r.setAttribute('Type', `${REL}/${type}`); r.setAttribute('Target', tgt); rels.documentElement.appendChild(r); };
  if (!numRel && defs.num.length) addRel('rIdLogNumbering', 'numbering', 'numbering.xml');
  for (const m of ctx.media) { addRel(m.id, 'image', m.file); files[`word/${m.file}`] = m.bytes; }
  files['word/_rels/document.xml.rels'] = serialize(rels);

  const types = parseXml(files['[Content_Types].xml'], '类型'); const troot = types.documentElement;
  const addType = (tag, attrs) => { const e = types.createElementNS(troot.namespaceURI, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); tag === 'Default' ? troot.insertBefore(e, troot.firstChild) : troot.appendChild(e); };
  const has = (attr, v) => [...troot.children].some((e) => e.getAttribute(attr)?.toLowerCase() === v.toLowerCase());
  if (ctx.media.length && !has('Extension', 'jpg')) addType('Default', { Extension: 'jpg', ContentType: 'image/jpeg' });
  if (defs.num.length && !has('PartName', `/${numPath}`)) addType('Override', { PartName: `/${numPath}`, ContentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml' });
  for (const e of troot.children) if (e.getAttribute('ContentType')?.includes('wordprocessingml.template.main')) e.setAttribute('ContentType', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml'); // .dotx 要改成一般文件
  files['[Content_Types].xml'] = serialize(types);

  const first = { '[Content_Types].xml': files['[Content_Types].xml'] };
  const rest = Object.fromEntries(Object.entries(files).filter(([k]) => k !== '[Content_Types].xml' && !k.endsWith('/')));
  return zipSync({ ...first, ...rest });
}

function fragment(doc, xml) {
  const tmp = new DOMParser().parseFromString(`<x ${XMLNS}>${xml}</x>`, 'application/xml');
  return [...tmp.documentElement.childNodes].map((n) => doc.importNode(n, true));
}
// 从样板格子抄字体和字号
function fontOf(tc) {
  const rpr = tc.getElementsByTagNameNS(NS.w, 'rPr')[0];
  if (!rpr) return '';
  return ['rFonts', 'color', 'sz', 'szCs'].map((n) => {
    const e = kids(rpr, n)[0];
    if (!e) return '';
    return `<w:${n} ${[...e.attributes].filter((a) => a.name.startsWith('w:')).map((a) => `${a.name}="${esc(a.value)}"`).join(' ')}/>`;
  }).join('');
}
// 那一格有多宽。格子自己写的宽度和表格栏宽有时对不上，取小的，照片才不会被切到
function cellWidth(tbl, tr, index) {
  const own = kids(through(tr, 'tc')[index], 'tcPr').flatMap((p) => kids(p, 'tcW'))[0];
  const tcw = own && own.getAttributeNS(NS.w, 'type') === 'dxa' ? +own.getAttributeNS(NS.w, 'w') : 0;
  const grid = kids(tbl, 'tblGrid').flatMap((g) => kids(g, 'gridCol')).map((g) => +g.getAttributeNS(NS.w, 'w') || 0)[index] || 0;
  const known = [tcw, grid].filter((x) => x > 1500);
  return (known.length ? Math.min(...known) : 7000) - 220;
}
// Word 常把一个词拆成好几段文字，所以先接起来找，再只改有碰到记号的那几段，其他格式不动
function replaceTags(p, tags) {
  const ts = [...p.getElementsByTagNameNS(NS.w, 't')];
  let from = 0;
  for (;;) {
    const full = ts.map((t) => t.textContent).join('');
    const re = /\{\{\s*(\w+)\s*\}\}/g; re.lastIndex = from;
    const m = re.exec(full);
    if (!m) return;
    const key = m[1].toUpperCase();
    if (!(key in tags)) { from = m.index + m[0].length; continue; }
    const value = tags[key] ?? ''; const end = m.index + m[0].length;
    let pos = 0; let placed = false;
    for (const t of ts) {
      const a = pos; const b = pos + t.textContent.length; const txt = t.textContent; pos = b;
      if (b <= m.index || a >= end) continue;
      t.textContent = txt.slice(0, Math.max(0, m.index - a)) + (placed ? '' : value) + txt.slice(Math.max(0, end - a));
      t.setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:space', 'preserve');
      placed = true;
    }
    from = m.index + value.length;
  }
}
