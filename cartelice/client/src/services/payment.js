// Small helper for ECPay checkout via backend
export async function startEcpayCheckout({ userId, restaurantId, qty = 1, amount, itemName }) {
  const base = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
  const res = await fetch(`${base}/payment/ecpay_create.php`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      user_id: userId,
      restaurant_id: restaurantId,
      qty,
      amount,          // pass ticket.jsx calculated total
      item_name: itemName || ''
    })
  });
  const data = await res.json().catch(() => ({}));
  if (!data || !data.ok || !data.html) {
    throw new Error(data?.error || '建立綠界訂單失敗');
  }
  const w = window; // use same window for smooth UX
  w.document.open();
  w.document.write(data.html);
  w.document.close();
}
