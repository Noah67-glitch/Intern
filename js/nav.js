// 返回上一页。记住走过的路，按“返回”就真的回去，而不是一直往前叠，
// 这样从月报点进某一天，改完会回到月报；手机的返回手势也不会绕圈。
const trail = [];
export function moved(to) {
  if (to === trail[trail.length - 1]) return;
  if (to === trail[trail.length - 2]) trail.pop();
  else trail.push(to);
}
export function replace(to) { history.replaceState(null, '', to); if (trail.length) trail[trail.length - 1] = to; }
export function back(fallback) { if (trail.length > 1) history.back(); else location.replace(fallback); }
