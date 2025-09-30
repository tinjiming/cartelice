const API = '/api';

async function getJSON(url) {
  const res = await fetch(url);
  const json = await res.json();
  if (!json.ok) throw new Error(json?.error?.message || 'API 錯誤');
  return json.data;
}

async function postJSON(url, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: {'Content-Type':'application/json'},
    body: JSON.stringify(body)
  });
  const json = await res.json();
  if (!json.ok) throw new Error(json?.error?.message || 'API 錯誤');
  return json.data;
}

export const api = {
  listRestaurants: (params={}) => {
    const qs = new URLSearchParams(params).toString();
    return getJSON(`${API}/restaurants?${qs}`);
  },
  recordVisit: (restaurant_id) => postJSON(`${API}/visits`, { restaurant_id }),
  buyTicket: (restaurant_id, price) => postJSON(`${API}/tickets`, { restaurant_id, price }),
};
