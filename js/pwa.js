// 装到主屏幕、离线使用、版本更新。
import { toast } from './ui.js';
let promptEvent = null;
export const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const canInstall = () => Boolean(promptEvent);
export function setup(refresh, offline) {
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); promptEvent = e; refresh(); });
  addEventListener('appinstalled', () => { promptEvent = null; toast('装好了，可以从主屏幕打开'); refresh(); });
  if (!offline || !('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  navigator.serviceWorker.addEventListener('message', (e) => { if (e.data === 'updated') toast('有新版本', { action: { text: '更新', run: () => location.reload() }, ms: 20000 }); });
  navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready).then((r) => r.active?.postMessage('check')).catch(() => {});
}
export async function install() {
  if (!promptEvent) return toast(installed() ? '已经装好了' : '在浏览器右上角的菜单里选“添加到主屏幕”', { ms: 5000 });
  promptEvent.prompt();
  await promptEvent.userChoice; promptEvent = null;
}
// 请浏览器不要自动清掉资料
export async function keepData() {
  try { return (await navigator.storage?.persisted?.()) || (await navigator.storage?.persist?.()) || false; } catch { return false; }
}
