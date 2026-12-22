// 设置页里的「自动同步」。
import * as store from '../store.js';
import { config, connect, disconnect, onStatus, status, sync } from '../sync.js';
import { confirmBox, field, h, swap, toast } from '../ui.js';

const NEW_REPO = 'https://github.com/new?name=internlog-data&visibility=private&description=Internship+log+data';
const NEW_TOKEN = 'https://github.com/settings/personal-access-tokens/new?name=internlog&description=Sync+my+internship+log&expires_in=180&contents=write';

export function syncSection() {
  const box = h('section', { class: 'part', id: 'sync' });
  if (store.S.demo) return null;
  const line = h('p', { role: 'status' });
  const show = () => {
    const s = status(); const at = store.get('_synced')?.at;
    line.className = s.bad ? 'warnbox' : '';
    line.textContent = s.busy ? '同步中…' : s.bad ? s.text : at ? `上次同步：${new Date(at).toLocaleString('zh-CN', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}` : '';
  };
  const off = onStatus(() => (box.isConnected ? show() : off()));
  function draw() {
    const c = config();
    if (c?.on) {
      swap(box, h('h2', {}, '自动同步'), h('p', {}, '正在跟 ', h('a', { href: `https://github.com/${c.repo}`, target: '_blank', rel: 'noopener' }, c.repo), ' 同步。改动后几秒会自动上传，另一台设备打开时会自动更新。'), line,
        h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn', onclick: () => sync() }, '马上同步'), h('button', { type: 'button', class: 'btn danger-text', onclick: async () => { if (await confirmBox({ title: '停止同步？', text: '这台设备和 GitHub 上的资料都会留着，只是不再更新。token 会从这台设备删掉。', ok: '停止' })) { await disconnect(); draw(); } } }, '停止同步')));
      show(); return;
    }
    const repo = h('input', { type: 'text', placeholder: '用户名/internlog-data', autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false' });
    const token = h('input', { type: 'password', placeholder: 'github_pat_…', autocomplete: 'off' });
    const btn = h('button', { type: 'button', class: 'btn main', onclick: async () => {
      btn.disabled = true; btn.textContent = '连接中';
      try { await connect({ repo: repo.value, token: token.value }); draw(); if (!status().bad) toast('连上了，之后会自动同步'); } catch (e) { toast(e.message, { bad: true, ms: 9000 }); btn.disabled = false; btn.textContent = '开始同步'; }
    } }, '开始同步');
    swap(box, h('h2', {}, '自动同步（可以不用）'), h('p', {}, '把记录自动备份到你自己的 GitHub 私人仓库，手机和电脑就会同步，手机坏了也不怕。免费，设一次大约五分钟。'),
      h('details', { class: 'more' }, h('summary', {}, '开始设置'),
        h('ol', { class: 'steps' },
          h('li', {}, h('a', { href: NEW_REPO, target: '_blank', rel: 'noopener' }, '开一个新的私人仓库'), '，名字已经填好，确认是 Private 再按 Create。'),
          h('li', {}, h('a', { href: NEW_TOKEN, target: '_blank', rel: 'noopener' }, '建一个 token'), '。Repository access 选 Only select repositories，只勾 internlog-data；Permissions 里的 Contents 要是 Read and write。'),
          h('li', {}, '把仓库名和 token 填在下面。另一台设备也填一样的。')),
        field('仓库', repo), field('Token', token, 'token 只存在这台设备，不会放进备份，也不会上传。别人拿到它，只能动这一个仓库。'), btn));
  }
  draw();
  return box;
}
