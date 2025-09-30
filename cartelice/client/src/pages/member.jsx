import { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from "react-router-dom";
import { EyeIcon, EyeSlashIcon } from "@heroicons/react/24/solid";
import QRCode from "qrcode";

const levelScore = [0, 2000, 7000, 27000, 107000, 357000, 957000];

function Member() {
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [errorMsg, setErrorMsg] = useState('');
    const [editMode, setEditMode] = useState(false);
    const [form, setForm] = useState({
        username: '',
        tel: '',
        password: '',
        confirmPassword: '',
        photo: null,
        photoPreview: null,
    });
    const [formError, setFormError] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [activeTab, setActiveTab] = useState('profile');
    // 收藏相關狀態
    const [favList, setFavList] = useState([]);
    const [favLoading, setFavLoading] = useState(false);
    const [favErr, setFavErr] = useState('');
    const [favSearch, setFavSearch] = useState('');
    const [favHot, setFavHot] = useState(false);
    const [favAward, setFavAward] = useState({ star3: false, star2: false, star1: false, bib: false });
    const [favCuisine, setFavCuisine] = useState({
        亞洲菜: false, 台灣菜: false, 日本菜: false, 法國菜: false, 義大利菜: false,
        歐陸菜: false, 粵菜: false, 創新菜: false, 中式菜: false, 京菜: false, 印度菜: false,
        印尼菜: false, 墨西哥菜: false, 滇菜: false, 麵食: false, 滬菜: false, 泰國菜: false,
        客家菜: false, 浙江菜: false, 川揚菜: false, 拉丁菜: false, 杭州菜: false, 湘菜: false,
        西式: false, 燒烤: false, 粥品: false, 牛排: false,
        壽司: false, 小吃: false, 海鮮: false, 甜點: false, 點心: false, 素食: false,
    });
    const [favRegion, setFavRegion] = useState({
        Taipei: false, Taichung: false, Tainan: false, Kaohsiung: false,
    });
    const [tickets, setTickets] = useState([]);
    const [ticketLoading, setTicketLoading] = useState(false);
    const [ticketErr, setTicketErr] = useState('');
    const fileInputRef = useRef();
    const nav = useNavigate();
    const [selectedTicket, setSelectedTicket] = useState(null);

    useEffect(() => {
        const userEmail = sessionStorage.getItem("userEmail");
        const pendingGoogleInfo = sessionStorage.getItem("pendingGoogleInfo");

        if (!userEmail || pendingGoogleInfo) {
            sessionStorage.clear();
            nav("/login");
        }
    }, []);

    // 共用樣式與元件
    const ICON = {
        ticket: "/icons/ticket.svg",
        star: "/icons/star.svg",
        bib: "/icons/head.svg",
        goTop: "/icons/go_top.svg",
        goTopHover: "/icons/go_top_hover.svg",
    };

    function cx(...l) { return l.filter(Boolean).join(" "); }

    function getUserId() {
        // 優先用 profile.user_id
        if (profile && profile.user_id) return String(profile.user_id);
        if (window.__USER?.id) return String(window.__USER.id);
        const id = localStorage.getItem("user_id");
        return id ? String(id) : "";
    }

    function Pill({ active, onClick, children, className, childrenClass }) {
        return (
            <button
                type="button"
                onClick={onClick}
                className={cx(
                    "px-2 md:px-4 h-10 md:h-11 rounded-full text-white text-[14px] md:text-[15px] font-semibold shadow-md transition flex flex-row items-center justify-between",
                    active ? "bg-[#cc2331]" : "bg-[#d63a47] hover:bg-[#c02834]",
                    className
                )}
            >
                {/* 強制讓 children 內容左右排列，不分段 */}
                <span className={cx("flex flex-row items-center justify-between w-full whitespace-nowrap", childrenClass)}>
                    {children}
                </span>
            </button>
        );
    }

    function Stars({ star = 0, isBib = 0 }) {
        const nodes = [];
        const s = Number(star || 0);
        const bib = Number(isBib || 0) || (s === 0 ? 1 : 0);
        for (let i = 0; i < s; i++)
            nodes.push(
                <img key={`s${i}`} src={ICON.star} alt="star" className="w-[22px] h-[22px]" />
            );
        if (bib)
            nodes.push(
                <img key="b" src={ICON.bib} alt="bib" className="w-[22px] h-[22px]" />
            );
        return <div className="flex gap-1 absolute right-3 bottom-3">{nodes}</div>;
    }

    function Card({ r, isFav, onFav, onTicket, className }) {
        // 收藏的 id 是餐廳 id，不是圖片 id
        // 需用餐廳 id 查找圖片
        const restaurantId = r.restaurant_id ?? r.id;
        const img =
            r?.image_url && r.image_url.trim()
                ? r.image_url
                : restaurantId
                    ? "http://localhost/cartelice/cartelice/api/public/images.php?restaurant_id=" + restaurantId
                    : null;

        const [imgError, setImgError] = useState(false);

        const onErr = (e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = "";
            setImgError(true);
        };

        // 根據經緯度顯示城市（英文）
        function getCityByLatLng(lat, lng) {
            if (!lat || !lng) return "";
            // Taipei City
            if (lat >= 25.0 && lat <= 25.2 && lng >= 121.4 && lng <= 121.7) return "Taipei";
            // New Taipei City
            if (lat >= 24.8 && lat < 25.3 && lng >= 121.2 && lng < 121.7) return "New Taipei";
            // Taoyuan City
            if (lat >= 24.7 && lat < 25.1 && lng >= 121.0 && lng < 121.4) return "Taoyuan";
            // Taichung City
            if (lat >= 24.0 && lat < 24.4 && lng >= 120.5 && lng < 121.0) return "Taichung";
            // Tainan City
            if (lat >= 22.9 && lat < 23.2 && lng >= 120.1 && lng < 120.4) return "Tainan";
            // Kaohsiung City
            if (lat >= 22.5 && lat < 23.1 && lng >= 120.2 && lng < 120.5) return "Kaohsiung";
            // Other
            return "";
        }

        const cityName = getCityByLatLng(Number(r.latitude), Number(r.longitude));
        const handleCardClick = () => {
            if (restaurantId) nav(`/restaurant/${restaurantId}`);
        };

        return (
            <div className={cx("relative rounded-2xl overflow-hidden bg-white shadow-[0_8px_28px_rgba(0,0,0,.14)] ring-1 ring-black/5 w-full", className)}
                style={{ cursor: 'pointer' }}
                onClick={handleCardClick}
            >
                <div className="relative">
                    <div className="w-full h-[320px] bg-neutral-100">
                        {img && !imgError && (
                            <img
                                src={img}
                                alt={r.name}
                                className="w-full h-full object-cover"
                                loading="lazy"
                                onError={onErr}
                            />
                        )}
                        {imgError && (
                            <div className="absolute inset-0 flex items-center justify-center bg-black/40 text-white text-sm font-bold">
                                圖片載入失敗
                            </div>
                        )}
                    </div>
                    {/* 右上角按鈕群 */}
                    <div className="absolute right-3 top-3 flex gap-2 z-10">
                        <button
                            type="button"
                            onPointerDown={e => { e.preventDefault(); e.stopPropagation(); }}
                            onClick={e => { e.preventDefault(); e.stopPropagation(); onTicket?.(r); }}
                            className="rounded-full bg-white w-10 h-10 grid place-items-center shadow ring-1 ring-black/10 hover:scale-105 transition select-none"
                            title="買餐券"
                        >
                            <img src={ICON.ticket} alt="ticket" className="w-5 h-5 pointer-events-none select-none" />
                        </button>
                        <button
                            type="button"
                            onPointerDown={e => { e.preventDefault(); e.stopPropagation(); }}
                            onClick={e => { e.preventDefault(); e.stopPropagation(); onFav?.(r); }}
                            className="rounded-full bg-white w-10 h-10 grid place-items-center shadow ring-1 ring-black/10 hover:scale-105 transition select-none"
                            title={isFav ? "取消收藏" : "加入收藏"}
                        >
                            <svg
                                viewBox="0 0 24 24"
                                className={cx(
                                    "w-5 h-5 pointer-events-none select-none",
                                    isFav
                                        ? "fill-rose-500"
                                        : "fill-transparent stroke-rose-500 stroke-[1.8]"
                                )}
                            >
                                <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 6 3.99 4 6.5 4c1.74 0 3.41 1.01 4.22 2.53C11.09 5.01 12.76 4 14.5 4 17.01 4 19 6 19 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                            </svg>
                        </button>
                    </div>
                    <Stars star={r.star} isBib={r.is_bib} />
                </div>
                {/* 文字區塊，與 allrestaurant.jsx 相同 */}
                <div className="p-4">
                    <div className="flex flex-col">
                        <div className="font-semibold text-[18px] leading-tight line-clamp-2 text-gray-900">
                            {r.name}
                        </div>
                        <div className="text-xs text-gray-600 mt-1">
                            {/* 依經緯度顯示城市（英文） */}
                            {cityName}
                        </div>
                        <div className="text-xs text-gray-600">
                            {/* 顯示菜系，優先 cuisine_type，否則 category，皆無則空字串 */}
                            {r.cuisine_type || r.cuisine || ""}
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    useEffect(() => {
        fetchProfile();
        // setEditMode(true); // 進入頁面時直接進入編輯模式（移除這行）
        setFormError('');
    }, []);

    const fetchProfile = async () => {
        try {
            const response = await fetch('http://localhost/cartelice/cartelice/api/public/auth.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: new URLSearchParams({ action: 'profile', email: sessionStorage.getItem('userEmail') }),
                credentials: 'include'
            });

            if (!response.ok) throw new Error(`HTTP error ${response.status}`);

            const data = await response.json();
            // console.log('fetchProfile 回傳', data);
            if (data.status === 1) {
                // 新增：將 user_id 寫入 localStorage
                if (data.user_id) {
                    localStorage.setItem('user_id', String(data.user_id));
                }
                setProfile(data);
                setForm(f => ({
                    ...f,
                    username: data.username || '',
                    tel: data.tel || '',
                    password: '',
                    confirmPassword: '',
                    photo: null,
                    photoPreview: data.photo_data ? `data:image/jpeg;base64,${data.photo_data}` : null,
                }));
            } else {
                setErrorMsg(data.message || '取得會員資料失敗');
            }
        } catch (err) {
            console.error('取得會員資料失敗', err);
            setErrorMsg('無法連接到後端');
        } finally {
            setLoading(false);
        }
    };

    // 密碼驗證狀態
    const [showPwdPrompt, setShowPwdPrompt] = useState(false);
    const [pwdForEdit, setPwdForEdit] = useState('');
    const [pwdError, setPwdError] = useState('');

    // 驗證密碼後才能編輯
    const handleEditClick = () => {
        setShowPwdPrompt(true);
        setPwdForEdit('');
        setPwdError('');
    };

    const handlePwdCheck = async () => {
        setPwdError('');
        if (!pwdForEdit) {
            setPwdError('請輸入密碼');
            return;
        }
        try {
            const res = await fetch('http://localhost/cartelice/cartelice/api/public/auth.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: new URLSearchParams({ action: 'login', email: profile.email, password: pwdForEdit }),
                credentials: 'include',
            });
            const data = await res.json();
            if (data.status === 1) {
                setShowPwdPrompt(false);
                setActiveTab('profile');
                setEditMode(true);
                setFormError('');
            } else {
                setPwdError('密碼錯誤，請重試');
            }
        } catch {
            setPwdError('驗證失敗，請稍後再試');
        }
    };

    const handleInputChange = e => {
        const { name, value } = e.target;
        setForm(f => ({ ...f, [name]: value }));
    };

    const handlePhotoChange = e => {
        const file = e.target.files[0];
        if (file) {
            setForm(f => ({
                ...f,
                photo: file,
                photoPreview: URL.createObjectURL(file)
            }));
        }
    };

    // 自訂 alert 彈窗
    const customAlert = (msg, imgSrc = null) => {
        // 建立遮罩
        const overlay = document.createElement('div');
        overlay.style.position = 'fixed';
        overlay.style.top = 0;
        overlay.style.left = 0;
        overlay.style.width = '100vw';
        overlay.style.height = '100vh';
        overlay.style.background = 'rgba(0,0,0,0.3)';
        overlay.style.zIndex = 9999;
        overlay.style.display = 'flex';
        overlay.style.alignItems = 'flex-start'; // 置頂
        overlay.style.justifyContent = 'center';

        // 建立彈窗
        const box = document.createElement('div');
        box.style.background = '#6F4E37'; // 咖啡色
        box.style.color = '#fff';
        box.style.padding = '32px 40px';
        box.style.borderRadius = '5px';
        box.style.fontSize = '20px';
        box.style.boxShadow = '0 4px 24px rgba(0,0,0,0.18)';
        box.style.textAlign = 'center';
        box.style.marginTop = '60px';
        box.style.position = 'relative';

        // 右上角叉叉按鈕
        const closeBtn = document.createElement('button');
        closeBtn.innerHTML = '&times;';
        closeBtn.style.position = 'absolute';
        closeBtn.style.top = '-5px';
        closeBtn.style.right = '0px';
        closeBtn.style.background = 'transparent';
        closeBtn.style.border = 'none';
        closeBtn.style.fontSize = '35px';
        closeBtn.style.color = '#111';
        closeBtn.style.cursor = 'pointer';
        closeBtn.style.fontWeight = 'bold';
        closeBtn.style.lineHeight = '1';
        closeBtn.onclick = () => {
            document.body.removeChild(overlay);
            if (selectedTicket) setSelectedTicket(null);
        };

        // 只顯示訊息，不要覆蓋掉叉叉
        const msgDiv = document.createElement('div');
        msgDiv.innerText = msg;
        msgDiv.style.paddingTop = '10px';

        box.appendChild(closeBtn);
        box.appendChild(msgDiv);

        // 若有 imgSrc，插入圖片
        if (imgSrc) {
            const img = document.createElement('img');
            img.src = imgSrc;
            img.alt = 'QRCode';
            img.style.display = 'block';
            img.style.margin = '20px auto 0 auto';
            img.style.background = '#fff';
            img.style.padding = '12px';
            img.style.borderRadius = '8px';
            img.style.width = '220px';
            img.style.height = '220px';
            box.appendChild(img);
        }

        overlay.appendChild(box);
        document.body.appendChild(overlay);
    };

    const handleSubmit = async e => {
        e.preventDefault();
        setFormError('');
        // 驗證
        if (!form.username.trim()) {
            customAlert('請輸入用戶名');
            return;
        }
        if (!form.tel.match(/^09\d{8}$/)) {
            customAlert('請輸入正確的手機號碼');
            return;
        }
        if (form.password || form.confirmPassword) {
            if (form.password.length < 8 || form.password.length > 12) {
                customAlert('密碼長度需為8-12碼');
                return;
            }
            // 必須同時包含大寫與小寫英文字母
            if (!(/[a-z]/.test(form.password) && /[A-Z]/.test(form.password))) {
                customAlert('密碼需同時包含大寫與小寫英文字母');
                return;
            }
            if (form.password !== form.confirmPassword) {
                customAlert('兩次密碼輸入不一致');
                return;
            }
        }
        // 準備資料
        const formData = new FormData();
        formData.append('action', 'update');
        formData.append('email', profile.email);
        formData.append('username', form.username);
        formData.append('tel', form.tel);
        if (form.password) formData.append('password', form.password);
        if (form.photo) formData.append('photo', form.photo);

        try {
            const response = await fetch('http://localhost/cartelice/cartelice/api/public/auth.php', {
                method: 'POST',
                body: formData,
                credentials: 'include'
            });
            const data = await response.json();
            if (data.status === 1) {
                setEditMode(false);
                fetchProfile();
                window.location.reload();
            } else if (data.message && data.message.indexOf('您已經使用過這個密碼') !== -1) {
                setTimeout(() => customAlert('您已經使用過這個密碼'), 0);
            } else {
                setFormError(data.message || '更新資料失敗');
            }
        } catch (err) {
            setFormError('無法連接到後端');
        }
    };

    // 登出功能
    const handleLogout = () => {
        localStorage.clear();
        sessionStorage.clear();
        window.location.href = '/login'; // 或導向首頁
    };

    // 收藏清單資料抓取
    useEffect(() => {
        if (activeTab !== 'favorite') return;
        setFavLoading(true);
        setFavErr('');
        const email = sessionStorage.getItem('userEmail');
        if (!email) {
            setFavList([]);
            setFavLoading(false);
            return;
        }
        fetch('http://localhost/cartelice/cartelice/api/public/auth.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({ action: 'favorite_list', email }),
            credentials: 'include'
        })
            .then(r => r.json())
            .then(j => {
                // console.log('favorite_list 回傳:', j);
                let ids = [];
                // 支援 {data: [...]}, {items: [...]}, [...], 單純陣列
                if (Array.isArray(j)) {
                    ids = j;
                } else if (Array.isArray(j?.data)) {
                    ids = j.data;
                } else if (Array.isArray(j?.items)) {
                    ids = j.items;
                }
                // 若是物件陣列，取出 restaurant_id 或 id
                ids = ids.map(x => {
                    if (typeof x === "object" && x !== null) {
                        return x.restaurant_id ?? x.id;
                    }
                    return x;
                });
                // 過濾非數字
                ids = ids.filter(x => !!x && !isNaN(Number(x)));
                // console.log('解析後收藏 ids:', ids);
                if (!ids.length) {
                    setFavList([]);
                    setFavLoading(false);
                    return;
                }
                // console.log('即將查詢餐廳 ids:', ids.join(','));
                fetch(`http://localhost/cartelice/cartelice/api/public/restaurants.php?ids=${ids.join(',')}`)
                    .then(r2 => r2.json())
                    .then(j2 => {
                        // console.log('餐廳查詢結果:', j2);
                        let arr = Array.isArray(j2.items) ? j2.items : Array.isArray(j2) ? j2 : [];
                        arr = arr.map(o => {
                            const rid = Number(o.restaurant_id ?? o.id ?? 0);
                            return rid ? { ...o, restaurant_id: rid } : o;
                        });
                        setFavList(arr);
                        setFavLoading(false);
                    })
                    .catch(() => {
                        setFavList([]);
                        setFavLoading(false);
                        setFavErr('取得餐廳資料失敗');
                    });
            })
            .catch(() => {
                setFavList([]);
                setFavLoading(false);
                setFavErr('取得收藏失敗');
            });
    }, [activeTab]);

    // 收藏搜尋與篩選
    const filteredFavList = useMemo(() => {
        let arr = favList;
        if (favSearch.trim()) {
            arr = arr.filter(r =>
                (r.name || '').includes(favSearch.trim()) ||
                (r.city || '').includes(favSearch.trim()) ||
                (r.cuisine || '').includes(favSearch.trim())
            );
        }
        if (favHot) {
            arr = [...arr].sort((a, b) => (+b.views || 0) - (+a.views || 0));
        }
        // 獎項 OR
        const wantStars = [];
        if (favAward.star3) wantStars.push(3);
        if (favAward.star2) wantStars.push(2);
        if (favAward.star1) wantStars.push(1);
        const wantBib = favAward.bib;
        if (wantStars.length || wantBib) {
            arr = arr.filter(r => {
                const s = +r.star || 0;
                const hasBib = +r.is_bib || (s === 0 ? 1 : 0);
                const starOk = wantStars.includes(s);
                const bibOk = wantBib && hasBib;
                return starOk || bibOk;
            });
        }
        // 菜系
        const cuisines = Object.entries(favCuisine).filter(([, v]) => v).map(([k]) => k);
        if (cuisines.length) arr = arr.filter(r => cuisines.includes(r.cuisine));
        // 地區
        const cities = Object.entries(favRegion).filter(([, v]) => v).map(([k]) => k);
        if (cities.length) arr = arr.filter(r => cities.includes(r.city));
        return arr;
    }, [favList, favSearch, favHot, favAward, favCuisine, favRegion]);

    // 取消收藏
    const handleFavToggle = async (rec) => {
        const id = Number(rec?.restaurant_id ?? rec?.id ?? 0);
        if (!id) return;
        // 樂觀更新
        setFavList(list => list.filter(r => Number(r.restaurant_id ?? r.id) !== id));
        try {
            const res = await fetch("http://localhost/cartelice/cartelice/api/public/favorite.php", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({
                    user_id: getUserId(),
                    restaurant_id: id,
                    action: "toggle",
                }),
            });
            const data = await res.json();
            // console.log('取消收藏回傳', data);
        } catch { }
    };

    // 新增：下拉選單相關狀態
    const [showAwardMenu, setShowAwardMenu] = useState(false);
    const [showCuisineMenu, setShowCuisineMenu] = useState(false);
    const [showRegionMenu, setShowRegionMenu] = useState(false);

    // 新增：小螢幕下篩選列顯示控制
    const [showFavFilters, setShowFavFilters] = useState(false);

    // 點擊其他地方時自動關閉下拉
    useEffect(() => {
        function closeMenus(e) {
            if (!e.target.closest('.relative')) {
                setShowAwardMenu(false);
                setShowCuisineMenu(false);
                setShowRegionMenu(false);
            }
        }
        if (showAwardMenu || showCuisineMenu || showRegionMenu) {
            document.addEventListener('mousedown', closeMenus);
            return () => document.removeEventListener('mousedown', closeMenus);
        }
    }, [showAwardMenu, showCuisineMenu, showRegionMenu]);

    // 取得餐券資料
    useEffect(() => {
        if (activeTab !== 'coupon' && activeTab !== 'achievement') return;
        setTicketLoading(true);
        setTicketErr('');
        setTickets([]);
        const user_id = getUserId();
        if (!user_id) {
            setTicketLoading(false);
            setTickets([]);
            return;
        }
        fetch('http://localhost/cartelice/cartelice/api/public/auth.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({ action: 'tickets_list', user_id }),
            credentials: 'include'
        })
            .then(async r => {
                const rawText = await r.clone().text();
                // console.log('[餐券API原始回應]', rawText);

                let j;
                try {
                    j = JSON.parse(rawText);
                } catch (e) {
                    setTicketErr(
                        '無法取得餐券資料，請提供錯誤碼：-1\n' +
                        'API: http://localhost/cartelice/cartelice/api/public/auth.php\n' +
                        `action: tickets_list, user_id: ${getUserId()}\n` +
                        `Raw: ${rawText}`
                    );
                    setTicketLoading(false);
                    return;
                }
                // 檢查碼：console.log 回傳資料（加強顯示）
                // console.log('[餐券API回傳]', j, 'typeof:', typeof j, 'Array.isArray:', Array.isArray(j));
                if (j && typeof j === 'object' && j.items !== undefined) {
                    // console.log('[餐券API回傳] items:', j.items, 'Array.isArray:', Array.isArray(j.items));
                }

                // 修正：更寬鬆地處理 tickets 結構，確保只要有資料就顯示
                let ticketArr = [];
                if (Array.isArray(j)) {
                    ticketArr = j;
                } else if (Array.isArray(j?.items)) {
                    ticketArr = j.items;
                } else if (j?.items && typeof j.items === 'object') {
                    ticketArr = [j.items];
                } else if (j && typeof j === 'object' && Object.keys(j).length > 0) {
                    ticketArr = [j];
                }

                // 取得所有餐廳ID
                const restaurantIds = Array.from(
                    new Set(ticketArr.map(t => t.restaurant_id).filter(Boolean))
                );
                if (restaurantIds.length === 0) {
                    setTickets(ticketArr);
                    setTicketLoading(false);
                    return;
                }
                // 查詢所有餐廳名稱與星級
                fetch(`http://localhost/cartelice/cartelice/api/public/restaurants.php?ids=${restaurantIds.join(',')}`)
                    .then(r2 => r2.json())
                    .then(j2 => {
                        // 支援 {items: [...]}, [...] 結構
                        let restArr = Array.isArray(j2.items) ? j2.items : Array.isArray(j2) ? j2 : [];
                        // 建立 id->name/star 對照表
                        const idInfoMap = {};
                        restArr.forEach(r => {
                            idInfoMap[r.restaurant_id || r.id] = {
                                name: r.name,
                                star: r.star
                            };
                        });
                        // 將名稱與星級合併到票券資料，並確保 used 欄位為布林值
                        const merged = ticketArr.map(t => ({
                            ...t,
                            restaurant_name: idInfoMap[t.restaurant_id]?.name || `餐廳ID:${t.restaurant_id || ''}`,
                            restaurant_star: idInfoMap[t.restaurant_id]?.star || 0,
                            used: t.used === 1 || t.used === '1' || t.used === true || t.used === 'true'
                        }));
                        setTickets(merged);
                        setTicketLoading(false);
                    })
                    .catch(() => {
                        // 查詢失敗時仍顯示原始資料
                        setTickets(ticketArr);
                        setTicketLoading(false);
                    });
            })
            .catch(e => {
                setTicketErr('無法取得餐券資料，請提供錯誤碼：-1');
                setTicketLoading(false);
            });
    }, [activeTab]);

    // 餐券卡片元件
    function TicketCard({ ticket }) {
        const restName = ticket.restaurant_name || `餐廳ID:${ticket.restaurant_id || ''}`;
        const starCount = Number(ticket.restaurant_star || 0);
        let expireText = '';
        if (ticket.purchased_at) {
            const d = new Date(ticket.purchased_at);
            d.setFullYear(d.getFullYear() + 1);
            d.setDate(d.getDate() - 1);
            expireText = `使用期限：${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
        }

        // 點擊卡片顯示詳情
        const handleClick = () => {
            if (!ticket.used) setSelectedTicket(ticket);
        };
        return (
            <div
                className="w-full p-10 flex flex-col justify-between min-h-[300px] relative text-white"
                style={{
                    backgroundImage: 'url("/icons/ticketbg.svg")',
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                    backgroundRepeat: 'no-repeat',
                    cursor: ticket.used ? 'not-allowed' : 'pointer',
                    opacity: ticket.used ? 0.7 : 1
                }}
                onClick={handleClick}
            >
                {/* 右上角已使用圖章 */}
                {ticket.used && (
                    <img
                        src="/icons/used_stamp.svg"
                        alt="已使用圖章"
                        className="absolute right-[-20px] 580:right-[-30px] top-[-30px] 580:top-[-50px] w-36 h-36 580:w-48 580:h-48 z-20 pointer-events-none select-none"
                        style={{ filter: 'drop-shadow(0 2px 8px rgba(0,0,0,0.18))' }}
                    />
                )}
                {/* 星級顯示區塊 */}
                <div className="flex items-center gap-1 mb-2">
                    {[...Array(starCount)].map((_, i) => (
                        <img
                            key={i}
                            src="/icons/star.svg"
                            alt="star"
                            className="w-5 h-5 580:w-7 580:h-7"
                            style={{ display: 'inline-block', verticalAlign: 'middle' }}
                        />
                    ))}
                </div>
                <div className="flex flex-col gap-2">
                    <div className="text-h6 580:text-3xl font-bold mb-2">{restName}</div>
                    <div className="text-h6 580:text-2xl font-semibold mb-1">
                        <span>{Number(ticket.discount_applied || ticket.price || 0).toLocaleString()}元餐券</span>
                    </div>
                    {/* 移除購買時間顯示 */}
                </div>
                <div className="flex justify-between items-end mt-6 text-xs 580:text-[15px]">
                    <span>序號　{ticket.serial ?? ticket.ticket_id}</span>
                    <span>一次限使用一張</span>
                </div>
                {expireText && (
                    <div className="text-p 580:text-xs text-white/80 mt-0 580:mt-1 mb-1 580:mb-2">{expireText}</div>
                )}
                <div className="flex justify-between items-end mt-1 580:mt-2 text-p 580:text-xs">
                    <span></span>
                    <span>票券QRCode掃描過即視為已使用，請謹慎使用</span>
                </div>
                {/* 可加上已使用標記 */}

            </div>
        );
    }

    // 餐券詳情元件
    function TicketDetail({ ticket, onBack }) {
        const restName = ticket.restaurant_name || `餐廳ID:${ticket.restaurant_id || ''}`;
        const amount = Number(ticket.discount_applied || ticket.price || 0).toLocaleString();
        // 新增：兌換按鈕點擊顯示 QRCode 並標記已兌換
        const handleShowQR = async () => {
            const ticketId = ticket.ticket_id;
            if (!ticketId) {
                customAlert('找不到票券序號，無法產生 QRCode');
                return;
            }
            try {
                const qrDataUrl = await QRCode.toDataURL(String(ticketId), { color: { light: "#0000" } });
                customAlert('QRCode掃描後即視為已使用，請確認後再使用', qrDataUrl);
                // 產生 MySQL datetime 格式
                const now = new Date();
                const pad = n => n.toString().padStart(2, '0');
                const usedAt = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
                fetch('http://localhost/cartelice/cartelice/api/public/auth.php', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                    body: new URLSearchParams({ action: 'redeem_ticket', serial: ticketId, used_at: usedAt }),
                    credentials: 'include',
                })
                    .then(r => r.json())
                    .then(async j => {
                        if (j.status === 1) {
                            setTickets(tks => tks.map(t =>
                                t.ticket_id === ticketId ? { ...t, used: true, used_at: usedAt } : t
                            ));
                            // 兌換成功後加分
                            const user_id = getUserId();
                            let addPoint = 0;
                            if (Number(ticket.restaurant_star) === 3) addPoint = 500;
                            else if (Number(ticket.restaurant_star) === 2) addPoint = 200;
                            else if (Number(ticket.restaurant_star) === 1) addPoint = 100;
                            else if (ticket.is_bib) addPoint = 10;
                            // 先加星級/任務分
                            if (addPoint > 0 && user_id) {
                                await fetch('http://localhost/cartelice/cartelice/api/public/auth.php', {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                                    body: new URLSearchParams({ action: 'add_points', user_id, points: addPoint }),
                                    credentials: 'include',
                                });
                            }
                            // 再加餐券原始金額分
                            const pricePoint = Number(ticket.price) || 0;
                            if (pricePoint > 0 && user_id) {
                                await fetch('http://localhost/cartelice/cartelice/api/public/auth.php', {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                                    body: new URLSearchParams({ action: 'add_points', user_id, points: pricePoint }),
                                    credentials: 'include',
                                });
                            }

                            // === 新增：5顆星加分判斷（僅在兌換時觸發） ===
                            // 取得最新 tickets 狀態
                            let starCount = 0;
                            let alreadyReset = starMissionReset * 5;
                            let nextTickets = [];
                            setTickets(prev => {
                                nextTickets = prev.map(t =>
                                    t.ticket_id === ticketId ? { ...t, used: true, used_at: usedAt } : t
                                );
                                return nextTickets;
                            });
                            // 等 setTickets 完成後再計算
                            setTimeout(() => {
                                if (!nextTickets.length) nextTickets = tickets;
                                nextTickets.forEach(t => {
                                    if (t.used && t.restaurant_star) {
                                        const s = Number(t.restaurant_star);
                                        if (!isNaN(s) && s > 0) starCount += s;
                                    }
                                });
                                if (starCount - alreadyReset >= 5 && !starMissionLock) {
                                    setStarMissionLock(true);
                                    if (user_id) {
                                        fetch('http://localhost/cartelice/cartelice/api/public/auth.php', {
                                            method: 'POST',
                                            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                                            body: new URLSearchParams({ action: 'add_points', user_id, points: 500 }),
                                            credentials: 'include',
                                        }).then(() => {
                                            setStarMissionReset(r => r + 1);
                                            setStarMissionLock(false);
                                            fetchProfile();
                                        });
                                    }
                                }
                            }, 100); // 等 setTickets 完成

                            fetchProfile(); // 立即刷新會員資料
                        } else {
                            customAlert(j.message || '兌換失敗');
                        }
                    })
                    .catch(() => {
                        customAlert('兌換失敗，請稍後再試');
                    });
            } catch (e) {
                customAlert('產生 QRCode 失敗');
            }
        };
        return (
            <div className="w-[700px] max-w-full bg-white/50 text-[#222] rounded-xl shadow-2xl px-5 py-8 580:p-10 flex flex-col relative">
                <button
                    className="absolute top-3 580:top-5 right-5 580:right-8 text-gray-500 hover:text-[#b14d3c] text-2xl font-bold"
                    onClick={onBack}
                    title="返回"
                    type="button"
                >×</button>
                <h3 className="text-lg 580:text-2xl font-bold mb-6 text-center text-[#b14d3c] tracking-wider">線上餐券使用規則</h3>
                <div className="text-xs 580:text-base leading-relaxed whitespace-pre-line">
                    {`適用餐廳：${restName}
面額：新台幣 ${amount} 元
兌換方式：QR Code 掃描

兌換流程
請於 ${restName} 用餐結帳時，開啟本平台的餐券頁面，出示 QR Code 供店員掃描。
掃描成功後即完成使用，系統會自動註銷該餐券，不可再次使用。

使用範圍與限制
本券僅限 ${restName} 消費餐飲使用，不得轉用至其他餐廳。
面額 ${amount} 元，一次性抵用，不找零、不補差額。
不可與其他優惠或折扣並用（除非餐廳另有公告）。
不得兌換現金、轉讓或轉售。

有效期限
自發放日起 12 個月 內有效，逾期自動失效，恕不延期或退款。

安全提醒
餐券 QR Code 為唯一兌換憑證，請勿截圖、轉傳或提供給他人。
如餐券遭他人掃描使用，本平台與餐廳恕不負責，也不予補發。

其他
餐廳與平台有權核對使用者身份，以防止詐騙或濫用行為。
發現偽造、變造、複製或非法取得餐券之情形，將立即作廢並依法追究。
使用規則如有變動，以平台公告為準。`}
                </div>
                <div className='flex justify-center'>
                    <button
                        className="mt-10 w-16 flex items-center justify-center  py-2 580:py-3 btn-classic"
                        type="button"
                        onClick={handleShowQR}
                    >
                        兌換
                    </button>
                </div>
            </div>
        );
    }

    const [starMissionReset, setStarMissionReset] = useState(0);
    const [starMissionLock, setStarMissionLock] = useState(false); // 防止重複加分

    // 動態計算已兌換星星數
    const usedStarCount = useMemo(() => {
        let count = 0;
        if (Array.isArray(tickets)) {
            tickets.forEach(t => {
                if (t.used && t.restaurant_star) {
                    const s = Number(t.restaurant_star);
                    if (!isNaN(s) && s > 0) count += s;
                }
            });
        }
        return count;
    }, [tickets]);

    if (loading) return <div>讀取中...</div>;

    return (
        <div className='flex flex-col bg-[url(/backgrounds/member_bg.png)] bg-cover bg-center min-h-screen w-full items-center pt-14'>
            {/* 密碼驗證彈窗全局顯示 */}
            {showPwdPrompt && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
                    <div className="bg-white rounded-xl shadow-lg p-8 min-w-[320px] flex flex-col items-center">
                        <div className="text-lg font-bold text-[#b14d3c] mb-4">請輸入密碼以驗證身份</div>
                        <input
                            type="password"
                            className="border rounded px-4 py-2 mb-2 w-full text-gray-900"
                            placeholder="請輸入密碼"
                            value={pwdForEdit}
                            onChange={e => setPwdForEdit(e.target.value)}
                            onKeyDown={e => { if (e.key === 'Enter') handlePwdCheck(); }}
                            autoFocus
                        />
                        {pwdError && <div className="text-red-500 text-sm mb-2">{pwdError}</div>}
                        <div className="flex gap-4 mt-2">
                            <button
                                className="bg-[#b14d3c] text-white px-6 py-2 rounded-lg font-bold"
                                onClick={handlePwdCheck}
                            >確認</button>
                            <button
                                className="bg-gray-300 text-gray-700 px-6 py-2 rounded-lg font-bold"
                                onClick={() => setShowPwdPrompt(false)}
                            >取消</button>
                        </div>
                    </div>
                </div>
            )}
            <div>
                <h2 className='text-h6 580:text-2xl font-bold mb-4 tracking-widest text-white'>會員專區</h2>
            </div>
            <div className='w-[1200px] max-w-[95vw] flex flex-col 980:flex-row rounded-radius_10 '>
                {/* 左側選單 */}
                <div
                    className='w-full 980:w-[220px] flex flex-row 980:flex-col relative border-r-0 pt-0 980:pt-12 justify-start 980:justify-start 980:items-center 980:border-r-0 z-10'
                >
                    {/* 小螢幕下 ul+橫線包一層 flex-col，確保橫線在下方 */}
                    <div className="flex flex-col w-full">
                        <ul
                            className='flex flex-row 980:flex-col justify-center items-center w-full text-xs 980:text-lg font-medium text-white 980:w-full'
                        >
                            <li
                                className={
                                    'flex justify-center items-center cursor-pointer text-white h-[50px] px-2 sm:px-4 text-xs sm:text-lg' +
                                    (editMode && activeTab === 'profile' ? ' font-bold' : '') +
                                    (activeTab === 'profile' ? ' bg-white/10 980:bg-white/10 border-transparent 980:w-full' : ' border-transparent 980:w-full')
                                }
                                style={{ textAlign: 'center' }}
                                onClick={handleEditClick}
                            >
                                修改會員資料
                            </li>
                            <li
                                className={
                                    'flex justify-center items-center cursor-pointer text-white h-[50px] px-2 sm:px-4 text-xs sm:text-lg' +
                                    (activeTab === 'favorite' ? ' font-bold bg-white/10 980:bg-white/10 border-transparent 980:w-full' : ' border-transparent 980:w-full')
                                }
                                style={{ textAlign: 'center' }}
                                onClick={() => { setEditMode(false); setActiveTab('favorite'); setFormError(''); }}
                            >
                                我的收藏
                            </li>
                            <li
                                className={
                                    'flex justify-center items-center cursor-pointer text-white h-[50px] px-2 sm:px-4 text-xs sm:text-lg' +
                                    (activeTab === 'coupon' ? ' font-bold bg-white/10 980:bg-white/10 border-transparent 980:w-full' : ' border-transparent 980:w-full')
                                }
                                style={{ textAlign: 'center' }}
                                onClick={() => { setEditMode(false); setActiveTab('coupon'); setFormError(''); }}
                            >
                                我的餐券
                            </li>
                            <li
                                className={
                                    'flex justify-center items-center cursor-pointer text-white h-[50px] px-2 sm:px-4 text-xs sm:text-lg' +
                                    (activeTab === 'achievement' ? ' font-bold bg-white/10 980:bg-white/10 border-transparent 980:w-full' : ' border-transparent 980:w-full')
                                }
                                style={{ textAlign: 'center' }}
                                onClick={() => { setEditMode(false); setActiveTab('achievement'); setFormError(''); }}
                            >
                                摘星成就
                            </li>
                        </ul>
                        {/* 橫向排列時下方橫線，移到 ul 之後 */}
                        <div
                            className="block 980:hidden w-full h-px"
                            style={{
                                background: 'rgba(255,255,255,0.3)',
                                marginTop: 0,
                                width: '70%',
                                marginLeft: 'auto',
                                marginRight: 'auto'
                            }}
                        ></div>
                    </div>
                    {/* 右側短線條 */}
                    <div
                        className="hidden 980:block absolute"
                        style={{
                            top: '50px',
                            right: 0,
                            height: '190px',
                            width: '1px',
                            background: 'rgba(255,255,255,0.3)'
                        }}
                    ></div>
                </div>
                {/* 右側內容區塊 */}
                <div
                    className='flex-1 flex flex-col items-center px-2 sm:px-10 py-6 sm:py-12 text-white'
                >
                    {activeTab === 'profile' && (
                        <>
                            {editMode ? (
                                <form className='flex flex-col items-center gap-4 w-full max-w-[400px] text-white' onSubmit={handleSubmit}>
                                    {/* 頭像 */}
                                    <div className='flex flex-col items-center gap-2'>
                                        <div className='relative'>
                                            {form.photoPreview ? (
                                                <img
                                                    src={form.photoPreview}
                                                    alt="會員大頭照"
                                                    className='w-[90px] h-[90px] rounded-full object-cover border-4 border-white shadow-md'
                                                />
                                            ) : (
                                                <div className='w-[90px] h-[90px] rounded-full bg-white/80 flex items-center justify-center text-gray-400 text-5xl border-4 border-white shadow-md'>
                                                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-14 h-14">
                                                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 7.5a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.5 19.5a7.5 7.5 0 1115 0v.75a.75.75 0 01-.75.75h-13.5a.75.75 0 01-.75-.75v-.75z" />
                                                    </svg>
                                                </div>
                                            )}
                                            <input
                                                type="file"
                                                accept="image/*"
                                                className="hidden"
                                                ref={fileInputRef}
                                                onChange={handlePhotoChange}
                                            />
                                        </div>
                                        <button
                                            type="button"
                                            className="bg-[#D32F2F] text-white px-6 py-1 rounded-full font-semibold text-base mt-1"
                                            onClick={() => fileInputRef.current && fileInputRef.current.click()}
                                        >
                                            上傳照片
                                        </button>
                                    </div>

                                    {/* Email */}
                                    <div className='w-full flex flex-col'>
                                        <label className='text-white mb-1 text-xs 580:text-sm'>Email(帳號)</label>
                                        <input
                                            type="text"
                                            className='rounded-lg px-4 py-2 bg-white/90 text-gray-500 font-mono'
                                            value={profile.email}
                                            readOnly
                                        />
                                    </div>

                                    {/* 用戶名 */}
                                    <div className='w-full flex flex-col'>
                                        <label className='text-white mb-1 text-xs 580:text-sm'>用戶名</label>
                                        <input
                                            type="text"
                                            name="username"
                                            className='rounded-lg px-4 py-2 bg-white/90 text-gray-900'
                                            value={form.username}
                                            onChange={handleInputChange}
                                            maxLength={20}
                                        />
                                    </div>

                                    {/* 手機號碼 */}
                                    <div className='w-full flex flex-col'>
                                        <label className='text-white mb-1 text-xs 580:text-sm'>手機號碼</label>
                                        <input
                                            type="text"
                                            name="tel"
                                            className='rounded-lg px-4 py-2 bg-white/90 text-gray-900'
                                            value={form.tel}
                                            onChange={handleInputChange}
                                            maxLength={10}
                                        />
                                    </div>

                                    {/* 新密碼 */}
                                    <div className='w-full flex flex-col'>
                                        <label className='text-white mb-1 text-xs 580:text-sm'>新密碼</label>
                                        <div className='relative'>
                                            <input
                                                type={showPassword ? "text" : "password"}
                                                name="password"
                                                className='rounded-lg px-4 py-2 bg-white/90 text-gray-900 w-full pr-10'
                                                placeholder="請填寫大小寫英數字8~12碼"
                                                value={form.password}
                                                onChange={handleInputChange}
                                                maxLength={12}
                                                autoComplete="new-password"
                                            />
                                            <span
                                                className='absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-gray-500'
                                                onClick={() => setShowPassword(v => !v)}
                                            >
                                                {showPassword ? (
                                                    <EyeIcon className="w-5 h-5" />
                                                ) : (
                                                    <EyeSlashIcon className="w-5 h-5" />
                                                )}
                                            </span>
                                        </div>
                                    </div>

                                    {/* 確認密碼 */}
                                    <div className='w-full flex flex-col'>
                                        <label className='text-white mb-1 text-xs 580:text-sm'>確認密碼</label>
                                        <div className='relative'>
                                            <input
                                                type={showConfirm ? "text" : "password"}
                                                name="confirmPassword"
                                                className='rounded-lg px-4 py-2 bg-white/90 text-gray-900 w-full pr-10'
                                                placeholder="請與上方相同密碼"
                                                value={form.confirmPassword}
                                                onChange={handleInputChange}
                                                maxLength={12}
                                                autoComplete="new-password"
                                            />
                                            <span
                                                className='absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-gray-500'
                                                onClick={() => setShowConfirm(v => !v)}
                                            >
                                                {showConfirm ? (
                                                    <EyeIcon className="w-5 h-5" />
                                                ) : (
                                                    <EyeSlashIcon className="w-5 h-5" />
                                                )}
                                            </span>
                                        </div>
                                    </div>

                                    {/* 錯誤訊息 */}
                                    {formError && <div className="text-red-400 text-xs 580:text-sm">{formError}</div>}

                                    {/* 送出按鈕 */}
                                    <button
                                        type="submit"
                                        className="w-full bg-[#D32F2F] text-white rounded-lg py-2 mt-2 font-bold text-lg tracking-wider"
                                    >
                                        確認編輯
                                    </button>
                                </form>
                            ) : profile ? (
                                <div className='flex flex-col items-center gap-4 w-full text-white'>
                                    <div className='mb-2 flex flex-col items-center gap-2'>
                                        {profile.photo_data ? (
                                            <img src={`data:image/jpeg;base64,${profile.photo_data}`} alt="會員大頭照" className='w-[90px] h-[90px] rounded-full object-cover border-4 border-white shadow-md' />

                                        ) : (
                                            <div className='w-[90px] h-[90px] rounded-full bg-white/80 flex items-center justify-center text-gray-400 text-5xl border-4 border-white shadow-md'>
                                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-14 h-14">
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 7.5a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.5 19.5a7.5 7.5 0 1115 0v.75a.75.75 0 01-.75.75h-13.5a.75.75 0 01-.75-.75v-.75z" />
                                                </svg>
                                            </div>
                                        )}
                                        <div className='flex gap-2 notranslate'>
                                            <span>{profile.username}</span>
                                        </div>
                                    </div>

                                    {/* 會員資訊 */}
                                    <div className='flex flex-col gap-2 text-xs 580:text-base text-white'>
                                        <div className='flex gap-2'>
                                            <span className='min-w-fit whitespace-nowrap'>Email</span>
                                            <span>{profile.email}</span>
                                        </div>
                                        <div className='flex gap-2'>
                                            <span className='min-w-fit whitespace-nowrap'>生日</span>
                                            <span>{profile.birthday}</span>
                                        </div>
                                        <div className='flex gap-2'>
                                            <span className='min-w-fit whitespace-nowrap'>手機號碼</span>
                                            <span>{profile.tel}</span>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <p className='text-red-500'>{errorMsg}</p>
                            )}
                        </>
                    )}
                    {activeTab === 'achievement' && (
                        <div className="w-full flex flex-col items-center">
                            {/* 等級區塊 */}
                            <div className="flex items-center w-full max-w-[600px] mb-8">
                                <div className="flex flex-col items-center mr-6">
                                    {/* 會員等級顯示 */}
                                    <div className="mt-2 text-h7 580:text-lg font-bold">
                                        {(() => {
                                            const level = profile?.vip_level ?? 0;
                                            if (level === 0) return '木盤';
                                            if (level === 1) return '木盤';
                                            if (level === 2) return '銅盤';
                                            if (level === 3) return '銀盤';
                                            if (level === 4) return '金盤';
                                            if (level === 5) return '白金盤';
                                            if (level === 6) return '鑽石盤';
                                        })()}
                                    </div>
                                    <div className="w-14 h-14 580:w-16 580:h-16 rounded-full bg-[#e5d3b3] flex items-center justify-center border-4 border-white shadow-md">
                                        {(() => {
                                            const level = profile?.vip_level ?? 0;
                                            const icons = [
                                                '/icons/wp.svg',
                                                '/icons/wp.svg',
                                                '/icons/bp.svg',
                                                '/icons/sp.svg',
                                                '/icons/gp.svg',
                                                '/icons/wgp.svg',
                                                '/icons/diamond.svg',
                                            ];
                                            const altText = ['木盤', '木盤', '銅盤', '銀盤', '金盤', '白金盤', '鑽石盤'];
                                            return <img src={icons[level] || icons[0]} alt={altText[level] || '木盤'} className="w-14 h-14" />;
                                        })()}
                                    </div>
                                </div>
                                <div className="flex-1">
                                    <div className="flex justify-between items-center mb-1">
                                        <div className="text-xs text-white/70">
                                            Lv. {profile?.vip_level ?? 0}
                                        </div>
                                        {/* 分數顯示 */}
                                        <span className="text-white/80 text-h8 580:text-sm">
                                            {(() => {
                                                // 以 profile.points 作為會員分數
                                                const score = profile?.points ?? 0;
                                                const level = profile?.vip_level ?? 0;
                                                const nextLevel = Math.min(level + 1, levelScore.length - 1);
                                                const nextLevelScore = levelScore[nextLevel];
                                                if (nextLevelScore) {
                                                    return `${score}/${nextLevelScore}`;
                                                } else {
                                                    return `${score}`;
                                                }
                                            })()}
                                        </span>
                                    </div>
                                    <div className="w-full h-3 580:h-4 bg-white/20 rounded-full overflow-hidden">
                                        {(() => {
                                            const score = profile?.points ?? 0;
                                            const level = profile?.vip_level ?? 0;
                                            const prevLevelScore = levelScore[level] ?? 0;
                                            const nextLevel = Math.min(level + 1, levelScore.length - 1);
                                            const nextLevelScore = levelScore[nextLevel];
                                            let percent = 100;
                                            if (nextLevelScore && nextLevelScore > prevLevelScore) {
                                                percent = Math.min(
                                                    100,
                                                    ((score - prevLevelScore) / (nextLevelScore - prevLevelScore)) * 100
                                                );
                                                percent = percent < 0 ? 0 : percent;
                                            }
                                            //  console.log({
                                            //   score,
                                            //   level,
                                            //   prevLevelScore,
                                            //   nextLevelScore,
                                            //   percent
                                            //  });

                                            return (
                                                <div
                                                    className="h-3 580:h-4 bg-[#b14d3c] rounded-full transition-all duration-500"
                                                    style={{ width: `${percent}%` }}
                                                ></div>
                                            );
                                        })()}
                                    </div>
                                </div>
                            </div>
                            {/* 限時任務 */}
                            <div className="w-full max-w-[600px] mb-4">
                                <div className="text-h7 580:text-lg font-bold mb-2">限時任務</div>
                                <div className="flex items-center justify-between bg-white/10 rounded-lg px-2 580:px-6 py-3 mb-2">
                                    <div className="flex items-center gap-2 ">
                                        <span><img src="public/icons/head.svg" /></span>
                                        <span className="text-white/80 text-h7 580:text-lg w-full">一週內使用餐券於1間米其林指南必比登推薦的台灣菜餐廳</span>
                                    </div>
                                    <span className="text-[#f6c177] ml-2 580:ml-4 min-w-fit font-bold text-h7 580:text-lg">+10分</span>
                                </div>
                            </div>
                            {/* 一般任務 */}
                            <div className="w-full max-w-[600px]">
                                <div className="text-h7 580:text-lg font-bold mb-2">一般任務</div>
                                <div className="flex items-center justify-between bg-white/10 rounded-lg px-2 580:px-6 py-3 mb-2">
                                    <span className="text-[#f6c177] text-lg 580:text-xl mr-0 580:mr-2">⭐</span>
                                    <span className="flex flex-1 text-white/90 text-h7 580:text-lg">總共蒐集5顆米其林星星
                                        {/* 動態顯示星星圖示 */}
                                        {(() => {
                                            // 只顯示餘數顆亮起
                                            let remain = usedStarCount % 5;
                                            const stars = [];
                                            for (let i = 0; i < 5; i++) {
                                                stars.push(
                                                    <img
                                                        key={i}
                                                        className='ms-2'
                                                        src={i < remain ? "/public/icons/starpin.svg" : "/public/icons/starnopin.svg"}
                                                        alt={i < remain ? "已兌換星星" : "未兌換星星"}
                                                    />
                                                );
                                            }
                                            return stars;
                                        })()}
                                    </span>
                                    <span className="text-[#f6c177] ml-2 580:ml-4 min-w-fit font-bold text-h7 580:text-lg">+500分</span>
                                </div>
                                <div className="flex items-center justify-between bg-white/10 rounded-lg px-2 580:px-6 py-3 mb-2">
                                    <span><img src="public/icons/head.svg" /></span>
                                    <span className="flex-1 text-white/90 text-h7 580:text-lg">總共吃1間米其林必比登推薦餐廳</span>
                                    <span className="text-[#f6c177] ml-2 580:ml-4 min-w-fit font-bold text-h7 580:text-lg">+10分</span>
                                </div>
                                <div className="flex items-center justify-between bg-white/10 rounded-lg px-2 580:px-6 py-3 mb-2">
                                    <span><img src="public/icons/star.svg" /></span>
                                    <span className="flex-1 text-white/90 text-h7 580:text-lg">總共吃1間米其林一星餐廳</span>
                                    <span className="text-[#f6c177] ml-2 580:ml-4 min-w-fit font-bold text-h7 580:text-lg">+100分</span>
                                </div>
                                <div className="flex items-center justify-between bg-white/10 rounded-lg px-2 580:px-6 py-3 mb-2">
                                    <span><img src="public/icons/star.svg" /></span>
                                    <span><img src="public/icons/star.svg" /></span>
                                    <span className="flex-1 text-white/90 text-h7 580:text-lg">總共吃1間米其林二星餐廳</span>
                                    <span className="text-[#f6c177] ml-2 580:ml-4 min-w-fit font-bold text-h7 580:text-lg">+200分</span>
                                </div>
                                <div className="flex items-center justify-between bg-white/10 rounded-lg px-2 580:px-6 py-3 mb-2">
                                    <span><img src="public/icons/star.svg" /></span>
                                    <span><img src="public/icons/star.svg" /></span>
                                    <span><img src="public/icons/star.svg" /></span>
                                    <span className="flex-1 text-white/90 text-h7 580:text-lg">總共吃1間米其林三星餐廳</span>
                                    <span className="text-[#f6c177] ml-2 580:ml-4 min-w-fit font-bold text-h7 580:text-lg">+500分</span>
                                </div>
                            </div>
                        </div>
                    )}
                    {activeTab === 'favorite' && (

                        <div
                            className="w-full flex flex-col items-center"
                            style={{ minHeight: "650px" }}
                        >
                            {/* 置頂鈕 */}
                            <button type="button"
                                onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                                aria-label="回到頂部"
                                className="fixed right-3 bottom-12 md:right-1 md:bottom-16 z-40 overflow-hidden drop-shadow-btn_shadow"
                            >
                                {/* 用容器控制尺寸：手機小、桌機放大 */}
                                <span className="block relative rounded-full w-12 h-12 md:w-16 md:h-16 lg:w-20 lg:h-20">
                                    {/* 兩張圖覆蓋，維持你的 hover 切換 */}
                                    <img
                                        src={ICON.goTop}
                                        alt=""
                                        className="absolute inset-0 w-full h-full object-contain opacity-100 hover:opacity-0"
                                    />
                                    <img
                                        src={ICON.goTopHover}
                                        alt=""
                                        className="absolute inset-0 w-full h-full object-contain opacity-0 hover:opacity-100"
                                    />
                                </span>
                            </button>
                            {/* 會員專區標題置中且靠上 */}
                            <div className="w-full flex justify-center">
                            </div>
                            {/* 收藏功能列 */}
                            <div className="w-full flex flex-col 980:flex-row items-center justify-center gap-4 mb-8 relative">
                                {/* 大螢幕下篩選列同一行，隱藏小螢幕下的展開列 */}
                                <div className={cx(
                                    "hidden 980:flex items-center gap-4 ml-2",
                                )}>
                                    <Pill active={favHot} onClick={() => setFavHot(v => !v)}>熱門</Pill>
                                    <div className="relative">
                                        <Pill
                                            active={Object.values(favAward).some(Boolean)}
                                            onClick={() => {
                                                setShowAwardMenu(v => !v);
                                                setShowCuisineMenu(false);
                                                setShowRegionMenu(false);
                                            }}
                                        >
                                            獎項
                                        </Pill>
                                        {showAwardMenu && (
                                            <div className="absolute left-1/2 -translate-x-1/2 mt-3 z-20 bg-white rounded-2xl shadow-xl min-w-[230px] py-3 px-5 border border-neutral-200">
                                                <div className="font-bold text-base text-gray-800 mb-2">獎項</div>
                                                <div className="border-b border-gray-200 mb-2"></div>
                                                <div className="flex flex-col gap-2">
                                                    <label className="flex items-center gap-2 text-gray-800 text-[15px]">
                                                        <input
                                                            type="checkbox"
                                                            checked={favAward.star3}
                                                            onChange={e => setFavAward(a => ({ ...a, star3: e.target.checked }))}
                                                        />
                                                        米其林指南三星
                                                    </label>
                                                    <label className="flex items-center gap-2 text-gray-800 text-[15px]">
                                                        <input
                                                            type="checkbox"
                                                            checked={favAward.star2}
                                                            onChange={e => setFavAward(a => ({ ...a, star2: e.target.checked }))}
                                                        />
                                                        米其林指南二星
                                                    </label>
                                                    <label className="flex items-center gap-2 text-gray-800 text-[15px]">
                                                        <input
                                                            type="checkbox"
                                                            checked={favAward.star1}
                                                            onChange={e => setFavAward(a => ({ ...a, star1: e.target.checked }))}
                                                        />
                                                        米其林指南一星
                                                    </label>
                                                    <label className="flex items-center gap-2 text-gray-800 text-[15px]">
                                                        <input
                                                            type="checkbox"
                                                            checked={favAward.bib}
                                                            onChange={e => setFavAward(a => ({ ...a, bib: e.target.checked }))}
                                                        />
                                                        米其林必比登推薦
                                                    </label>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                    <div className="relative">
                                        <Pill
                                            active={Object.values(favCuisine).some(Boolean)}
                                            onClick={() => {
                                                setShowCuisineMenu(v => !v);
                                                setShowAwardMenu(false);
                                                setShowRegionMenu(false);
                                            }}
                                        >
                                            菜系
                                        </Pill>
                                        {showCuisineMenu && (
                                            <div className="absolute left-1/2 -translate-x-1/2 mt-3 z-20 bg-white rounded-2xl shadow-xl min-w-[230px] py-3 px-5 border border-neutral-200">
                                                <div className="font-bold text-base text-gray-800 mb-2">菜系</div>
                                                <div className="border-b border-gray-200 mb-2"></div>
                                                <div className="flex flex-col gap-2 max-h-60 overflow-y-auto">
                                                    {Object.keys(favCuisine).map(k => (
                                                        <label key={k} className="flex items-center gap-2 text-gray-800 text-[15px]">
                                                            <input
                                                                type="checkbox"
                                                                checked={favCuisine[k]}
                                                                onChange={e => setFavCuisine(c => ({ ...c, [k]: e.target.checked }))}
                                                            />
                                                            {k}
                                                        </label>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                    <div className="relative">
                                        <Pill
                                            active={Object.values(favRegion).some(Boolean)}
                                            onClick={() => {
                                                setShowRegionMenu(v => !v);
                                                setShowAwardMenu(false);
                                                setShowCuisineMenu(false);
                                            }}
                                        >
                                            地區
                                        </Pill>
                                        {showRegionMenu && (
                                            <div className="absolute left-1/2 -translate-x-1/2 mt-3 z-20 bg-white rounded-2xl shadow-xl min-w-[230px] py-3 px-5 border border-neutral-200">
                                                <div className="font-bold text-base text-gray-800 mb-2">地區</div>
                                                <div className="border-b border-gray-200 mb-2"></div>
                                                <div className="flex flex-col gap-2">
                                                    {Object.keys(favRegion).map(k => (
                                                        <label key={k} className="flex items-center gap-2 text-gray-800 text-[15px]">
                                                            <input
                                                                type="checkbox"
                                                                checked={favRegion[k]}
                                                                onChange={e => setFavRegion(r => ({ ...r, [k]: e.target.checked }))}
                                                            />
                                                            {k}
                                                        </label>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                                {/* 小螢幕下：漏斗按鈕在搜尋欄左側，同一行 */}
                                <div className="flex w-full 980:w-auto justify-center items-center gap-2">
                                    {/* 小螢幕下：漏斗按鈕 */}
                                    <button
                                        type="button"
                                        className="980:hidden rounded-full w-12 h-12 flex items-center justify-center shadow-md bg-transparent hover:bg-neutral-100/60 transition mr-2"
                                        style={{ minWidth: 48, minHeight: 48 }}
                                        onClick={() => setShowFavFilters(v => !v)}
                                        aria-label="顯示篩選選單"
                                    >
                                        {/* SVG 漏斗圖示 */}
                                        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                            <path d="M3 4h18l-7 9v5l-4 2v-7L3 4z" stroke="#d63a47" strokeWidth="2" strokeLinejoin="round" fill="none" />
                                        </svg>
                                    </button>
                                    <div className="flex-1 justify-center">
                                        <div className="flex items-center gap-2 bg-white/85 backdrop-blur rounded-full px-4 h-12 ring-1 ring-black/10 w-full 980:w-auto">
                                            <svg viewBox="0 0 24 24" className="w-4 h-4 text-gray-600">
                                                <path
                                                    fill="currentColor"
                                                    d="M9.5 3a6.5 6.5 0 015.172 10.5l4.664 4.664-1.414 1.414L13.257 15A6.5 6.5 0 119.5 3zm0 2a4.5 4.5 0 100 9a4.5 4.5 0 000-9z"
                                                />
                                            </svg>
                                            <input
                                                value={favSearch}
                                                onChange={e => setFavSearch(e.target.value)}
                                                placeholder="搜尋餐廳 / 關鍵字..."
                                                className="bg-transparent outline-none text-sm w-64 h-10"
                                                style={{ lineHeight: "2.5rem" }}
                                            />
                                        </div>
                                    </div>
                                </div>
                                {/* 小螢幕下展開的篩選列，搜尋列下方 */}
                                {showFavFilters && (
                                    <div className="flex flex-col gap-2 w-full mt-3 980:hidden">
                                        <div className="flex items-center gap-4 justify-center">
                                            <Pill active={favHot} onClick={() => setFavHot(v => !v)}>熱門</Pill>
                                            <div className="relative">
                                                <Pill
                                                    active={Object.values(favAward).some(Boolean)}
                                                    onClick={() => {
                                                        setShowAwardMenu(v => !v);
                                                        setShowCuisineMenu(false);
                                                        setShowRegionMenu(false);
                                                    }}
                                                >
                                                    獎項
                                                </Pill>
                                                {showAwardMenu && (
                                                    <div className="absolute left-1/2 -translate-x-1/2 mt-3 z-20 bg-white rounded-2xl shadow-xl min-w-[230px] py-3 px-5 border border-neutral-200">
                                                        <div className="font-bold text-base text-gray-800 mb-2">獎項</div>
                                                        <div className="border-b border-gray-200 mb-2"></div>
                                                        <div className="flex flex-col gap-2">
                                                            <label className="flex items-center gap-2 text-gray-800 text-[15px]">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={favAward.star3}
                                                                    onChange={e => setFavAward(a => ({ ...a, star3: e.target.checked }))}
                                                                />
                                                                米其林指南三星
                                                            </label>
                                                            <label className="flex items-center gap-2 text-gray-800 text-[15px]">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={favAward.star2}
                                                                    onChange={e => setFavAward(a => ({ ...a, star2: e.target.checked }))}
                                                                />
                                                                米其林指南二星
                                                            </label>
                                                            <label className="flex items-center gap-2 text-gray-800 text-[15px]">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={favAward.star1}
                                                                    onChange={e => setFavAward(a => ({ ...a, star1: e.target.checked }))}
                                                                />
                                                                米其林指南一星
                                                            </label>
                                                            <label className="flex items-center gap-2 text-gray-800 text-[15px]">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={favAward.bib}
                                                                    onChange={e => setFavAward(a => ({ ...a, bib: e.target.checked }))}
                                                                />
                                                                米其林必比登推薦
                                                            </label>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                            <div className="relative">
                                                <Pill
                                                    active={Object.values(favCuisine).some(Boolean)}
                                                    onClick={() => {
                                                        setShowCuisineMenu(v => !v);
                                                        setShowAwardMenu(false);
                                                        setShowRegionMenu(false);
                                                    }}
                                                >
                                                    菜系
                                                </Pill>
                                                {showCuisineMenu && (
                                                    <div className="absolute left-1/2 -translate-x-1/2 mt-3 z-20 bg-white rounded-2xl shadow-xl min-w-[230px] py-3 px-5 border border-neutral-200">
                                                        <div className="font-bold text-base text-gray-800 mb-2">菜系</div>
                                                        <div className="border-b border-gray-200 mb-2"></div>
                                                        <div className="flex flex-col gap-2">
                                                            {Object.keys(favCuisine).map(k => (
                                                                <label key={k} className="flex items-center gap-2 text-gray-800 text-[15px]">
                                                                    <input
                                                                        type="checkbox"
                                                                        checked={favCuisine[k]}
                                                                        onChange={e => setFavCuisine(c => ({ ...c, [k]: e.target.checked }))}
                                                                    />
                                                                    {k}
                                                                </label>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                            <div className="relative">
                                                <Pill
                                                    active={Object.values(favRegion).some(Boolean)}
                                                    onClick={() => {
                                                        setShowRegionMenu(v => !v);
                                                        setShowAwardMenu(false);
                                                        setShowCuisineMenu(false);
                                                    }}
                                                >
                                                    地區
                                                </Pill>
                                                {showRegionMenu && (
                                                    <div className="absolute left-1/2 -translate-x-1/2 mt-3 z-20 bg-white rounded-2xl shadow-xl min-w-[230px] py-3 px-5 border border-neutral-200">
                                                        <div className="font-bold text-base text-gray-800 mb-2">地區</div>
                                                        <div className="border-b border-gray-200 mb-2"></div>
                                                        <div className="flex flex-col gap-2">
                                                            {Object.keys(favRegion).map(k => (
                                                                <label key={k} className="flex items-center gap-2 text-gray-800 text-[15px]">
                                                                    <input
                                                                        type="checkbox"
                                                                        checked={favRegion[k]}
                                                                        onChange={e => setFavRegion(r => ({ ...r, [k]: e.target.checked }))}
                                                                    />
                                                                    {k}
                                                                </label>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                            {/* 收藏清單 */}
                            <div className="grid grid-cols-1 980:grid-cols-2 gap-7 w-full">
                                {favLoading ? (
                                    <div className="col-span-full text-center text-white/80">載入中...</div>
                                ) : favErr ? (
                                    <div className="col-span-full text-center text-red-300">{favErr}</div>
                                ) : filteredFavList.length === 0 ? (
                                    <div className="col-span-full text-center text-white/80">目前沒有收藏餐廳</div>
                                ) : (
                                    filteredFavList.map(r => (
                                        <Card
                                            key={r.restaurant_id ?? `${r.name}-${r.city}`}
                                            r={r}
                                            isFav={true}
                                            onFav={handleFavToggle}
                                            onTicket={x => nav(`/ticket/${x.restaurant_id}`)}
                                            className="980:w-full"
                                        />
                                    ))
                                )}
                            </div>
                        </div>
                    )}
                    {activeTab === 'coupon' && (
                        <div className="w-full flex flex-col items-center justify-top" style={{ minHeight: "300px" }}>
                            {/* 置頂鈕 */}
                            <button
                                type="button"
                                onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                                aria-label="回到頂部"
                                className="fixed right-3 bottom-12 md:right-1 md:bottom-16 z-40 overflow-hidden drop-shadow-btn_shadow"
                            >
                                {/* 用容器控制尺寸：手機小、桌機放大 */}
                                <span className="block relative rounded-full w-12 h-12 md:w-16 md:h-16 lg:w-20 lg:h-20">
                                    {/* 兩張圖覆蓋，維持你的 hover 切換 */}
                                    <img
                                        src={ICON.goTop}
                                        alt=""
                                        className="absolute inset-0 w-full h-full object-contain opacity-100 hover:opacity-0"
                                    />
                                    <img
                                        src={ICON.goTopHover}
                                        alt=""
                                        className="absolute inset-0 w-full h-full object-contain opacity-0 hover:opacity-100"
                                    />
                                </span>
                            </button>
                            {ticketLoading ? (
                                <div className="text-white/80 text-lg">載入中...</div>
                            ) : ticketErr ? (
                                <div className="text-red-300 text-lg whitespace-pre-line">{ticketErr}</div>
                            ) : (Array.isArray(tickets) && tickets.length === 0) ? (
                                <div className="text-white/80 text-xl mt-10">
                                    尚未購買餐券
                                    {/* <div className="mt-4 text-xs text-gray-300 break-all">
                                        API: http://localhost/111/111/cartelice/api/public/auth.php<br />
                                        <span className="text-gray-400">
                                            action: tickets_list, user_id: {String(getUserId() || '(無)')}
                                        </span>
                                    </div> */}
                                </div>
                            ) : (
                                <div className="flex flex-col items-center gap-10 w-full">
                                    {selectedTicket ? (
                                        <TicketDetail
                                            ticket={selectedTicket}
                                            onBack={() => setSelectedTicket(null)}
                                        />
                                    ) : (
                                        Array.isArray(tickets) ? tickets.map(ticket => (
                                            <TicketCard
                                                key={ticket.serial ?? ticket.ticket_id ?? Math.random()}
                                                ticket={ticket}
                                            />
                                        )) : null
                                    )}
                                </div>
                            )}
                        </div>
                    )}
                    {/* 登出按鈕移到內容區塊最下方 */}
                    <div className="w-full flex justify-center mt-10 580:mt-16">
                        <button

                            className="w-full max-w-20 580:max-w-[100px] py-2 tracking-wider btn-classic"
                            onClick={handleLogout}
                        >
                            登出
                        </button>
                    </div>
                </div>
            </div>
        </div >
    );
}

export default Member;