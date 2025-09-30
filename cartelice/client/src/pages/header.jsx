import { useEffect, useRef, useState } from "react";
import { useNavigate, Link, useLocation } from "react-router-dom";
import { useAuth } from "./authcontext.jsx";
import { useLanguage } from "./LanguageContext.jsx";

// 登入判定sessionStorage的登入欄位是否為email，是的話顯示頭像和名字，不是的話則將頭像button拿掉不顯示

const Header = () => {
    const headerRef = useRef(null);
    const navigate = useNavigate();
    const { isLogin } = useAuth();
    const [photoData, setPhotoData] = useState("");
    const [photoType, setPhotoType] = useState("");
    const [username, setUsername] = useState("");
    const { lang, toggleLanguage } = useLanguage();
    const location = useLocation();
    const isBackStage =
        location.pathname.startsWith("/restaurantbackstage") ||
        location.pathname.startsWith("/restaurantaddform") ||
        location.pathname.startsWith("/restauranteditform");


    useEffect(() => {
        console.log("Header mounted");
        const el = headerRef.current;
        if (!el) return;

        const updateHeight = () => {
            document.documentElement.style.setProperty(
                "--header-height",
                el.offsetHeight + "px"
            );
        };
        updateHeight();

        const resizeObserver = new ResizeObserver(updateHeight);
        resizeObserver.observe(el);
        window.addEventListener("resize", updateHeight);

        return () => {
            resizeObserver.disconnect();
            window.removeEventListener("resize", updateHeight);
        };
    }, []);

    useEffect(() => {
        const storedPhotoData = sessionStorage.getItem("photoData");
        const storedPhotoType = sessionStorage.getItem("photoType");
        const storedUsername = sessionStorage.getItem("username");
        if (storedPhotoData) {
            setPhotoData(storedPhotoData);
            setPhotoType(storedPhotoType);
            setUsername(storedUsername);
        }
        // 先檢查 sessionStorage
        const storedEmail = sessionStorage.getItem('userEmail');
        const url = "http://localhost:8000/auth.php"; // 如需改成其他 host 或路徑請調整

        if (storedEmail) {
            // 若前端有 sessionStorage 的 email，傳給後端以便後端用該 email 回傳 photo_data
            const fd = new URLSearchParams();
            fd.append('action', 'profile');
            fd.append('email', storedEmail);

            fetch(url, {
                method: "POST",
                body: fd,
                credentials: "include",
                headers: {
                    'Accept': 'application/json'
                }
            })
                .then(res => res.json())
                .then(data => {
                    if (data.status === 1) {
                        setPhotoData(data.photo_data || "");
                        setPhotoType(data.photo_type || "image/jpeg");
                        setUsername(data.username || "");
                    } else {
                        setPhotoData("");
                    }
                })
                .catch(err => console.error("取得會員資料失敗", err));
            return;
        }

        // 若沒有 sessionStorage，且 user 被認為已登入（isLogin），可使用原先的 session 機制取得 profile
        if (isLogin) {
            const fd = new URLSearchParams();
            fd.append('action', 'profile');

            fetch(url, {
                method: "POST",
                body: fd,
                credentials: "include",
                headers: {
                    'Accept': 'application/json'
                }
            })
                .then(res => res.json())
                .then(data => {
                    if (data.status === 1) {
                        setPhotoData(data.photo_data || "");
                        setPhotoType(data.photo_type || "image/jpeg");
                        setUsername(data.username || "");
                    } else {
                        setPhotoData("");
                    }
                })
                .catch(err => console.error("取得會員資料失敗", err));
        }
    }, [isLogin]);


    const handleUserClick = () => {
        if (isLogin) {
            navigate("/member");
            window.location.reload();
        } else {
            navigate("/login?reset=true")
            window.location.reload();
        }
    };

    return (
        <>
            {isBackStage ?
                (
                    <div className="fixed top-0 left-0 right-0 z-50 flex items-center bg-black h-11 sm:h-[50px] md:h-[55px] lg:h-[60px] max-w-full px-4"
                        ref={headerRef}
                    >
                        {/* LOGO */}
                        <button
                            className="!font-sabonBI absolute left-1/2 top-1/2 transform -translate-x-1/2 -translate-y-1/2 text-h5 sm:text-h4 md:text-h3 lg:text-[40px] no-underline text-white font-semibold tracking-wide hover:text-gray-300 transition notranslate"

                        > Cartélice
                        </button >

                        <div className="fixed right-4 items-center gap-3">
                            {/* 語言切換國旗 */}
                            <button onClick={toggleLanguage}>
                                <img
                                    src={lang === "zh-TW" ? "/icons/flag.png" : "/icons/english.png"}
                                    alt="language toggle"
                                    className="h-5 w-7 sm:w-8 sm:h-6 md:w-9 md:h-6 lg:w-10 lg:h-7 rounded-[2px] ring-1 ring-white/60"
                                />
                            </button>
                        </div>
                    </div >
                ) : (
                    <div className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between bg-black h-11 sm:h-[50px] md:h-[55px] lg:h-[60px] max-w-full px-4"
                        ref={headerRef}
                    >
                        < button onClick={() => navigate("/allrestaurant/")} className="all-restaurant-phone md:all-restaurant" >
                            <span className="hidden md:block">所有餐廳</span>
                            <img
                                src="/icons/all_restaurant_phone.svg"
                                alt="所有餐廳"
                                className="block w-7 h-7 sm:w-8 sm:h-8 md:w-9 md:h-9 md:hidden"
                            />
                        </button >

                        {/* LOGO */}
                        <button
                            className="notranslate !font-sabonBI absolute left-1/2 top-1/2 transform -translate-x-1/2 -translate-y-1/2 text-h5 sm:text-h4 md:text-h3 lg:text-[40px] no-underline text-white font-semibold tracking-wide hover:text-gray-300 transition"
                            onClick={() => {
                                navigate("/");
                                window.location.reload();
                            }}
                        > Cartélice
                        </button >

                        <div className="flex items-center gap-3">
                            {/* 語言切換國旗 */}
                            <button onClick={toggleLanguage}>
                                <img
                                    src={lang === "zh-TW" ? "/icons/flag.png" : "/icons/english.png"}
                                    alt="language toggle"
                                    className="h-5 w-7 sm:w-8 sm:h-6 md:w-9 md:h-6 lg:w-10 lg:h-7 rounded-[2px] ring-1 ring-white/60"
                                />
                            </button>

                            {/* 會員btn */}
                            <div className="flex gap-1 justify-center items-center notranslate">
                                <span className="w-fit text-end text-white text-h7 hidden 580:block">{isLogin && username ? `${username}` : ""}</span>
                                <button onClick={handleUserClick}>
                                    <img
                                        id="user"
                                        src={isLogin && photoData ? `data:${photoType};base64,${photoData}` : "/icons/Vector.png"}
                                        alt="user"
                                        className="h-7 w-7 sm:w-8 sm:h-8 md:w-9 md:h-9 lg:w-10 lg:h-10 border-white border-[px] rounded-full object-cover opacity-100 hover:opacity-80 transition"
                                    />
                                </button>
                            </div>

                        </div>
                    </div >
                )
            }
        </>
    );
};

export default Header;
