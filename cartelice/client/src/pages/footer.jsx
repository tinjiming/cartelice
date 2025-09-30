import { useState, useRef, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import HistoryPanel from "./historypanel";
import { useHistory } from "./historycontext";
import ContactPanel from "./contactpanel";

const Footer = () => {
    useEffect(() => {
        console.log("Footer mounted");
    }, []);

    const location = useLocation();
    const navigate = useNavigate();
    const { history, setHistory } = useHistory();

    const [openHistory, setOpenHistory] = useState(false);
    const [openMenu, setOpenMenu] = useState(false);
    const [openContact, setOpenContact] = useState(false);
    const contactBtnRef = useRef(null);
    const isBackStage =
        location.pathname.startsWith("/restaurantbackstage") ||
        location.pathname.startsWith("/restaurantaddform") ||
        location.pathname.startsWith("/restauranteditform");

    if (isBackStage) {
        return null; // 什麼都不顯示
    }

    function handleSelect(record) {
        setHistory(prev => {
            const filtered = prev.filter(r => r.name !== record.name);
            return [record, ...filtered]; // 最新的放最上面
        });
        setOpenHistory(false);
    }

    return (
        <div className="relative items-center justify-between bg-transparent z-50">
            <button className="icon-btn-rwd fixed bottom-5 left-5 overflow-hidden"
                onClick={() => setOpenMenu((o) => !o)}>
                <img src="/icons/footer.png"
                    className="icon opacity-100 hover:opacity-0" />
                <img src="/icons/footer_hover.png"
                    className="icon opacity-0 hover:opacity-100" />
            </button>

            {openMenu && (
                <div
                    className="fixed inset-0 z-50"
                    onClick={() => setOpenMenu(false)} // 點背景關閉
                >
                    <div className="fixed bottom-[80px] left-5 flex flex-col space-y-2 z-50"
                        onClick={(e) => e.stopPropagation()}>
                        <button type="button" className="px-3 py-1 rounded-md bg-michelin text-white shadow-md hover:bg-red" onClick={() => navigate("/userTerms")}>
                            使用者條款
                        </button>
                        <button type="button" className="px-3 py-1 rounded-md bg-michelin text-white shadow-md hover:bg-red" onClick={() => navigate("/privacyTerms")}>
                            隱私條款
                        </button>
                        <button
                            ref={contactBtnRef}
                            onClick={() => setOpenContact(true)}
                            className="px-3 py-1 rounded-md bg-michelin text-white shadow-md hover:bg-red">
                            聯絡我們
                        </button>
                    </div>
                </div>
            )}

            {/* 聯絡我們懸浮框 */}
            <ContactPanel
                isOpen={openContact}
                anchorRef={contactBtnRef}
                onClose={() => setOpenContact(false)}
            />

            {/* 右下角瀏覽紀錄按鈕 */}
            <button
                onClick={() => setOpenHistory((o) => !o)}
                className="fixed bottom-5 right-5 px-[18px] py-[5px] text-h7 md:text-[16px] md:px-[20px] lg:text-h6 btn-classic"
            >
                瀏覽紀錄
            </button>

            {/* 懸浮框 */}
            <HistoryPanel
                isOpen={openHistory}
                onClose={() => setOpenHistory(false)}
                records={history}
                onClear={() => {
                    localStorage.removeItem("history");
                    setHistory([]);
                }}
                onSelect={handleSelect}
            />

        </div>
    );
};
export default Footer;