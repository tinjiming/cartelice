import { useRef, useMemo } from "react";
import { Link } from "react-router-dom";


function HistoryPanel({ isOpen, onClose, records = [], onClear, onSelect }) {
    const panelRef = useRef(null);

    const uniqueRecords = useMemo(() => {
        const seen = new Set();
        const result = [];
        for (let i = 0; i < records.length; i++) {
            const r = records[i];
            if (!seen.has(r.name)) {
                seen.add(r.name);
                result.push(r); // 保持原本順序
            }
        }
        return result;
    }, [records]);

    if (!isOpen) return null;

    return (
        <div
            className="fixed inset-0 z-40"
            onClick={onClose}
        >
            <div
                ref={panelRef}
                className="absolute bottom-[70px] right-5 w-[280px] max-h-[250px] overflow-y-auto rounded-2xl shadow-xl bg-white/95 backdrop-blur-md z-50"
                onClick={(e) => e.stopPropagation()}
            >
                {/* 標題 */}
                <div className="flex justify-between items-center px-4 py-3 border-b border-gray-200">
                    <h2 className="text-h6 font-bold text-gray-800">瀏覽紀錄</h2>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={onClear}
                            className="text-sm text-gray-500 hover:text-red-600"
                        >
                            清除
                        </button>
                    </div>
                </div>

                {/* 列表 */}
                <ul className="divide-y divide-gray-300">
                    {uniqueRecords.length === 0 && (
                        <li className="px-4 py-3 text-gray-400">目前沒有紀錄</li>
                    )}
                    {uniqueRecords.map((r, i) => (
                        <li
                            key={r.name || i}
                            className="px-4 py-3 hover:bg-gray-100"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <Link
                                to={`/restaurant/${r.id}`}
                                className="text-inherit no-underline block w-full"
                            >
                                {r.name}
                            </Link>
                        </li>
                    ))}
                </ul>
            </div>
        </div>
    );
}

export default HistoryPanel;
