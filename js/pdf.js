// 把照片合成一份 PDF（第一个月要交的 Working Environment）。
// 只用到 PDF 最基本的部分：文字用内建的 Helvetica，照片直接放 JPEG。
const A4 = { w: 595.28, h: 841.89 };
const M = 56; // 页边
const enc = new TextEncoder();
const latin = (s) => String(s || '').normalize('NFKD').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/[^\x20-\x7e]/g, '');
const pdfText = (s) => `(${latin(s).replace(/[\\()]/g, '\\$&')})`;

export function photoPdf({ title, lines, photos }) {
  const pages = [];
  let page = null; let y = 0;
  const newPage = () => { page = { ops: [], images: [] }; pages.push(page); y = A4.h - M; };
  const text = (s, size, bold, color = '0.09 0.13 0.17') => {
    y -= size;
    page.ops.push(`BT ${color} rg /${bold ? 'F2' : 'F1'} ${size} Tf ${M} ${y.toFixed(2)} Td ${pdfText(s)} Tj ET`);
    y -= size * 0.55;
  };
  newPage();
  text(title, 20, true);
  y -= 4;
  for (const [k, v] of lines) if (v) text(`${k}: ${v}`, 11, false);
  y -= 14;
  photos.forEach((p, i) => {
    const maxW = A4.w - M * 2; const maxH = 268; // 一页放得下两张
    const k = Math.min(maxW / p.w, maxH / p.h);
    const w = p.w * k; const h = p.h * k;
    if (y - h - 30 < M) newPage();
    y -= h;
    page.images.push(i);
    page.ops.push(`q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${M} ${y.toFixed(2)} cm /P${i} Do Q`);
    y -= 6;
    if (p.caption) text(p.caption, 11, false);
    y -= 18;
  });

  const parts = []; const offsets = []; let size = 0;
  const push = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); size += b.length; };
  const obj = (n, head, stream) => { offsets[n] = size; push(`${n} 0 obj\n${head}\n`); if (stream) { push('stream\n'); push(stream); push('\nendstream\n'); } push('endobj\n'); };
  push('%PDF-1.4\n'); push(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
  const nImg = photos.length; const imgObj = (i) => 5 + i; const pageObj = (i) => 5 + nImg + i * 2;
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${pageObj(i)} 0 R`).join(' ')}] >>`);
  obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  obj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  photos.forEach((p, i) => obj(imgObj(i), `<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.bytes.length} >>`, p.bytes));
  pages.forEach((pg, i) => {
    const ops = enc.encode(pg.ops.join('\n'));
    obj(pageObj(i), `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4.w} ${A4.h}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> /XObject << ${pg.images.map((n) => `/P${n} ${imgObj(n)} 0 R`).join(' ')} >> >> /Contents ${pageObj(i) + 1} 0 R >>`);
    obj(pageObj(i) + 1, `<< /Length ${ops.length} >>`, ops);
  });
  const total = 5 + nImg + pages.length * 2; const infoObj = total;
  obj(infoObj, `<< /Title ${pdfText(title)} >>`);
  const xref = size;
  push(`xref\n0 ${total + 1}\n0000000000 65535 f \n`);
  for (let n = 1; n <= total; n++) push(`${String(offsets[n]).padStart(10, '0')} 00000 n \n`);
  push(`trailer\n<< /Size ${total + 1} /Root 1 0 R /Info ${infoObj} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const out = new Uint8Array(size); let at = 0;
  for (const b of parts) { out.set(b, at); at += b.length; }
  return out;
}
