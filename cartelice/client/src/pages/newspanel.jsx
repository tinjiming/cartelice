import { useEffect, useRef, useState } from "react";

function NewsPanel({ isOpen, onClose, district }) {
  const panelRef = useRef(null);
  const [newsList, setNewsList] = useState([]);

  useEffect(() => {
    if (!isOpen) return;

    const fetchNews = async () => {
      const query = district ? `?district=${encodeURIComponent(district)}` : "";
      const res = await fetch(`/api/news.php${query}`);
      const data = await res.json();
      setNewsList(data);
    };

    fetchNews();
  }, [isOpen, district]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-40" onClick={onClose}>
      <div
        ref={panelRef}
        className={`
        bg-white/95 backdrop-blur-md overflow-y-auto shadow-xl z-50
        fixed top-[calc(var(--header-height)+10px)] left-1/2 -translate-x-1/2 w-[95%] max-h-[80vh] rounded-2xl
        md:top-[calc(var(--header-height)+15px)] md:left-20 md:translate-x-0 md:w-[400px]
      `}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center px-4 py-5 border-b border-gray-200">
          <div>
            <h2 className="text-xl font-bold text-gray-800">最新消息</h2>
            <p className="text-sm text-gray-500">
              目前位置：{district || "定位中..."}
            </p>
          </div>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-800 text-xl">✕</button>
        </div>

        <div className="space-y-4 p-4">
          {newsList.length === 0 ? (
            <p className="text-gray-500 text-sm">沒有最新消息</p>
          ) : (
            newsList.map((n) => (
              <div
                key={n.id}
                className="flex bg-white rounded-xl shadow-md overflow-hidden"
              >
                <div className="basis-[40%] flex-shrink-0">
                  <img
                    src={n.img || "/backgrounds/member_bg.png"}
                    alt=""
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="basis-[60%] flex flex-col justify-between p-3">
                  <p className="text-sm text-gray-700 line-clamp-3">{n.title}</p>
                  <p className="text-xs text-gray-500 line-clamp-2">{n.summary}</p>
                  <span className="text-xs text-gray-400 mt-1">{n.location}</span>
                  <a
                    href={n.link_url || "#"}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="self-end mt-2 px-3 py-1 text-xs font-semibold text-white bg-red-500 hover:bg-red-600 rounded-full"
                  >
                    more
                  </a>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export default NewsPanel;
