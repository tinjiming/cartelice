import React, { useState, useEffect } from "react";

const InfoWindow = ({ r }) => {
  const [isFav, setIsFav] = useState(false); // 收藏狀態
  const [favLoading, setFavLoading] = useState(false);
  const [avgStars, setAvgStars] = useState(0); // 平均星等

  const email = sessionStorage.getItem("userEmail");

  // 初始讀取收藏狀態
  useEffect(() => {
    if (!r?.id || !email) return;
    setFavLoading(true);
    fetch(`/api/favorite.php?action=list&email=${encodeURIComponent(email)}`, {
      credentials: "include",
    })
      .then((res) => res.json())
      .then((j) => {
        const arr = Array.isArray(j?.data) ? j.data : [];
        setIsFav(arr.map(Number).includes(Number(r.id)));
      })
      .catch(() => setIsFav(false))
      .finally(() => setFavLoading(false));
  }, [r?.id, email]);

  // 抓取平均評分
  useEffect(() => {
    if (!r?.id) return;

    fetch(`/api/reviews.php?restaurant_id=${r.id}`)
      .then((res) => res.json())
      .then((j) => {
        console.log(j);
        
        if (j && j.ok) {
          const items = Array.isArray(j.items) ? j.items : [];
          const sum = items.reduce((acc, cur) => acc + Number(cur.stars || 0), 0);
          const avg = items.length > 0 ? sum / items.length : 0;
          setAvgStars(avg);
        } else {
          setAvgStars(0);
        }
      })
      .catch(() => {
        setAvgStars(0);
      });
  }, [r?.id]);

  // 切換收藏
  const toggleFav = async () => {
    if (!email) {
      alert("請先登入才能收藏餐廳");
      return;
    }
    setFavLoading(true);
    try {
      const res = await fetch("/api/favorite.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          email,
          restaurant_id: Number(r.id),
          action: "toggle",
        }),
      });
      const txt = await res.text();
      const j = txt ? JSON.parse(txt) : null;
      const serverFav = j?.favorited ?? j?.data?.favorited;
      if (typeof serverFav === "boolean") setIsFav(serverFav);
    } catch {
      // 保持不變
    } finally {
      setFavLoading(false);
    }
  };

  return (
    <div className="w-80 bg-white overflow-hidden relative font-sans">
      <div className="flex">
        {/* 左邊圖片 */}
        <img
          src={
            r?.image_url && r.image_url.trim()
              ? r.image_url
              : r?.image_id
              ? `/api/images.php?id=${r.image_id}`
              : "/no-image.png"
          }
          alt={r?.name || "restaurant"}
          className="w-28 h-28 object-cover rounded-sm"
        />

        {/* 右側內容 */}
        <div className="flex-1 ml-3 relative">
          {/* 餐廳名稱 + 右上角 icon */}
          <div className="flex items-start justify-between mb-1">
            <h3 className="text-lg font-semibold break-words line-clamp-2 mr-2">
              {r?.name || "餐廳名稱"}
            </h3>
            <div className="flex gap-2 shrink-0">
              {/* 購買餐券按鈕 */}
              <a
                href={`/ticket/${r?.id}`}
                className="bg-white rounded-full p-1.5 shadow-md hover:scale-105 transition"
              >
                <img src="/icons/ticket.svg" alt="ticket" className="w-4 h-4" />
              </a>

              {/* 收藏按鈕 */}
              <button
                disabled={favLoading}
                onClick={toggleFav}
                className="bg-white rounded-full p-1.5 shadow-md hover:scale-105 transition"
                title={isFav ? "取消收藏" : "加入收藏"}
              >
                <svg
                  viewBox="0 0 24 24"
                  className={`w-5 h-5 ${
                    isFav
                      ? "fill-rose-500"
                      : "fill-transparent stroke-rose-500 stroke-[1.8]"
                  }`}
                >
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 6 3.99 4 6.5 4c1.74 0 3.41 1.01 4.22 2.53C11.09 5.01 12.76 4 14.5 4 17.01 4 19 6 19 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                </svg>
              </button>
            </div>
          </div>

          {/* 星等顯示 */}
          <div className="mt-2 flex items-center gap-1">
            {[...Array(5)].map((_, starIdx) => (
              <img
                key={starIdx}
                src={
                  starIdx < Math.round(avgStars)
                    ? "/icons/viewStar.svg"
                    : "/icons/viewStar_none.svg"
                }
                alt="Star"
                className="w-4 h-4 md:w-5 md:h-5"
              />
            ))}
            <span className="text-xs font-bold text-gray-600">
              ({avgStars.toFixed(1)}/5)
            </span>
          </div>

          {/* 地點 */}
          <p className="mt-1 font-semibold">{r?.city || "Taipei"}</p>

          {/* 菜系 + More */}
          <div className="flex justify-between items-center">
            <p className="text-sm text-gray-700">{r?.cuisine || "時尚法菜"}</p>
            <a
              href={`/restaurant/${r?.id}`}
              className="text-blue-600 text-sm hover:underline"
            >
              (More...)
            </a>
          </div>
        </div>
      </div>

      {/* 底部導航功能 */}
      <div className="flex items-center justify-start py-3 pb-2 gap-[15px]">
        <select
          id="nav-mode"
          className="border rounded-md px-2 py-1 text-sm text-gray-700"
        >
          <option value="DRIVING">汽車</option>
          <option value="TWO_WHEELER">機車</option>
          <option value="WALKING">走路</option>
          <option value="TRANSIT">大眾運輸</option>
        </select>
        <button
          id="btn-nav"
          className="bg-blue-600 text-white rounded-lg px-3 py-1 text-sm shadow hover:bg-blue-700"
        >
          導航
        </button>
      </div>

      {/* 導航結果顯示 */}
      <div id="nav-result" className="px-3 pb-2 text-sm text-gray-700"></div>
    </div>
  );
};

export default InfoWindow;
