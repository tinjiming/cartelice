// client/src/services/favorite.js
const ENDPOINT = "/api/favorite.php";

function toForm(data) {
  const f = new FormData();
  Object.entries(data || {}).forEach(([k, v]) => f.append(k, v));
  return f;
}

/**
 * 呼叫 favorite.php
 * action: 'list' | 'add' | 'remove'
 * params: { restaurant_id?: number }
 */
export async function callFavorite(action, params = {}) {
  const map = { list: "list", add: "add", remove: "remove" }; // 後端若是其他名稱，改這裡即可
  const body = toForm({ action: map[action], ...params });

  const res = await fetch(ENDPOINT, {
    method: "POST",
    credentials: "include",
    body,
  });

  // 後端不是 JSON 也不會爆掉，回傳 {ok:false}
  let json;
  try { json = await res.json(); } catch { json = null; }

  if (!res.ok || !json) {
    return { ok: false, status: 0, code: res.status, message: "network error" };
  }
  // 常見回傳：{status:1,data:[{restaurant_id:1},...]}
  return { ok: true, ...json };
}

// 把回傳的 data 轉成 id 陣列，方便前端操作
export function normalizeFavoriteResponse(j) {
  const rows = j?.data || j?.favorites || [];
  const ids = rows.map(r => Number(r.restaurant_id ?? r.id)).filter(Boolean);
  return { ids };
}
