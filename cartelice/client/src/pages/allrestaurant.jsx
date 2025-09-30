// React 基本 hooks 與路由
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useHistory } from "./historycontext";

// 背景與圖示資源路徑集中管理
const BG_URL = "/icons/index0.png";
const ICON = {
  ticket: "/icons/ticket.svg", // 購票按鈕圖示
  star: "/icons/star.svg", // 星星圖示
  bib: "/icons/head.svg", // 必比登圖示
  filter: "/icons/Filter.png", // 手機版漏斗圖示
  goTop: "/icons/go_top.svg", // 回頂部圖示
  goTopHover: "/icons/go_top_hover.svg", // 回頂部圖示（hover）
};

const PER_PAGE = 12; // 每頁顯示數量
const API = "/api/restaurants"; // 主 API 端點

// 字串工具：過濾掉 falsy 然後用空白串起
function cx(...l) {
  return l.filter(Boolean).join(" ");
}

// 取得使用者 ID：先看 window.__USER，否則看 localStorage
function getUserId() {
  if (window.__USER?.id) return String(window.__USER.id);
  const id = localStorage.getItem("user_id");
  return id ? String(id) : "";
}

// 紅色膠囊按鈕：根據 active 給不同顏色
function Pill({ active, onClick, children, className }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        "px-4 md:px-6 h-10 md:h-11 rounded-full text-white text-[14px] md:text-[15px] font-semibold shadow-md transition",
        "leading-[40px] md:leading-[44px] align-middle whitespace-nowrap",
        active ? "bg-[#cc2331]" : "bg-[#d63a47] hover:bg-[#c02834]",
        className
      )}
      aria-pressed={!!active}
    >
      {children}
    </button>
  );
}

