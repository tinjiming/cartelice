// client/src/pages/ticket.jsx
import React from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";

/* 與所有餐廳相同的背景 */
const BG_URL = "/icons/index0.png";

/* 讀取使用者 ID（優先 window.__USER，其次 URL 參數，其次 localStorage） */
function getUserId(sp) {
  if (window.__USER?.id) return String(window.__USER.id);
  const q = sp?.get?.("user_id");
  if (q) return String(q);
  const ls = localStorage.getItem("user_id");
  return ls ? String(ls) : "";
}

/* 取圖：支援後端回來的 image.url / image_id / restaurant.image_url */
function getImageURL(payload) {
  const img = payload?.image;
  const r = payload?.restaurant;
  if (img?.url) return img.url;
  if (img?.id) return `/api/images.php?id=${img.id}`;
  if (r?.image_url) return r.image_url;
  return "";
}

/* 安全抓 JSON（容錯 PHP Warning/HTML） */
async function safeFetchJSON(url, options = {}) {
  const res = await fetch(url, { credentials: "include", ...options });
  const txt = await res.text();
  let data = null;
  try {
    data = JSON.parse(txt);
  } catch {
    throw new Error(`HTTP ${res.status}: ${txt.slice(0, 200) || ""}`);
  }
  if (!res.ok || (data && data.ok === false)) {
    const msg =
      (data && (data.error || data.message)) ||
      `HTTP ${res.status}: ${txt.slice(0, 120)}`;
    throw new Error(msg);
  }
  return data;
}

/* 小紅膠囊（維持原樣式） */
function RedCapsule({ children, className = "", onClick }) {
  const Tag = onClick ? "button" : "span";
  return (
    <Tag
      onClick={onClick}
      className={`inline-flex items-center justify-center rounded-md px-3 h-9 text-[15px] md:text-[16px] text-white bg-[#cc2331] ${onClick ? "cursor-pointer hover:brightness-110" : ""
        } ${className}`}
    >
      {children}
    </Tag>
  );
}

/* 右欄標籤列（維持原樣式） */
function Row({ label, children }) {
  return (
    <div className="flex items-center gap-4 text-[17px] md:text-[18px] leading-tight">
      <div className="w-32 shrink-0 text-gray-700">{label}</div>
      <div className="text-gray-900 whitespace-nowrap">{children}</div>
    </div>
  );
}

