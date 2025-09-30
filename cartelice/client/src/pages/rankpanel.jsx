import React, { useEffect, useState } from "react";

const RankPanel = ({ buttonRef, onClose }) => {
    const [rankList, setRankList] = useState([]);

    useEffect(() => {
    const fetchRank = async () => {
        try {
            const res = await fetch("/api/rank.php");
            const data = await res.json();
            setRankList(data);
        } catch (err) {
            console.error("取得排行榜失敗：", err);
            setRankList([]); // 或顯示錯誤訊息
        }
    };

        fetchRank();
    }, []);


    // 點擊外部關閉
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (e.target.closest("#rank-panel")) return;
            if (e.target.closest(".the_charrts")) return; // 點到按鈕不關閉
            onClose();
        };
        document.addEventListener("click", handleClickOutside);
        return () => document.removeEventListener("click", handleClickOutside);
    }, [onClose]);

    return (
        <div className="fixed inset-0 z-20" onClick={onClose}>
            <div
                id="rank-panel"
                className="absolute top-[calc(var(--header-height)+15px)] right-14 580:right-20 w-52 580:w-72 bg-brown text-white rounded-lg p-3 580:p-4 shadow-lg z-50"
                onClick={(e) => e.stopPropagation()}
            >
                {/* 標題 */}
                <div className="flex justify-between items-center mb-3">
                    <h2 className="text-h6 580:text-h5 text-center w-full">排行榜</h2>
                    <button onClick={onClose} className="absolute right-3 top-2 text-sm 580:text-lg">✕</button>
                </div>

                {/* 串接資料庫做排名 */}
                <ul className="divide-y divide-board_l">
                    {rankList.length === 0 ? (
                        <li className="text-sm text-center text-gray-300">尚無積分資料</li>
                    ) : (
                        rankList.map((user, i) => (
                            <li
                                key={i}
                                className="flex justify-between items-center px-2 py-2 text-h8 580:text-sm"
                            >
                                <span className="truncate max-w-[180px] font-normal notranslate">
                                    {i + 1}. {user.username}
                                </span>
                                <span className="bg-board_l text-black px-2 py-0.5 rounded text-h8 580:text-sm">
                                    {user.points}分
                                </span>
                            </li>
                        ))
                    )}
                </ul>

            </div>
        </div>
    );
};

export default RankPanel;