// 桌面版下拉選單：點外面關閉
function Dropdown({ show, onClose, anchorRef, children, width = 260 }) {
  const ref = useRef(null); // 指向下拉自身
  useEffect(() => {
    if (!show) return;
    const onDoc = (e) => {
      if (
        ref.current &&
        !ref.current.contains(e.target) &&
        anchorRef?.current &&
        !anchorRef.current.contains(e.target)
      )
        onClose?.(); // 點外面就收起
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [show, onClose]);
  if (!show) return null; // 未開啟不渲染
  return (
    <div
      ref={ref}
      style={{ width }}
      className="absolute z-30 mt-2 rounded-2xl bg-white shadow-xl ring-1 ring-black/10 p-4"
    >
      {children}
    </div>
  );
}

// 手機版：漏斗彈出篩選面板（簡單覆蓋定位）
function MobileFilterPopover({
  open,
  onClose,
  anchorRef,
  hot,
  setHot,
  awardFilter,
  setAwardFilter,
  cuisineFilter,
  setCuisineFilter,
  regionFilter,
  setRegionFilter,
}) {
  const panelRef = useRef(null); // 彈出層 DOM
  const [pos, setPos] = useState({ left: 12, top: 100 }); // 動態定位
  const [whichOpen, setWhichOpen] = useState(""); // 當前展開分類

  // 根據 anchor 重新計算位置（視窗捲動/縮放）
  useEffect(() => {
    const sync = () => {
      if (!open || !anchorRef?.current) return;
      const r = anchorRef.current.getBoundingClientRect();
      setPos({ left: r.left, top: r.bottom + 8 });
    };
    sync();
    window.addEventListener("resize", sync);
    window.addEventListener("scroll", sync, true);
    return () => {
      window.removeEventListener("resize", sync);
      window.removeEventListener("scroll", sync, true);
    };
  }, [open, anchorRef]);

  // 點外面關閉
  useEffect(() => {
    if (!open) return;
    const onDoc = (e) => {
      if (
        panelRef.current &&
        !panelRef.current.contains(e.target) &&
        anchorRef?.current &&
        !anchorRef.current.contains(e.target)
      )
        onClose?.();
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open, onClose, anchorRef]);

  if (!open) return null; // 未開啟不渲染

  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} />
      <div
        ref={panelRef}
        className="fixed z-50 rounded-2xl bg-white shadow-xl ring-1 ring-black/10 p-3 w-[min(92vw,380px)]"
        style={{ left: pos.left, top: pos.top }}
      >
        <div className="flex items-center gap-2">
          <Pill active={hot} onClick={() => setHot((v) => !v)}>
            熱門
          </Pill>
          <Pill
            active={whichOpen === "award"}
            onClick={() => setWhichOpen((p) => (p === "award" ? "" : "award"))}
          >
            獎項
          </Pill>
          {/* 切換三組不同篩選 */}
          <Pill
            active={whichOpen === "cuisine"}
            onClick={() =>
              setWhichOpen((p) => (p === "cuisine" ? "" : "cuisine"))
            }
          >
            菜系
          </Pill>
          <Pill
            active={whichOpen === "region"}
            onClick={() =>
              setWhichOpen((p) => (p === "region" ? "" : "region"))
            }
          >
            地區
          </Pill>
        </div>

        {/* 獎項選擇（checkbox） */}
        {whichOpen === "award" && (
          <div className="mt-3 grid grid-cols-2 gap-2 text-[14px]">
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={awardFilter.star3}
                onChange={(e) =>
                  setAwardFilter((s) => ({ ...s, star3: e.target.checked }))
                }
              />{" "}
              三星
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={awardFilter.star2}
                onChange={(e) =>
                  setAwardFilter((s) => ({ ...s, star2: e.target.checked }))
                }
              />{" "}
              二星
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={awardFilter.star1}
                onChange={(e) =>
                  setAwardFilter((s) => ({ ...s, star1: e.target.checked }))
                }
              />{" "}
              一星
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={awardFilter.bib}
                onChange={(e) =>
                  setAwardFilter((s) => ({ ...s, bib: e.target.checked }))
                }
              />{" "}
              必比登
            </label>
          </div>
        )}

        {/* 菜系選擇 */}
        {whichOpen === "cuisine" && (
          <div className="mt-3 grid grid-cols-2 gap-2 text-[14px] max-h-60 overflow-y-auto">
            {Object.keys(cuisineFilter).map((k) => (
              <label key={k} className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={!!cuisineFilter[k]}
                  onChange={(e) =>
                    setCuisineFilter((s) => ({ ...s, [k]: e.target.checked }))
                  }
                />{" "}
                {k}
              </label>
            ))}
          </div>
        )}

        {/* 地區選擇 */}
        {whichOpen === "region" && (
          <div className="mt-3 grid grid-cols-2 gap-2 text-[14px]">
            {["Taipei", "Taichung", "Tainan", "Kaohsiung"].map((k) => (
              <label key={k} className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={!!regionFilter[k]}
                  onChange={(e) =>
                    setRegionFilter((s) => ({ ...s, [k]: e.target.checked }))
                  }
                />{" "}
                {k}
              </label>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

// 星等 + 必比登顯示（右下角）
function Stars({ star = 0, isBib = 0 }) {
  const nodes = []; // 存放要顯示的圖示陣列
  const s = Number(star || 0); // 星數轉數字
  const bib = Number(isBib || 0) || (s === 0 ? 1 : 0); // 若沒星可能以 bib 或選項顯示
  for (let i = 0; i < s; i++)
    nodes.push(
      <img
        key={`s${i}`}
        src={ICON.star}
        alt="star"
        className="w-[22px] h-[22px]"
      />
    );
  if (bib)
    nodes.push(
      <img key="b" src={ICON.bib} alt="bib" className="w-[22px] h-[22px]" />
    );
  return <div className="flex gap-1 absolute right-3 bottom-3">{nodes}</div>;
}

// 餐廳卡片：顯示圖片 / 收藏 / 買票 / 基本資訊
function Card({ r, isFav, onFav, onTicket, onOpen }) {
  // 支援 onOpen
  const img =
    r?.image_url && r.image_url.trim()
      ? r.image_url
      : r?.image_id
        ? `/api/images.php?id=${r.image_id}`
        : "/no-image.png";

  const onErr = (e) => {
    e.currentTarget.onerror = null;
    e.currentTarget.src = "/no-image.png";
  };

  return (
    <div
      className="relative rounded-2xl overflow-hidden bg-white shadow-[0_8px_28px_rgba(0,0,0,.14)] ring-1 ring-black/5 cursor-pointer"
      onClick={() => onOpen?.(r)}
    >
      <div className="relative">
        <div className="w-full h-[320px] bg-neutral-100">
          <img
            src={img}
            alt={r.name}
            className="w-full h-full object-cover"
            loading="lazy"
            onError={onErr}
          />
        </div>

        <div className="absolute right-3 top-3 flex gap-2">
          {/* 買票 */}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              e.stopPropagation();
              onTicket?.(r);
            }}
            className="rounded-full bg-white w-10 h-10 grid place-items-center shadow ring-1 ring-black/10 hover:scale-105 transition"
            title="買餐券"
          >
            <img src={ICON.ticket} alt="ticket" className="w-5 h-5" />
          </button>

          {/* 收藏 */}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              e.stopPropagation();
              onFav?.(r);
            }}
            className="rounded-full bg-white w-10 h-10 grid place-items-center shadow ring-1 ring-black/10 hover:scale-105 transition"
            title={isFav ? "取消收藏" : "加入收藏"}
          >
            <svg
              viewBox="0 0 24 24"
              className={cx(
                "w-5 h-5",
                isFav
                  ? "fill-rose-500"
                  : "fill-transparent stroke-rose-500 stroke-[1.8]"
              )}
            >
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 6 3.99 4 6.5 4c1.74 0 3.41 1.01 4.22 2.53C11.09 5.01 12.76 4 14.5 4 17.01 4 19 6 19 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
            </svg>
          </button>
        </div>

        {/* 避免蓋住點擊 */}
        <div className="pointer-events-none">
          <Stars star={r.star} isBib={r.is_bib} />
        </div>
      </div>

      <div className="p-4">
        <div className="font-semibold text-[18px] leading-tight line-clamp-2 min-h-[44px]">
          {r.name}
        </div>
        <div className="mt-2 text-xs text-gray-600">{r.city}</div>
        <div className="text-xs text-gray-600">{r.cuisine}</div>
      </div>
    </div>
  );
}

// --- Pagination helpers ---
function pagesAround(page, totalPages, win = 1) {
  const show = new Set([1, totalPages]);
  for (let p = page - win; p <= page + win; p++)
    if (p >= 1 && p <= totalPages) show.add(p);
  const out = [];
  let last = 0;
  for (let p = 1; p <= totalPages; p++) {
    if (!show.has(p)) continue;
    if (last && p - last > 1) out.push("…");
    out.push(p);
    last = p;
  }
  return out;
}

// 底部頁籤
function Pagination({ page, total, perPage, onChange }) {
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const arr = pagesAround(page, totalPages, 1);
  return (
    <div className="flex items-center justify-center gap-2 mt-8">
      <button
        onClick={() => onChange(1)}
        className="px-3 h-9 rounded-md bg-white hover:bg-gray-100 text-sm"
        disabled={page <= 1}
      >
        «
      </button>
      <button
        onClick={() => onChange(Math.max(1, page - 1))}
        className="px-3 h-9 rounded-md bg-white hover:bg-gray-100 text-sm"
        disabled={page <= 1}
      >
        上一頁
      </button>
      {arr.map((p, i) =>
        p === "…" ? (
          <span key={`e${i}`} className="px-2 select-none text-white/80">
            …
          </span>
        ) : (
          <button
            key={p}
            onClick={() => onChange(p)}
            className={`min-w-9 h-9 px-3 rounded-md text-sm ${p === page
              ? "bg-[#cc2331] text-white"
              : "bg-white hover:bg-gray-100"
              }`}
          >
            {p}
          </button>
        )
      )}
      <button
        onClick={() => onChange(Math.min(totalPages, page + 1))}
        className="px-3 h-9 rounded-md bg-white hover:bg-gray-100 text-sm"
        disabled={page >= totalPages}
      >
        下一頁
      </button>
      <button
        onClick={() => onChange(totalPages)}
        className="px-3 h-9 rounded-md bg-white hover:bg-gray-100 text-sm"
        disabled={page >= totalPages}
      >
        »
      </button>
    </div>
  );
}

export default function AllRestaurants() {
  const nav = useNavigate();
  const { history, setHistory } = useHistory();

  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [err, setErr] = useState("");

  // 收藏
  const [favIds, setFavIds] = useState(new Set());
  const userId = getUserId();

  // 篩選
  const [hot, setHot] = useState(false);
  const [awardFilter, setAwardFilter] = useState({
    star3: false,
    star2: false,
    star1: false,
    bib: false,
    selected: false,
  });

  const [cuisineFilter, setCuisineFilter] = useState({
    亞洲菜: false, 台灣菜: false, 日本菜: false, 法國菜: false, 義大利菜: false,
    歐陸菜: false, 粵菜: false, 創新菜: false, 中式菜: false, 京菜: false, 印度菜: false,
    印尼菜: false, 墨西哥菜: false, 滇菜: false, 麵食: false, 滬菜: false, 泰國菜: false,
    客家菜: false, 浙江菜: false, 川揚菜: false, 拉丁菜: false, 杭州菜: false, 湘菜: false,
    西式: false, 燒烤: false, 粥品: false, 牛排: false,
    壽司: false, 小吃: false, 海鮮: false, 甜點: false, 點心: false, 素食: false,
  }
  );
  const [regionFilter, setRegionFilter] = useState({
    Taipei: false,
    Taichung: false,
    Tainan: false,
    Kaohsiung: false,
  });
  const [q, setQ] = useState("");

  // 桌面下拉開關
  const [awardsOpen, setAwardsOpen] = useState(false);
  const [cuisineOpen, setCuisineOpen] = useState(false);
  const [regionOpen, setRegionOpen] = useState(false);
  const awardsBtn = useRef(null);
  const cuisineBtn = useRef(null);
  const regionBtn = useRef(null);

  // 手機判斷
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener?.("change", sync) ?? mq.addListener(sync);
    return () =>
      mq.removeEventListener?.("change", sync) ?? mq.removeListener(sync);
  }, []);

  // 手機：漏斗 popover
  const [mFilterOpen, setMFilterOpen] = useState(false);
  const filterBtnRef = useRef(null);

  const hasCuisine = useMemo(
    () => Object.values(cuisineFilter).some(Boolean),
    [cuisineFilter]
  );
  const hasRegion = useMemo(
    () => Object.values(regionFilter).some(Boolean),
    [regionFilter]
  );
  const sortByStars = hasCuisine || hasRegion;

  /** 把目前篩選條件轉成查詢字串（仍會帶給後端；若後端不支援多獎項，就靠前端 OR 補救） */
  const qs = useMemo(() => {
    const p = new URLSearchParams();
    p.set("page", String(page));
    p.set("limit", String(PER_PAGE));
    if (q.trim()) p.set("q", q.trim());
    if (hot) p.set("sort", "hot");
    const awards = [];
    if (awardFilter.star3) awards.push("3");
    if (awardFilter.star2) awards.push("2");
    if (awardFilter.star1) awards.push("1");
    if (awardFilter.bib) awards.push("bib");
    if (awardFilter.selected) awards.push("selected");
    if (awards.length) p.set("awards", awards.join(",")); // 可能同時有多個
    const cuisines = Object.entries(cuisineFilter)
      .filter(([, v]) => v)
      .map(([k]) => k);
    if (cuisines.length) p.set("cuisine", cuisines.join(","));
    const cities = Object.entries(regionFilter)
      .filter(([, v]) => v)
      .map(([k]) => k);
    if (cities.length) p.set("city", cities.join(","));
    return p.toString();
  }, [page, hot, awardFilter, cuisineFilter, regionFilter, q]);

  // 任何篩選變動都回到第 1 頁
  useEffect(() => {
    setPage(1);
  }, [hot, awardFilter, cuisineFilter, regionFilter]);

  /** 排序：星>必比登>精選>人氣>名稱（維持你原本的視覺邏輯） */
  function starCmp(a, b) {
    const sa = +a.star || 0,
      sb = +b.star || 0;
    if (sb !== sa) return sb - sa;
    const ba = +a.is_bib || 0 || (sa === 0 ? 1 : 0),
      bb = +b.is_bib || 0 || ((+b.star || 0) === 0 ? 1 : 0);
    if (bb !== ba) return bb - ba;
    const ia = +a.is_selected || 0,
      ib = +b.is_selected || 0;
    if (ib !== ia) return ib - ia;
    const va = +a.views || +a.restaurant_views || 0,
      vb = +b.views || +b.restaurant_views || 0;
    if (vb !== va) return vb - va;
    return String(a.name || "").localeCompare(String(b.name || ""));
  }

  /** 最近瀏覽：寫入 Context（Footer 會自動顯示） */
  function pushHistory(rec) {
    try {
      const id = Number(rec?.restaurant_id ?? rec?.id ?? 0);
      if (!id) return;
      const entry = {
        id,
        name: rec?.name || "",
        city: rec?.city || "",
        image: (rec?.image_url && rec.image_url.trim())
          ? rec.image_url
          : (rec?.image_id ? `/api/images.php?id=${rec.image_id}` : "/no-image.png"),
      };
      setHistory((prev) => {
        const withoutDup = Array.isArray(prev) ? prev.filter(x => x?.id !== id) : [];
        return [entry, ...withoutDup].slice(0, 20);
      });
    } catch (e) { /* ignore */ }
  }

  /** 用 OR 邏輯在前端補做「米其林星等 + 必比登」的聯集過濾（關鍵修正） */
  function applyAwardOR(list) {
    const wantStars = [];
    if (awardFilter.star3) wantStars.push(3);
    if (awardFilter.star2) wantStars.push(2);
    if (awardFilter.star1) wantStars.push(1);
    const wantBib = awardFilter.bib;

    if (wantStars.length === 0 && !wantBib) return list;

    return list.filter((r) => {
      const s = +r.star || 0;
      const hasBib = +r.is_bib || (s === 0 ? 1 : 0);
      const starOk = wantStars.includes(s);
      const bibOk = wantBib && hasBib;
      return starOk || bibOk;
    });
  }

  async function fetchList() {
    setErr("");
    async function hit(url) {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    }

    function post(j) {
      // 1) 取 items
      let arr = Array.isArray(j?.items)
        ? j.items
        : Array.isArray(j?.data?.items)
          ? j.data.items
          : Array.isArray(j?.data)
            ? j.data
            : Array.isArray(j)
              ? j
              : [];

      // 2) 你的過濾與排序
      arr = applyAwardOR(arr);
      arr = arr.filter((r) => Number(r?.is_active ?? 1) === 1);

      if (hot) {
        arr = [...arr].sort(
          (a, b) =>
            +(b.views ?? b.restaurant_views ?? 0) -
            +(a.views ?? a.restaurant_views ?? 0)
        );
      } else if (sortByStars) {
        arr = [...arr].sort(starCmp);
      }

      // 3) 統一補 restaurant_id
      arr = arr.map((o) => {
        const rid = Number(o.restaurant_id ?? o.id ?? 0);
        return rid ? { ...o, restaurant_id: rid } : o;
      });

      // 4) 偵測「伺服器分頁」的 total（常見欄位名都試一次）
      const serverTotal = Number(
        j?.total ??
        j?.total_count ??
        j?.count ??
        j?.records ??
        j?.meta?.total ??
        j?.pagination?.total ??
        j?.data?.total ??
        0
      );

      if (serverTotal && serverTotal > arr.length) {
        // 後端已分頁：不要再前端 slice，直接用後端 total
        setItems(arr);
        setTotal(serverTotal);
      } else {
        // 前端自行分頁（沒有 total 可用時）
        const t = arr.length;
        const totalPages = Math.max(1, Math.ceil(t / PER_PAGE));
        const safePage = Math.min(Math.max(1, page), totalPages);
        const start = (safePage - 1) * PER_PAGE;
        const pageItems = arr.slice(start, start + PER_PAGE);

        setItems(pageItems);
        setTotal(t);

        if (page !== safePage) setTimeout(() => setPage(totalPages), 0);
      }

      window.__restaurants = arr; // 保留除錯
    }

    try {
      post(await hit(`${API}?${qs}`));
    } catch {
      try {
        post(await hit(`/api/restaurants.php?${qs}`));
      } catch (e2) {
        setItems([]);
        setTotal(0);
        setErr(e2?.message || "fetch failed");
      }
    }
  }
  useEffect(() => {
    fetchList(); // eslint-disable-next-line
  }, [qs, sortByStars, page]);

  /** 收藏：讀取 */
  async function loadFavorites() {
    try {
      const email = sessionStorage.getItem("userEmail");
      const url = (() => {
        const qs = new URLSearchParams({ action: "list" });
        if (email) qs.set("email", email); // ★ 新增：帶 email，同步會員
        return `/api/favorite.php?${qs.toString()}`;
      })();
      const r = await fetch(url, { credentials: "include" });
      if (r.status === 401) {
        setFavIds(new Set());
        return;
      }
      if (!r.ok) throw new Error("fav http");
      const j = await r.json();
      const arr = Array.isArray(j?.data) ? j.data : Array.isArray(j) ? j : [];
      const cleanIds = arr
        .filter((x) => x !== null && x !== undefined && x !== "") // 去掉空洞/空字串
        .map((x) => Number(x))
        .filter((n) => Number.isFinite(n) && n > 0);
      setFavIds(new Set(cleanIds));
      // （可暫時留著看一下）console.log("收藏ID(乾淨化後) =>", cleanIds);
    } catch {
      setFavIds(new Set());
    }
  }
  useEffect(() => {
    loadFavorites(); /* eslint-disable-next-line */
  }, [userId]);

  /** 收藏：切換（樂觀更新 + 後端同步） */
  async function toggleFavorite(rec) {
    const loggedIn = !!(userId || sessionStorage.getItem("userEmail"));
    if (!loggedIn) { alert("請先登入才能收藏"); return; }
    const id = Number(rec?.restaurant_id ?? rec?.id ?? 0);
    if (!id) return;

    const wasFav = favIds.has(id);

    // 樂觀更新
    setFavIds((prev) => {
      const next = new Set(prev);
      wasFav ? next.delete(id) : next.add(id);
      return next;
    });

    try {
      const r = await fetch("/api/favorite.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          user_id: userId, // 可留可拿掉，email 會優先
          email: sessionStorage.getItem("userEmail") || undefined, // ★ 新增
          restaurant_id: id,
          action: "toggle",
        }),
      });
      const txt = await r.text();
      const j = txt ? JSON.parse(txt) : null;
      const serverFav = j?.favorited ?? j?.data?.favorited;
      if (typeof serverFav === "boolean") {
        setFavIds((prev) => {
          const next = new Set(prev);
          serverFav ? next.add(id) : next.delete(id);
          return next;
        });
      } else if (!r.ok) {
        throw new Error(`HTTP ${r.status}`);
      }
    } catch {
      // 失敗復原
      setFavIds((prev) => {
        const next = new Set(prev);
        wasFav ? next.add(id) : next.delete(id);
        return next;
      });
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / PER_PAGE));

  return (
    <div className="relative min-h-screen">
      {/* 背景 */}
      <div className="fixed inset-0 -z-10">
        <img
          src={BG_URL}
          alt=""
          className="w-full h-full object-cover opacity-70"
        />
        <div className="absolute inset-0 bg-black/30" />
      </div>

      <div className="max-w-[1320px] mx-auto px-6 pb-28">
        <div className="h-8" />
        <h1 className="text-center text-white text-[28px] font-semibold drop-shadow">
          尋找餐廳
        </h1>

        {/* 桌面操作列（不變動你的原版樣式） */}
        {!isMobile && (
          <div className="mt-5 flex items-center justify-center gap-4 relative z-20">
            <Pill active={hot} onClick={() => setHot((v) => !v)}>
              熱門
            </Pill>

            {/* 獎項 */}
            <div className="relative">
              <div ref={awardsBtn}>
                <Pill
                  active={awardsOpen}
                  onClick={() => setAwardsOpen((v) => !v)}
                >
                  獎項
                </Pill>
              </div>
              <Dropdown
                show={awardsOpen}
                onClose={() => setAwardsOpen(false)}
                anchorRef={awardsBtn}
              >
                <div className="text-sm font-semibold pb-2 border-b border-black/10">
                  獎項
                </div>
                <div className="pt-2 space-y-2 text-sm">
                  {[
                    ["star3", "米其林指南三星"],
                    ["star2", "米其林指南二星"],
                    ["star1", "米其林指南一星"],
                    ["bib", "米其林必比登推薦"],
                  ].map(([k, label]) => (
                    <label key={k} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={awardFilter[k]}
                        onChange={(e) =>
                          setAwardFilter((s) => ({
                            ...s,
                            [k]: e.target.checked,
                          }))
                        }
                      />{" "}
                      {label}
                    </label>
                  ))}
                </div>
              </Dropdown>
            </div>

            {/* 菜系 */}
            <div className="relative">
              <div ref={cuisineBtn}>
                <Pill
                  active={cuisineOpen}
                  onClick={() => setCuisineOpen((v) => !v)}
                >
                  菜系
                </Pill>
              </div>
              <Dropdown
                show={cuisineOpen}
                onClose={() => setCuisineOpen(false)}
                anchorRef={cuisineBtn}
              >
                <div className="text-sm font-semibold pb-2 border-b border-black/10">
                  菜系
                </div>
                <div className="pt-2 grid grid-cols-1 gap-2 text-sm max-h-60 overflow-y-auto">
                  {Object.keys(cuisineFilter).map((k) => (
                    <label key={k} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={!!cuisineFilter[k]}
                        onChange={(e) =>
                          setCuisineFilter((s) => ({
                            ...s,
                            [k]: e.target.checked,
                          }))
                        }
                      />{" "}
                      {k}
                    </label>
                  ))}
                </div>
              </Dropdown>
            </div>

            {/* 地區 */}
            <div className="relative">
              <div ref={regionBtn}>
                <Pill
                  active={regionOpen}
                  onClick={() => setRegionOpen((v) => !v)}
                >
                  地區
                </Pill>
              </div>
              <Dropdown
                show={regionOpen}
                onClose={() => setRegionOpen(false)}
                anchorRef={regionBtn}
              >
                <div className="text-sm font-semibold pb-2 border-b border-black/10">
                  地區
                </div>
                <div className="pt-2 grid grid-cols-1 gap-2 text-sm">
                  {["Taipei", "Taichung", "Tainan", "Kaohsiung"].map((k) => (
                    <label key={k} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={!!regionFilter[k]}
                        onChange={(e) =>
                          setRegionFilter((s) => ({
                            ...s,
                            [k]: e.target.checked,
                          }))
                        }
                      />{" "}
                      {k}
                    </label>
                  ))}
                </div>
              </Dropdown>
            </div>

            {/* 搜尋列 */}
            <div className="ml-2 flex items-center gap-2 bg-white/85 backdrop-blur rounded-full px-4 h-11 ring-1 ring-black/10">
              <svg viewBox="0 0 24 24" className="w-4 h-4 text-gray-600">
                <path
                  fill="currentColor"
                  d="M9.5 3a6.5 6.5 0 015.172 10.5l4.664 4.664-1.414 1.414L13.257 15A6.5 6.5 0 119.5 3zm0 2a4.5 4.5 0 100 9a4.5 4.5 0 000-9z"
                />
              </svg>
              <input
                value={q}
                onChange={(e) => {
                  setPage(1);
                  setQ(e.target.value);
                }}
                placeholder="搜尋餐廳 / 關鍵字..."
                className="bg-transparent outline-none text-sm w-96"
              />
            </div>
          </div>
        )}

        {/* 手機：漏斗（在搜尋欄外 / 白色圓形） + 縮短搜尋欄 */}
        {isMobile && (
          <div className="mt-5 flex items-center justify-center relative z-20">
            <div className="relative w-full max-w-[720px] px-2 flex items-center gap-2">
              {/* 漏斗（白色） */}
              <button
                ref={filterBtnRef}
                onClick={() => setMFilterOpen((v) => !v)}
                className="w-10 h-10 rounded-full bg-white ring-1 ring-black/10 shadow grid place-items-center active:scale-95"
                aria-label="篩選"
              >
                <img
                  src={ICON.filter}
                  alt="Filter"
                  className="w-5 h-5 object-contain"
                />
              </button>

              {/* 搜尋列（縮短） */}
              <div className="flex items-center gap-2 bg-white/90 backdrop-blur rounded-full px-3 h-10 ring-1 ring-black/10 flex-1 max-w-[85%]">
                <svg viewBox="0 0 24 24" className="w-4 h-4 text-gray-600">
                  <path
                    fill="currentColor"
                    d="M9.5 3a6.5 6.5 0 015.172 10.5l4.664 4.664-1.414 1.414L13.257 15A6.5 6.5 0 119.5 3zm0 2a4.5 4.5 0 100 9a4.5 4.5 0 000-9z"
                  />
                </svg>
                <input
                  value={q}
                  onChange={(e) => {
                    setPage(1);
                    setQ(e.target.value);
                  }}
                  placeholder="搜尋餐廳 / 關鍵字..."
                  className="bg-transparent outline-none text-sm w-full"
                />
              </div>

              <MobileFilterPopover
                open={mFilterOpen}
                onClose={() => setMFilterOpen(false)}
                anchorRef={filterBtnRef}
                hot={hot}
                setHot={setHot}
                awardFilter={awardFilter}
                setAwardFilter={setAwardFilter}
                cuisineFilter={cuisineFilter}
                setCuisineFilter={setCuisineFilter}
                regionFilter={regionFilter}
                setRegionFilter={setRegionFilter}
              />
            </div>
          </div>
        )}

        {/* 清單 */}
        <div className="mt-7 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {items.map((r) => {
            const rid = Number(r?.restaurant_id ?? r?.id ?? 0);
            return (
              <Card
                key={rid}
                r={r}
                isFav={favIds.has(rid)} // ← 一律用 rid，不要用 index 或其他
                onFav={toggleFavorite}
                onTicket={(x) => nav(`/ticket/${rid}`)}
                onOpen={(x) => {
                  pushHistory(x);
                  const rid = Number(x.restaurant_id ?? x.id);
                  fetch("/api/views.php", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    credentials: "include",
                    keepalive: true,
                    body: JSON.stringify({ restaurant_id: rid }),
                  });
                  nav(`/restaurant/${x.id}`);
                }}
              />
            );
          })}
        </div>

        {/* 分頁 */}
        {totalPages > 1 && (
          <Pagination
            page={page}
            total={total}
            perPage={PER_PAGE}
            onChange={setPage}
          />
        )}

        {!items.length && (
          <div className="mt-14 text-center text-white/90">
            {err ? `載入失敗：${err}` : "目前沒有符合條件的餐廳"}
          </div>
        )}
      </div>

      {/* 置頂鈕 */}
      <button
        type="button"
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        aria-label="回到頂部"
        className="fixed right-3 bottom-12 md:right-1 md:bottom-16 z-40 overflow-hidden drop-shadow-btn_shadow"
      >
        {/* 用容器控制尺寸：手機小、桌機放大 */}
        <span className="block relative rounded-full w-12 h-12 md:w-16 md:h-16 lg:w-20 lg:h-20 group">
          {/* 兩張圖覆蓋，維持你的 hover 切換 */}
          <img
            src={ICON.goTop}
            alt=""
            className="absolute inset-0 w-full h-full object-contain opacity-100 group-hover:opacity-0"
          />
          <img
            src={ICON.goTopHover}
            alt=""
            className="absolute inset-0 w-full h-full object-contain opacity-0 group-hover:opacity-100"
          />
        </span>
      </button>

      <style>{`html, body, #root { height: 100%; }`}</style>
    </div>
  );
}