export default function TicketPage() {
  const nav = useNavigate();
  const { id } = useParams();
  const [sp] = useSearchParams();
  const rid = id || sp.get("restaurant_id") || sp.get("id") || "";
  // 讓登入狀態可被「事件」觸發重新計算
  const [authVersion, setAuthVersion] = React.useState(0);
  // 同頁面內（例如會員頁登出）用自訂事件通知；跨分頁用 storage 事件
  React.useEffect(() => {
    const onStorage = (e) => {
      if (!e || e.key === "user_id") setAuthVersion((v) => v + 1);
    };
    const onAuthChanged = () => setAuthVersion((v) => v + 1);
    window.addEventListener("storage", onStorage);
    window.addEventListener("auth-changed", onAuthChanged);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("auth-changed", onAuthChanged);
    };
  }, []);
  // 只要 authVersion 改了，就重算 userId → 觸發下面的資料抓取
  const userId = React.useMemo(() => getUserId(sp), [sp, authVersion]);
  const isLoggedIn = !!userId;
  const [data, setData] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [err, setErr] = React.useState("");

  // 假結帳 UI（維持原樣式）
  const [openPay, setOpenPay] = React.useState(false);
  const [posting, setPosting] = React.useState(false);
  const [result, setResult] = React.useState(null);
  const [qty, setQty] = React.useState(1);

  React.useEffect(() => {
    let alive = true;
    (async () => {
      try {
        if (!rid) throw new Error("缺少餐廳 id");
        setErr("");
        setLoading(true);
        // 帶上 user_id 以便後端計算會員折扣
        let url = `/api/ticket?restaurant_id=${encodeURIComponent(rid)}`;
        if (userId) url += `&user_id=${encodeURIComponent(userId)}`;
        const j = await safeFetchJSON(url, { cache: "no-store" });
        if (!alive) return;
        setData(j?.data ?? j);
      } catch (e) {
        if (!alive) return;
        setErr(e?.message || "載入失敗");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [rid, userId]); // 加入 userId 讓登入後可重新抓折扣

  const doPay = async () => {
    if (!userId) {
      nav("/login");
      return;
    }
    if (!data?.ticket) return;

    try {
      setPosting(true);
      setResult(null);

      const q = Math.max(1, Number(qty) || 1);
      const payload = {
        user_id: Number(userId),
        restaurant_id: Number(rid),
        qty: q,
      };

      // 呼叫後端產生 ECPay 表單
      const resp = await fetch("http://localhost/cartelice/cartelice/api/payment/ecpay_create.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const j = await resp.json();
      if (!j.ok || !j.html) throw new Error(j.error || "建立綠界訂單失敗");

      // 在當前頁面建立表單
      const div = document.createElement("div");
      div.style.display = "none";
      div.innerHTML = j.html;
      document.body.appendChild(div);
      div.querySelector("form")?.submit();
      div.remove();
    } catch (e) {
      alert(e?.message || "結帳失敗");
    } finally {
      setPosting(false);
      setOpenPay(false);
    }
  };


  if (loading)
    return (
      <div className="min-h-screen grid place-items-center text-gray-500">
        載入中…
      </div>
    );
  if (err)
    return (
      <div className="min-h-screen grid place-items-center text-red-600">
        發生錯誤：{err}
      </div>
    );
  if (!data) return null;

  const { restaurant, ticket } = data;
  const imgURL = getImageURL(data);

  // 顯示金額：優先用後端算好的 final_amount 與 member_percent
  const face = Number(ticket?.face_value ?? 0);

  // 會員折扣：已登入且 <100 視為有折扣；100 或 null/undefined 視為「無折扣」
  const rawMemberPercent = ticket?.member_percent;
  const memberPercent = rawMemberPercent == null ? null : Number(rawMemberPercent);
  const hasMemberDiscount =
    memberPercent != null && !Number.isNaN(memberPercent) && memberPercent < 100;

  const unit = Number(ticket?.final_amount ?? ticket?.sale_price ?? 0);
  const total = Math.max(1, Number(qty) || 1) * unit;

  // 判斷登入（你原本已有）
  const shouldShowLoginCta = !isLoggedIn;

  return (
    <div className="relative min-h-screen">
      {/* 背景 */}
      <div className="fixed inset-0 -z-10">
        <img src={BG_URL} alt="" className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-black/30" />
      </div>

      <div className="max-w-[1180px] mx-auto px-5 py-8 md:py-12">
        <h1 className="text-center text-white text-[28px] md:text-[32px] font-semibold drop-shadow mb-5">
          購買餐券
        </h1>

        {/* 主卡片 */}
        <div className="rounded-2xl bg-white/90 backdrop-blur ring-1 ring-black/10 shadow-[0_12px_40px_rgba(0,0,0,.18)] p-4 md:p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8 items-start">
            {/* 左：圖片 */}
            <div className="w-full rounded-xl overflow-hidden">
              {imgURL ? (
                <img
                  src={imgURL}
                  alt={restaurant?.name || "餐廳"}
                  className="w-full h-[320px] md:h-[360px] lg:h-[380px] object-cover"
                />
              ) : (
                <div className="w-full h-[320px] md:h-[360px] grid place-items-center bg-neutral-100 text-gray-400">
                  無圖片
                </div>
              )}
            </div>

            {/* 右：資訊 */}
            <div className="relative rounded-xl bg白=white/80 ring-1 ring-black/5 p-5 md:self-center">
              <div className="absolute right-4 top-3">
                <button
                  onClick={() => nav("/allrestaurant")}
                  className="rounded-md bg-[#cc2331] text-white text-[14px] md:text-[15px] h-9 px-3 hover:brightness-110"
                >
                  選擇其他餐廳
                </button>
              </div>

              <div className="space-y-3 md:space-y-4 mt-2">
                <Row label="餐廳名稱：">
                  <span className="font-medium">{restaurant?.name || "-"}</span>
                </Row>

                <Row label="面額：">
                  <RedCapsule>{face}</RedCapsule>
                </Row>

                <Row label="售價：">
                  <span>{ticket?.sale_price ?? face}</span>
                </Row>

                <Row label="會員折扣：">
                  {!isLoggedIn ? (
                    // 未登入：把「100折」改成文字
                    <>
                      <RedCapsule onClick={() => nav("/login")}>
                        登入以享優惠
                      </RedCapsule>
                    </>
                  ) : (
                    // 已登入：有折扣顯示「xx折」，沒折扣顯示「無折扣」
                    <span>{hasMemberDiscount ? `${memberPercent}折` : "無折扣"}</span>
                  )}
                </Row>

                <Row label="票券金額小計：">
                  <span className="font-medium">{unit}</span>
                </Row>
              </div>
            </div>
          </div>
        </div>

        {/* 結帳（維持原樣式） */}
        <div className="flex flex-col items-center my-5 md:my-6 gap-3">
          <div className="flex items-center gap-3">
            <span className="text-white">數量</span>
            <input
              type="number"
              min={1}
              value={qty}
              onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
              className="w-20 h-10 rounded-md px-3 ring-1 ring-black/10"
            />
          </div>
          <button
            type="button"
            className="px-6 h-10 rounded-lg bg-[#b51c1c] text-white text-[15px] shadow hover:brightness-110 active:scale-[.98] transition"
            onClick={() => (userId ? setOpenPay(true) : nav("/login"))}
          >
            結帳
          </button>
        </div>

        {/* 條款（原樣） */}
        <div className="rounded-2xl bg-white/85 backdrop-blur ring-1 ring-black/10 shadow-[0_12px_40px_rgba(0,0,0,.18)] p-5 md:p-6">
          <div className="text-gray-900 text-[15px] md:text-[16px] leading-7">
            <div className="font-bold text-[16px] md:text-[18px] mb-2">
              商品詳細說明：
            </div>
            <ul className="list-disc pl-5 space-y-1">
              <li>本券可於指定餐廳。</li>
              <li>結帳前請出示本券，不接受手抄或口說序號方式兌換。</li>
              <li>本券不得兌換現金。</li>
              <li>發行人：Cartélice 米其林摘星地圖。</li>
              <li>
                本券為企業贈品專用，請於票券上顯示之效期前兌換，不得零售或轉售。
              </li>
              <li>
                本券為不記名，任何人持本券皆可使用，請自行妥善保管，如遭他人盜用，本券不再補發。
              </li>
              <li>
                本券所兌換之商品或折抵消費之金額不予開立統一發票，惟如有其他特殊情況，將依相關法令或規範辦理之。
              </li>
              <li>
                本券有效與否，以發行人票券系統所記錄之狀態為憑。如系統因網路連線有所遲延，依兌換商家系統端資訊為準。
              </li>
              <li>本券為有價證券，請勿擅自偽造、變造，以免觸犯刑責。</li>
            </ul>
          </div>
        </div>
      </div>

      {/* 假結帳 Modal（維持你的原介面，只把「付款」接到後端） */}
      {
        openPay && (
          <div className="fixed inset-0 z-50 grid place-items-center">
            <div
              className="absolute inset-0 bg-black/50"
              onClick={() => setOpenPay(false)}
            />
            <div className="relative z-10 w-[min(92vw,520px)] rounded-2xl bg-white p-6 shadow-2xl">
              <div className="text-lg font-semibold mb-4">結帳明細</div>
              <div className="space-y-2 text-[15px]">
                <div className="flex justify-between">
                  <span>餐廳</span>
                  <span>{restaurant?.name || "-"}</span>
                </div>
                <div className="flex justify-between">
                  <span>單價</span>
                  <span>${unit.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span>數量</span>
                  <span>{qty}</span>
                </div>
                <div className="flex justify-between font-semibold text-[#b51c1c]">
                  <span>應付金額</span>
                  <span>${total.toLocaleString()}</span>
                </div>
              </div>
              <div className="mt-5 flex justify-end gap-3">
                <button
                  onClick={() => setOpenPay(false)}
                  className="px-4 h-10 rounded-md ring-1 ring-black/10 bg-white hover:bg-gray-50"
                  disabled={posting}
                >
                  取消
                </button>
                <button
                  onClick={doPay}
                  disabled={posting}
                  className="px-5 h-10 rounded-md bg-[#b51c1c] text-white hover:brightness-110 disabled:opacity-60"
                >
                  {posting ? "付款中…" : "付款"}
                </button>
              </div>
            </div>
          </div>
        )
      }

      <style>{`html, body, #root { height: 100%; }`}</style>
    </div >
  );
}
