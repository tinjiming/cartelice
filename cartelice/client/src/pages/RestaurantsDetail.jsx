import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";

const BG_URL = "/icons/index0.png";
const ICON = {
  ticket: "/icons/ticket.svg",
  star: "/icons/star.svg",
  fav: "/icons/fav.svg",
  fav_none: "/icons/fav_none.svg",
};

const getUserId = () => {
  if (window.__USER?.id) return String(window.__USER.id);
  const id = localStorage.getItem("user_id");
  return id ? String(id) : "";
};

export default function RestaurantPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isFav, setIsFav] = useState(false);
  const [favLoading, setFavLoading] = useState(false);
  const userId = getUserId();

  const [reviews, setReviews] = useState([]);
  const [reviewText, setReviewText] = useState("");
  const [reviewStars, setReviewStars] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // 評論相關狀態
  const [canReview, setCanReview] = useState(false);
  const [eligibilityReason, setEligibilityReason] = useState("");
  const [loggedIn, setLoggedIn] = useState(false);
  const [currentUserName, setCurrentUserName] = useState("");

  const { id } = useParams();
  const navigate = useNavigate();

  // 圖片滑動相關代碼（行動版）
  const scrollRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const drag = useRef({ isDown: false, pointerType: "touch", startX: 0, startScroll: 0, lastX: 0, lastT: 0, vx: 0, raf: 0 });
  const isTouchDrag = useRef(false);
  const scrollIdleTimer = useRef(0);

  const animateScrollTo = (el, target, duration = 380) => {
    const start = el.scrollLeft, dist = target - start;
    if (Math.abs(dist) < 1) return;
    let t0 = 0;
    const step = (ts) => {
      if (!t0) t0 = ts;
      const p = Math.min(1, (ts - t0) / duration);
      el.scrollLeft = start + dist * (1 - Math.pow(1 - p, 3));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const getStride = (el) => {
    const firstCard = el.querySelector(":scope > div");
    const cs = getComputedStyle(el);
    const gap = parseFloat(cs.columnGap || cs.gap || "0") || 0;
    const cardW = firstCard ? firstCard.getBoundingClientRect().width : el.clientWidth * 0.8;
    return { stride: cardW + gap };
  };
  const snapToNearest = () => {
    const el = scrollRef.current; if (!el) return;
    const { stride } = getStride(el);
    const idx = Math.round(el.scrollLeft / Math.max(1, stride));
    animateScrollTo(el, idx * stride, 360);
  };

  const onPointerDown = (e) => {
    const el = scrollRef.current; if (!el) return;
    const pt = e.pointerType || (e.touches ? "touch" : "mouse");
    drag.current.isDown = true; drag.current.pointerType = pt;
    drag.current.startX = e.clientX ?? (e.touches && e.touches[0]?.clientX) ?? 0;
    drag.current.startScroll = el.scrollLeft; drag.current.lastX = drag.current.startX; drag.current.lastT = performance.now(); drag.current.vx = 0;
    setDragging(true); el.style.scrollSnapType = "none"; el.style.scrollBehavior = "auto";
    if (pt === "mouse") { e.preventDefault?.(); el.setPointerCapture?.(e.pointerId || 1); } else { isTouchDrag.current = true; }
  };
  const onPointerMove = (e) => {
    const el = scrollRef.current; if (!el || !drag.current.isDown) return;
    if (drag.current.pointerType !== "mouse") return;
    if (drag.current.raf) return;
    drag.current.raf = requestAnimationFrame(() => {
      drag.current.raf = 0;
      const clientX = e.clientX ?? 0, now = performance.now();
      const dx = clientX - drag.current.startX;
      el.scrollLeft = drag.current.startScroll - dx;
      const dt = Math.max(1, now - drag.current.lastT);
      drag.current.vx = (clientX - drag.current.lastX) / dt;
      drag.current.lastX = clientX; drag.current.lastT = now;
    });
  };
  const onPointerUpOrCancel = () => {
    const el = scrollRef.current; if (!el) return;
    drag.current.isDown = false; setDragging(false);
    if (drag.current.pointerType === "mouse") {
      const { stride } = getStride(el);
      const projected = el.scrollLeft - drag.current.vx * 160;
      let idx = Math.round(projected / Math.max(1, stride));
      const maxIndex = Math.max(0, el.children.length - 1);
      idx = Math.min(maxIndex, Math.max(0, idx));
      el.style.scrollSnapType = "x mandatory"; animateScrollTo(el, idx * stride, 380);
    } else {
      clearTimeout(scrollIdleTimer.current);
      scrollIdleTimer.current = setTimeout(() => { if (isTouchDrag.current) { isTouchDrag.current = false; snapToNearest(); } }, 120);
    }
  };
  const onScroll = () => {
    if (!isTouchDrag.current) return;
    clearTimeout(scrollIdleTimer.current);
    scrollIdleTimer.current = setTimeout(() => { isTouchDrag.current = false; snapToNearest(); }, 120);
  };

  // 修正：重置所有狀態
  const resetReviewStates = () => {
    setCanReview(false);
    setEligibilityReason("");
    setCurrentUserName("");
    setErrorMsg("");
    setReviewText("");
    setReviewStars(1);
    setSubmitting(false);
  };

  // 修正：檢查登入狀態
  const getLoggedInStatus = () => {
    const email = sessionStorage.getItem("userEmail");
    const isLoggedIn = !!(email && email.trim() !== "" && email !== "null" && email !== "undefined");
    return isLoggedIn;
  };

  // 載入餐廳資料和評論
  useEffect(() => {
    if (!id) return;

    setLoading(true);
    resetReviewStates();

    fetch(`http://localhost:8000/restaurantsdetail.php?id=${id}`)
      .then((res) => res.json())
      .then((json) => { setData(json.item); setLoading(false); })
      .catch(() => setLoading(false));

    const userEmail = sessionStorage.getItem("userEmail");
    const formData = new FormData();
    formData.append('restaurant_id', id);
    if (userEmail && userEmail.trim() !== "" && userEmail !== "null") {
      formData.append('email', userEmail);
    }

    fetch(`http://localhost:8000/reviews.php`, {
      method: 'POST',
      credentials: "include",
      body: formData
    })
      .then((res) => res.json())
      .then((json) => setReviews(json.items || []))
      .catch(() => setReviews([]));
  }, [id]);

  // 修正：每次組件載入時檢查登入狀態
  useEffect(() => {
    const isLoggedIn = getLoggedInStatus();
    setLoggedIn(isLoggedIn);
  }, [id]);

  // 修正：檢查評論資格
  useEffect(() => {
    if (!id) return;
    const abort = new AbortController();
    (async () => {
      try {
        setCanReview(false);
        setEligibilityReason("");
        setCurrentUserName("");

        const userEmail = sessionStorage.getItem("userEmail");
        const isLoggedIn = getLoggedInStatus();

        const formData = new FormData();
        formData.append('restaurant_id', id);
        formData.append('check_eligibility', '1');
        if (isLoggedIn && userEmail) {
          formData.append('email', userEmail);
        }

        const res = await fetch(
          `http://localhost:8000/reviews.php`,
          {
            method: 'POST',
            credentials: "include",
            signal: abort.signal,
            body: formData
          }
        );
        const j = await res.json();

        if (j && j.ok) {
          setCanReview(!!j.eligible);
          setEligibilityReason(j.reason || (j.eligible ? "ok" : ""));
          if (isLoggedIn && j.eligible && j.username) {
            setCurrentUserName(j.username);
          } else {
            setCurrentUserName("");
          }
        } else {
          setCanReview(false);
          setEligibilityReason("fetch_error");
          setCurrentUserName("");
        }
      } catch {
        if (!abort.signal.aborted) {
          setCanReview(false);
          setEligibilityReason("fetch_error");
          setCurrentUserName("");
        }
      }
    })();
    return () => abort.abort();
  }, [id]);

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    if (!getLoggedInStatus()) {
      setErrorMsg("請先登入");
      return;
    }
    if (!reviewText.trim() || reviewStars === 0) {
      setErrorMsg("請填寫評論內容並評分");
      return;
    }

    setSubmitting(true);
    try {
      const userEmail = sessionStorage.getItem("userEmail");
      const formData = new FormData();
      formData.append('restaurant_id', id);
      formData.append('text', reviewText);
      formData.append('stars', reviewStars.toString());
      if (userEmail && userEmail.trim() !== "") {
        formData.append('email', userEmail);
      }

      const res = await fetch(`http://localhost:8000/reviews.php`, {
        method: "POST",
        credentials: "include",
        body: formData
      });
      const result = await res.json();

      if (res.ok && result.ok) {
        setReviewText("");
        setReviewStars(1);

        const reloadFormData = new FormData();
        reloadFormData.append('restaurant_id', id);
        if (userEmail && userEmail.trim() !== "") {
          reloadFormData.append('email', userEmail);
        }
        const j = await fetch(`http://localhost:8000/reviews.php`, {
          method: 'POST',
          credentials: "include",
          body: reloadFormData
        }).then((r) => r.json());
        setReviews(j.items || []);
      } else {
        setErrorMsg(result.message || "送出失敗，請稍後再試");
      }
    } catch {
      setErrorMsg("送出失敗，請檢查網路或稍後再試");
    } finally {
      setSubmitting(false);
    }
  };

  // 收藏狀態載入
  useEffect(() => {
    const email = sessionStorage.getItem("userEmail");
    if (!id || !email) { setIsFav(false); return; }
    setFavLoading(true);
    const url = `/api/favorite.php?action=list&email=${encodeURIComponent(email)}`;
    fetch(url, { credentials: "include" })
      .then(r => r.json())
      .then(j => {
        const arr = Array.isArray(j?.data) ? j.data : Array.isArray(j) ? j : [];
        setIsFav(arr.map(Number).includes(Number(id)));
      })
      .catch(() => setIsFav(false))
      .finally(() => setFavLoading(false));
  }, [id]);

  // 收藏切換（樂觀更新 + 後端同步）
  const handleToggleFav = async () => {
    const email = sessionStorage.getItem("userEmail");
    if (!email) {
      alert("請先登入才能收藏餐廳");
      return;
    }
    setFavLoading(true);
    const wasFav = isFav;
    setIsFav(!wasFav); // 樂觀更新
    try {
      const r = await fetch("/api/favorite.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          email,
          restaurant_id: Number(id),
          action: "toggle",
        }),
      });
      const txt = await r.text();
      const j = txt ? JSON.parse(txt) : null;
      const serverFav = j?.favorited ?? j?.data?.favorited;
      if (typeof serverFav === "boolean") setIsFav(serverFav);
    } catch {
      setIsFav(wasFav); // 失敗復原
    } finally {
      setFavLoading(false);
    }
  };

  if (loading) {
    return (
      <main className="bg-[url('/icons/info_background.png')] bg-cover bg-center bg-no-repeat py-5 px-3 md:py-10 md:px-6">
        <div className="max-w-[1320px] mx-auto bg-white rounded-xl p-6 min-h-[60vh] grid place-items-center">
          <span className="text-lg md:text-xl font-bold">載入中...</span>
        </div>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="bg-[url('/icons/info_background.png')] bg-cover bg-center bg-no-repeat py-5 px-3 md:py-10 md:px-6">
        <div className="max-w-[1320px] mx-auto bg-white rounded-xl p-6 min-h-[60vh] grid place-items-center">
          <span className="text-lg md:text-xl font-bold text-red-600">找不到餐廳資料</span>
        </div>
      </main>
    );
  }

  const avgStar =
    reviews.length > 0 ? Math.round(reviews.reduce((a, b) => a + Number(b.stars || 0), 0) / reviews.length) : 0;

  const images = (data.images && data.images.length ? data.images : [])
    .concat(Array(3).fill(BG_URL))
    .slice(0, 3);

  return (
    <main className="bg-[url('/icons/index0.png')] bg-cover bg-center bg-no-repeat py-5 px-3 md:py-10 md:px-6">
      <div className="max-w-[1320px] mx-auto bg-white rounded-xl p-4 md:p-6">
        <div className="flex flex-col lg:flex-row gap-4 md:gap-6">
          {/* 圖片區域 */}
          <aside className="order-1 lg:order-2 lg:w-[550px] flex flex-col gap-3">
            {/* 行動版：橫向滑動，固定一致高度 */}
            <div className="lg:hidden -mx-4">
              <div
                ref={scrollRef}
                className={`flex gap-[8px] overflow-x-auto px-0 pb-2 select-none ${dragging ? "cursor-grabbing" : "cursor-grab"}`}
                style={{ WebkitOverflowScrolling: "touch", overscrollBehaviorX: "contain", willChange: "scroll-position", touchAction: "pan-x", scrollSnapType: dragging ? "none" : "x mandatory", scrollBehavior: "auto", scrollbarWidth: "none" }}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUpOrCancel}
                onPointerCancel={onPointerUpOrCancel}
                onPointerLeave={(e) => { if (drag.current.isDown) onPointerUpOrCancel(e); }}
                onScroll={onScroll}
              >
                {images.map((imgUrl, idx) => (
                  <div
                    key={idx}
                    className={`snap-center shrink-0 min-w-[80vw] max-w-[340px] rounded-xl overflow-hidden ring-1 ring-black/10 ${idx === 0 ? "ml-2" : ""} ${idx === images.length - 1 ? "mr-2" : ""}`}
                    style={{ contain: "content", height: "350px" }}
                  >
                    <img
                      src={imgUrl}
                      alt={`${data.name} 圖片 ${idx + 1}`}
                      className="w-full h-full object-cover rounded-xl"
                      draggable={false}
                      onDragStart={(e) => e.preventDefault()}
                      onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = BG_URL; }}
                      loading={idx === 0 ? "eager" : "lazy"}
                      decoding="async"
                      fetchpriority={idx === 0 ? "high" : "auto"}
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* 桌機：改為 3 等分自動撐滿高度 + 提高高度 */}
            <div className="hidden lg:grid grid-rows-3 gap-2 p-[10px] h-full min-h-[120vh]">
              {images.map((imgUrl, idx) => (
                <div
                  key={idx}
                  className="relative w-full h-full overflow-hidden rounded-[10px] ring-1 ring-black/10"
                >
                  <img
                    src={imgUrl}
                    alt={`Dish ${idx + 1}`}
                    className="absolute inset-0 w-full h-full object-cover"
                    draggable={false}
                    onDragStart={(e) => e.preventDefault()}
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = BG_URL;
                    }}
                  />
                </div>
              ))}
            </div>

          </aside>

          {/* 餐廳資訊和評論區域 */}
          <section className="order-2 lg:order-1 flex-1 min-w-0 flex flex-col gap-6">
            {/* 餐廳資訊卡 */}
            <article className="rounded-xl p-4 md:p-5 ring-1 ring-black/10 bg-white">
              <div className="flex items-start justify-between gap-4">
                <h1 className="text-3xl md:text-5xl font-bold leading-tight">{data.name}</h1>
                <div className="flex gap-2">
                  <button
                    className="bg-[var(--color-light)] rounded-full w-10 h-10 grid place-items-center shadow p-1.5 ring-1 ring-black/10 hover:scale-105 transition"
                    title="買餐券"
                    onClick={() => navigate(`/ticket/${data.id}`)}
                  >
                    <img src={ICON.ticket} alt="Ticket" className="w-full h-full" />
                  </button>
                  {/* 收藏按鈕（SVG，與allrestaurant一致） */}
                  <button
                    type="button"
                    disabled={favLoading}
                    onClick={handleToggleFav}
                    className="bg-[var(--color-light)] rounded-full w-10 h-10 grid place-items-center shadow p-1.5 ring-1 ring-black/10 hover:scale-105 transition"
                    title={isFav ? "取消收藏" : "加入收藏"}
                  >
                    <svg viewBox="0 0 24 24" className={`w-6 h-6 ${isFav ? "fill-rose-500" : "fill-transparent stroke-rose-500 stroke-[1.8]"}`}>
                      <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 6 3.99 4 6.5 4c1.74 0 3.41 1.01 4.22 2.53C11.09 5.01 12.76 4 14.5 4 17.01 4 19 6 19 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                    </svg>
                  </button>
                </div>
              </div>

              <div className="mt-2 flex items-center gap-1">
                {[...Array(data.stars)].map((_, i) => (
                  <img key={i} src={ICON.star} alt="Michelin Star" className="w-5 h-5 md:w-6 md:h-6" />
                ))}
                {data.stars === 0 && <img src="/icons/head.svg" alt="Bib Gourmand" className="w-5 h-5 md:w-6 md:h-6" />}
              </div>

              <div className="mt-3 space-y-1.5 font-bold">
                <p className="text-[15px]">{data.address}</p>
                <p className="text-[15px]">{data.cuisine}</p>
                <p className="leading-snug md:leading-relaxed text-[18px]">{data.description}</p>

                {data.website && data.website !== "無" && data.website.trim() !== "" && (
                  <p className="break-all text-[18px]">
                    官網：<a href={data.website} target="_blank" rel="noreferrer" className="text-blue-600 underline">{data.website}</a>
                  </p>
                )}

                {(() => {
                  const booking = data.booking_link;
                  const external = data.external_link;
                  const isBookingValid = booking && booking !== "無" && booking.trim() !== "";
                  const isExternalValid = external && external !== "無" && external.trim() !== "";
                  if (isBookingValid) {
                    return <p className="break-all text-[18px]">訂位方式：<a href={booking} className="text-blue-600 underline">{booking}</a></p>;
                  } else if (isExternalValid) {
                    return <p className="break-all text-[18px]">社群連結：<a href={external} className="text-blue-600 underline" target="_blank" rel="noreferrer">{external}</a></p>;
                  }
                  return null;
                })()}
                <p className="text-[18px]">
                  地點連結：
                  <button className="text-blue-600 underline px-2 py-0.5 rounded hover:bg-blue-50" onClick={() => navigate(`/?focus=${data.id}`)} type="button">
                    回首頁並顯示地標
                  </button>
                </p>
              </div>
            </article>

            {/* 評論區 */}
            <section id="reviews" className="rounded-xl p-4 md:p-5 ring-1 ring-black/10 bg-white flex flex-col gap-5">
              <h2 className="text-xl md:text-2xl font-bold text-center m-0">評論</h2>

              {/* 統計 */}
              <div className="flex items-center gap-3">
                <div className="bg-[#BB2637] text-white text-base md:text-lg font-bold w-10 h-10 rounded-md grid place-items-center">
                  {reviews.length}
                </div>
                <div>
                  <div className="flex items-center gap-1">
                    {[...Array(5)].map((_, i) => (
                      <img key={i} src={i < avgStar ? "/icons/viewStar.svg" : "/icons/viewStar_none.svg"} alt="Star" className="w-5 h-5 md:w-6 md:h-6" />
                    ))}
                  </div>
                  <p className="text-xs font-bold text-gray-600">{reviews.length} 則評論</p>
                </div>
              </div>

              {/* 評論輸入區域 */}
              {!canReview ? (
                <div className="border border-amber-200 bg-amber-50 text-amber-800 rounded-lg p-4">
                  <p className="font-bold mb-1">
                    {!loggedIn
                      ? "請先登入並使用餐券後才能留下評論。"
                      : eligibilityReason === "no_used_ticket"
                        ? "必須使用過本餐廳的餐券後才能留下評論。"
                        : "目前無法檢查評論資格，請稍後再試或重新整理。"}
                  </p>
                  <div className="flex gap-2">
                    {!loggedIn && (
                      <button
                        type="button"
                        onClick={() => navigate("/login/")}
                        className="px-3 py-1.5 rounded-md ring-1 ring-black/10 bg-white hover:bg-gray-50 font-bold"
                      >
                        前往登入
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <form
                  className="border border-black/10 rounded-lg p-3 md:p-4 flex flex-col md:flex-row gap-4 items-start w-full"
                  onSubmit={handleSubmitReview}
                >
                  <img src="/icons/viewMember.svg" alt="Your avatar" className="w-9 h-9 shrink-0" />
                  <div className="flex-1 flex flex-col gap-3 min-w-0 w-full">
                    <div className="flex flex-col items-start gap-1">
                      <span className="text-xs font-bold">
                        {currentUserName || (loggedIn ? "載入中..." : "未登入")}
                      </span>
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <img
                            key={star}
                            src={reviewStars >= star ? "/icons/viewStar.svg" : "/icons/viewStar_none.svg"}
                            alt={`Rate ${star} star`}
                            className="cursor-pointer w-5 h-5 md:w-6 md:h-6"
                            onClick={() => setReviewStars(star)}
                          />
                        ))}
                        <span className="text-xs font-bold">({reviewStars}/5)</span>
                      </div>
                    </div>
                    <textarea
                      placeholder="說點什麼..."
                      className="bg-[rgba(153,153,153,0.2)] rounded-lg p-2 w-full min-h-[90px] text-sm resize-y"
                      style={{ width: "100%" }}
                      value={reviewText}
                      onChange={(e) => setReviewText(e.target.value)}
                      disabled={submitting}
                    />
                    {errorMsg && <div className="text-red-600 text-xs font-bold">{errorMsg}</div>}
                    <div className="flex justify-end w-full">
                      <button
                        type="submit"
                        disabled={submitting || !reviewText.trim() || reviewStars === 0}
                        className="bg-[#BB2637] text-white rounded-lg px-5 py-1.5 text-base font-bold disabled:opacity-60"
                      >
                        {submitting ? "送出中..." : "送出"}
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {/* 評論列表 */}
              <div className="flex flex-col divide-y divide-gray-100">
                {reviews.length === 0 ? (
                  <p className="text-center text-gray-400 py-4">尚無評論</p>
                ) : (
                  reviews.map((r, i) => (
                    <article key={i} className="flex gap-3 py-3">
                      <img src="/icons/viewMember.svg" alt="User avatar" className="w-9 h-9 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold">{r.user}</span>
                          <div className="flex items-center gap-0.5">
                            {[...Array(5)].map((_, starIdx) => (
                              <img
                                key={starIdx}
                                src={starIdx < r.stars ? "/icons/viewStar.svg" : "/icons/viewStar_none.svg"}
                                alt="Star"
                                className="w-4 h-4 md:w-5 md:h-5"
                              />
                            ))}
                            <span className="text-[11px] md:text-xs font-bold text-gray-500">({r.stars}/5)</span>
                          </div>
                        </div>
                        <p className="mt-1 text-sm font-medium break-words">{r.text}</p>
                      </div>
                    </article>
                  ))
                )}
              </div>
            </section>
          </section>
        </div>
      </div>
    </main>
  );
}
