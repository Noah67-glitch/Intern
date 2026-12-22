// 照片：先缩小再存，省空间，也顺便去掉照片里的定位资料。
export async function shrink(file, max = 1280, quality = 0.82) {
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { throw new Error(`"${file.name || '这张照片'}" 打不开，请选 JPG 或 PNG`); }
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', quality));
  if (!blob) throw new Error('这张照片处理失败，请换一张试试');
  return { blob, w: c.width, h: c.height };
}

// 同一张照片只产生一次网址，换图时才重做
const urls = new Map();
export function photoUrl(p) {
  if (!p.blob) return '';
  const old = urls.get(p.id);
  if (old && old.blob === p.blob) return old.url;
  if (old) URL.revokeObjectURL(old.url);
  const url = URL.createObjectURL(p.blob);
  urls.set(p.id, { blob: p.blob, url });
  return url;
}
export const withBytes = (list) => Promise.all(list.filter((p) => p.blob).map(async (p) => ({ ...p, bytes: new Uint8Array(await p.blob.arrayBuffer()) })));
