import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

export default function RestaurantBackstage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
  const handlePopState = () => {
    // pushState 會把你塞回同一頁
    window.history.pushState(null, "", window.location.href);
  };

  // 進入頁面時，先重置 stack
  window.history.pushState(null, "", window.location.href);
  window.addEventListener("popstate", handlePopState);

  return () => {
    window.removeEventListener("popstate", handlePopState);
  };
}, []);


  useEffect(() => {
    // 檢查登入狀態和權限
    const role = sessionStorage.getItem("role");
    if (role !== "restaurant") {
      navigate("/login");
      return;
    }

    const abort = new AbortController();
    setLoading(true);

    fetch("http://localhost:8000/ticketsummary.php", {
      credentials: "include",
      signal: abort.signal
    })
      .then(res => res.json())
      .then(json => {
        if (abort.signal.aborted) return;
        if (json.ok) {
          setData(json);
          setError("");
        } else {
          setError(json.message || "讀取失敗");
        }
      })
      .catch(err => {
        if (!abort.signal.aborted) {
          console.error("API 錯誤:", err);
          setError("無法連接到伺服器");
        }
      })
      .finally(() => {
        if (!abort.signal.aborted) {
          setLoading(false);
        }
      });

    return () => abort.abort();
  }, [navigate]);

  // 搜尋過濾用戶
  const filteredUsers = useMemo(() => {
    if (!data?.users) return [];
    const keyword = searchQuery.trim().toLowerCase();
    if (!keyword) return data.users;
    return data.users.filter(user =>
      (user.username || "").toLowerCase().includes(keyword) ||
      String(user.user_id).includes(keyword)
    );
  }, [data, searchQuery]);

  // 格式化日期時間
  const formatDateTime = (dateTime) => {
    if (!dateTime || dateTime === "—") return "—";
    try {
      const date = new Date(dateTime);
      return date.toLocaleString('zh-TW', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return dateTime;
    }
  };

  // 登出功能
  const handleLogout = () => {
    // 清除前端狀態
    sessionStorage.clear();

    // 呼叫後端登出
    fetch('http://localhost:8000/auth.php', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'action=logout'
    }).finally(() => {
      navigate("/login");
      window.location.reload();
    });
  };

  if (loading) {
    return (
      <main className="bg-[url('/icons/index0.png')] bg-cover bg-center bg-no-repeat min-h-screen py-5 px-3 md:py-10 md:px-6">
        <div className="max-w-[1320px] mx-auto bg-white rounded-xl p-6 min-h-[60vh] grid place-items-center">
          <span className="text-lg md:text-xl font-bold">載入中...</span>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="bg-[url('/icons/index0.png')] bg-cover bg-center bg-no-repeat min-h-screen py-5 px-3 md:py-10 md:px-6">
        <div className="max-w-[1320px] mx-auto bg-white rounded-xl p-6 min-h-[60vh] grid place-items-center">
          <div className="text-center">
            <span className="text-lg md:text-xl font-bold text-red-600 block mb-4">{error}</span>
            <button
              onClick={handleLogout}
              className="px-6 py-2 btn-classic"
            >
              重新登入
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (!data) return null;

  const { summary, restaurant_info } = data;

  return (
    <main className="bg-[url('/icons/index0.png')] bg-cover bg-center bg-no-repeat min-h-screen py-5 px-3 md:py-10 md:px-6">
      <div className="max-w-[1320px] mx-auto bg-white rounded-xl p-4 md:p-6">

        {/* 標題與餐廳資訊 */}
        <div className="mb-6">
          <div className="flex justify-between items-start mb-4">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold">
                {restaurant_info ? `${restaurant_info.name} - 餐券管理後台` : '餐券管理後台'}
              </h1>
              {restaurant_info && (
                <div className="mt-2 text-sm md:text-base text-gray-600">
                  <p className="mt-1"><span className="font-semibold">地址:</span> {restaurant_info.address}</p>
                  <p className="mt-1"><span className="font-semibold">料理類型:</span> {restaurant_info.cuisine_type}</p>
                </div>
              )}
            </div>
            <button
              onClick={handleLogout}
              className="px-4 py-2 btn-classic text-sm md:text-base"
            >
              登出
            </button>
          </div>
        </div>

        {/* 統計卡片區域 */}
        <section className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <StatCard
            title="總購買張數"
            value={summary.purchased_count}
            bgColor="bg-blue-50"
            textColor="text-blue-600"
          />
          <StatCard
            title="總使用張數"
            value={summary.used_count}
            bgColor="bg-green-50"
            textColor="text-green-600"
          />
          <StatCard
            title="顧客數量"
            value={summary.unique_buyers}
            bgColor="bg-purple-50"
            textColor="text-purple-600"
          />
          <StatCard
            title="使用率"
            value={summary.purchased_count > 0 ?
              `${Math.round((summary.used_count / summary.purchased_count) * 100)}%` :
              "0%"
            }
            bgColor="bg-orange-50"
            textColor="text-orange-600"
          />
        </section>
        {/* 新增：今日/午餐/晚餐使用張數卡片 */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <StatCard
            title="今日使用張數"
            value={summary.used_today_count}
            bgColor="bg-teal-50"
            textColor="text-teal-600"
          />
          <StatCard
            title="午餐時段使用張數 (12:00-15:00)"
            value={summary.used_lunch_count}
            bgColor="bg-yellow-50"
            textColor="text-yellow-600"
          />
          <StatCard
            title="晚餐時段使用張數 (17:00-21:30)"
            value={summary.used_dinner_count}
            bgColor="bg-pink-50"
            textColor="text-pink-600"
          />
        </section>

        {/* 最後活動時間 */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <div className="rounded-xl p-4 bg-gray-50 border">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xl"></span>
              <p className="text-sm text-gray-600 font-medium">最近購買時間</p>
            </div>
            <p className="text-lg font-bold">{formatDateTime(summary.last_purchase_at)}</p>
          </div>
          <div className="rounded-xl p-4 bg-gray-50 border">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xl"></span>
              <p className="text-sm text-gray-600 font-medium">最近使用時間</p>
            </div>
            <p className="text-lg font-bold">{formatDateTime(summary.last_used_at)}</p>
          </div>
        </section>

        {/* 搜尋框 */}
        <div className="mb-4">
          <div className="flex items-center gap-2">
            <span className="text-lg"></span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜尋顾客（ID/姓名）"
              className="flex-1 md:w-64 md:flex-initial px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="px-3 py-2 text-gray-500 hover:text-gray-700"
                title="清除搜尋"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* 顧客票券詳細列表 */}
        <section className="rounded-xl border bg-white">
          <div className="p-4 border-b bg-gray-50 rounded-t-xl">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold flex items-center gap-2">
                  顧客票券明細
                </h2>
                <p className="text-sm text-gray-600">
                  共 {filteredUsers.length} 位顧客
                  {searchQuery && ` (搜尋: "${searchQuery}")`}
                </p>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="px-4 py-3 text-left font-bold">用戶ID</th>
                  <th className="px-4 py-3 text-left font-bold">用戶名稱</th>
                  <th className="px-4 py-3 text-center font-bold">購買張數</th>
                  <th className="px-4 py-3 text-center font-bold">使用張數</th>
                  <th className="px-4 py-3 text-left font-bold">最近購買時間</th>
                  <th className="px-4 py-3 text-left font-bold">最近使用時間</th>
                  <th className="px-4 py-3 text-left font-bold">首次使用時間</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-12 text-gray-500">
                      <div className="flex flex-col items-center gap-3">
                        <span className="text-4xl"></span>
                        <span className="text-lg font-semibold">
                          {searchQuery ? "找不到符合條件的顧客" : "暫無顧客資料"}
                        </span>
                        {searchQuery && (
                          <button
                            onClick={() => setSearchQuery("")}
                            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                          >
                            清除搜尋條件
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((user, index) => (
                    <tr key={user.user_id} className={`hover:bg-gray-50 transition-colors ${index % 2 === 0 ? 'bg-white' : 'bg-gray-25'}`}>
                      <td className="px-4 py-3 font-mono text-gray-600 font-semibold">{user.user_id}</td>
                      <td className="px-4 py-3 font-medium">{user.username || "—"}</td>
                      <td className="px-4 py-3 text-center">
                        <span className="inline-flex items-center px-2 py-1 bg-blue-100 text-blue-800 rounded-full font-bold text-xs">
                          {user.purchased_count}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="inline-flex items-center px-2 py-1 bg-green-100 text-green-800 rounded-full font-bold text-xs">
                          {user.used_count}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-600 text-xs">
                        {formatDateTime(user.last_purchase_at)}
                      </td>
                      <td className="px-4 py-3 text-gray-600 text-xs">
                        {formatDateTime(user.last_used_at)}
                      </td>
                      <td className="px-4 py-3 text-gray-600 text-xs">
                        {formatDateTime(user.first_used_at)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}

// 統計卡片組件
function StatCard({ title, value, bgColor = "bg-gray-50", textColor = "text-gray-600", icon = "" }) {
  return (
    <div className={`rounded-xl border p-4 ${bgColor}`}>
      <div className="flex items-center gap-2 mb-1">
        {icon && <span className="text-lg">{icon}</span>}
        <p className="text-xs text-gray-500 font-medium">{title}</p>
      </div>
      <p className={`text-xl md:text-2xl font-bold ${textColor}`}>
        {typeof value === 'number' ? value.toLocaleString() : value}
      </p>
    </div>
  );
}