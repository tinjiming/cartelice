import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";

export default function RestaurantAddForm() {
    const navigate = useNavigate();
    const fileInputRef = useRef();

    // ====== 原本狀態 ======
    const [formData, setFormData] = useState({
        name: '',
        star: '',
        address: '',
        cuisine_type: [],
        official_website: '',
        booking_url: '',
        external_link: '',
        description: '',
        latitude: '',
        longitude: ''
    });
    const [images, setImages] = useState([]);
    const [base64Images, setBase64Images] = useState([]);
    const [imagePreviews, setImagePreviews] = useState([]);
    const [errors, setErrors] = useState({});
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [showCuisineDropdown, setShowCuisineDropdown] = useState(false);
    const [duplicateNameCheck, setDuplicateNameCheck] = useState(null);
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [newRestaurantId, setNewRestaurantId] = useState(null);

    // ====== 新增：刪除用狀態 ======
    const [deleteName, setDeleteName] = useState("");
    const [isDeleting, setIsDeleting] = useState(false);

    const cuisineOptions = [
        "亞洲菜", "台灣菜", "日本菜", "法國菜", "義大利菜",
        "歐陸菜", "粵菜", "創新菜", "中式菜", "京菜", "印度菜",
        "印尼菜", "墨西哥菜", "滇菜", "麵食", "滬菜", "泰國菜",
        "客家菜", "浙江菜", "川揚菜", "拉丁菜", "杭州菜", "湘菜",
        "西式", "燒烤", "粥品", "牛排",
        "壽司", "小吃", "海鮮", "甜點", "點心", "素食"
    ];

    const starOptions = [
        { value: '', label: '請選擇' },
        { value: '必比登', label: '必比登' },
        { value: '一星', label: '一星' },
        { value: '二星', label: '二星' },
        { value: '三星', label: '三星' }
    ];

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
        const role = sessionStorage.getItem("role");
        if (role !== "admin") {
            navigate("/login");
            return;
        }
    }, [navigate]);

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
        if (errors[name]) setErrors(prev => ({ ...prev, [name]: '' }));
    };

    // === 名稱重複檢查（維持原本） ===
    const checkDuplicateName = async (name) => {
        if (!name.trim()) return;
        try {
            const response = await fetch(`http://localhost:8000/auth.php`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                credentials: 'include',
                body: `action=check_restaurant_name&name=${encodeURIComponent(name)}`
            });
            if (!response.ok) {
                setDuplicateNameCheck('available');
                return;
            }
            const result = await response.json();
            if (result.status === 'error' || result.status === 0) {
                setDuplicateNameCheck('exists');
                setErrors(prev => ({ ...prev, name: '餐廳名稱已存在' }));
            } else if (result.status === 'success' || result.status === 1) {
                setDuplicateNameCheck('available');
                setErrors(prev => ({ ...prev, name: '' }));
            } else {
                setDuplicateNameCheck('available');
            }
        } catch {
            setDuplicateNameCheck('available');
            setErrors(prev => ({ ...prev, name: '' }));
        }
    };
    const handleNameBlur = (e) => {
        const name = e.target.value.trim();
        if (name) checkDuplicateName(name);
    };

    const handleCuisineToggle = (cuisine) => {
        setFormData(prev => ({
            ...prev,
            cuisine_type: prev.cuisine_type.includes(cuisine)
                ? prev.cuisine_type.filter(c => c !== cuisine)
                : [...prev.cuisine_type, cuisine]
        }));
        if (errors.cuisine_type) setErrors(prev => ({ ...prev, cuisine_type: '' }));
    };
    const removeCuisine = (cuisine) => {
        setFormData(prev => ({ ...prev, cuisine_type: prev.cuisine_type.filter(c => c !== cuisine) }));
    };

    const handleImageChange = (e) => {
        const files = Array.from(e.target.files);
        if (files.length > 5) {
            setErrors(prev => ({ ...prev, images: '最多只能選擇 5 張圖片' }));
            e.target.value = ''; setImages([]); setBase64Images([]); setImagePreviews([]); return;
        }
        let hasError = false;
        for (let file of files) {
            if (!file.type.match(/image\/(jpeg|png|webp)/)) { setErrors(prev => ({ ...prev, images: '僅支援 JPG/PNG/WebP 格式' })); hasError = true; break; }
            if (file.size > 16 * 1024 * 1024) { setErrors(prev => ({ ...prev, images: '單檔不得超過 16MB' })); hasError = true; break; }
        }
        if (hasError) { e.target.value = ''; setImages([]); setBase64Images([]); setImagePreviews([]); return; }
        setErrors(prev => ({ ...prev, images: '' }));
        setImages(files);

        const previews = [];
        const promises = files.map((file, index) => new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = (ev) => { previews[index] = ev.target.result; resolve(ev.target.result); };
            reader.readAsDataURL(file);
        }));
        Promise.all(promises).then(base64Array => { setBase64Images(base64Array); setImagePreviews(previews); });
    };
    const removeImage = (index) => {
        setImages(images.filter((_, i) => i !== index));
        setBase64Images(base64Images.filter((_, i) => i !== index));
        setImagePreviews(imagePreviews.filter((_, i) => i !== index));
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const validateURL = (url) => {
        if (!url) return true;
        const urlPattern = /^(https?:\/\/)?([\w\-]+\.)+[\w\-]+(\/[\w\-._~:/?#[\]@!$&'()*+,;=]*)?$/i;
        return urlPattern.test(url);
    };

    const validateForm = () => {
        const newErrors = {};
        if (!formData.name.trim()) newErrors.name = '餐廳名稱為必填';
        if (!formData.star) newErrors.star = '米其林星數為必填';
        if (!formData.address.trim()) newErrors.address = '地址為必填';
        if (!formData.latitude.trim()) newErrors.latitude = '緯度為必填';
        if (!formData.longitude.trim()) newErrors.longitude = '經度為必填';
        if (formData.cuisine_type.length === 0) newErrors.cuisine_type = '請至少選擇一種菜系';
        if (base64Images.length === 0) newErrors.images = '請至少上傳一張圖片';
        if (!email.trim()) newErrors.email = '餐廳帳號 為必填';
        if (!password.trim()) newErrors.password = '餐廳密碼為必填';
        if (formData.official_website && !validateURL(formData.official_website)) newErrors.official_website = '官方網站網址格式不正確';
        if (formData.booking_url && !validateURL(formData.booking_url)) newErrors.booking_url = '訂位連結網址格式不正確';
        if (formData.external_link && !validateURL(formData.external_link)) newErrors.external_link = '外部連結網址格式不正確';
        if (duplicateNameCheck === 'exists') newErrors.name = '餐廳名稱已存在，請使用其他名稱';
        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const resetForm = () => {
        setFormData({
            name: '', star: '', address: '', cuisine_type: [],
            official_website: '', booking_url: '', external_link: '', description: '',
            latitude: '', longitude: ''
        });
        setImages([]); setBase64Images([]); setImagePreviews([]);
        setErrors({}); setDuplicateNameCheck(null);
        setEmail(""); setPassword(""); setNewRestaurantId(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!validateForm()) {
            const firstError = Object.keys(errors)[0];
            if (firstError) {
                const element = document.getElementsByName(firstError)[0];
                if (element) element.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
            return;
        }
        setIsSubmitting(true);
        try {
            const submitData = {
                ...formData,
                cuisine_type: formData.cuisine_type.join(''),
                images: base64Images,
                email: email,
                password: password
            };
            const response = await fetch('http://localhost:8000/addrestaurant.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify(submitData)
            });
            const result = await response.json();
            if (result.status === 'success') {
                setNewRestaurantId(result.restaurant_id);
                alert(`餐廳新增成功！\n餐廳名稱：${result.data.name}\n米其林等級：${result.data.star}\n餐廳 Email：${email}`);
                resetForm();
            } else {
                alert(result.message || '新增失敗，請檢查輸入內容');
            }
        } catch (error) {
            console.error('Submit error:', error);
            alert('網路連線錯誤，請稍後再試');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleLogout = () => {
        if (confirm('確定要登出嗎？未儲存的資料將會遺失。')) {
            sessionStorage.clear();
            fetch('http://localhost:8000/auth.php', {
                method: 'POST',
                credentials: 'include',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: 'action=logout'
            }).finally(() => navigate("/login"));
        }
    };

    // ====== 新增：用名稱刪除餐廳（不影響原表單驗證） ======
    const handleDeleteByName = async () => {
        const name = deleteName.trim();
        if (!name) {
            alert('請先輸入要刪除的餐廳名稱');
            return;
        }
        if (!confirm(`確定要刪除「${name}」嗎？\n此操作將一併刪除：\n• 餐廳基本資料\n• 餐廳後台帳號（users, role=restaurant）\n• 餐廳圖片（restaurant_images）\n• 相關相依資料（reviews / favorites / tickets 等）`)) {
            return;
        }
        setIsDeleting(true);
        try {
            const resp = await fetch('http://localhost:8000/addrestaurant.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ action: 'delete_by_name', name })
            });
            const result = await resp.json();
            if (result.status === 'success') {
                alert(`已刪除餐廳：${name}`);
                setDeleteName('');
                // 如果剛好刪掉的是剛新增的那家，可一起清掉顯示
                if (newRestaurantId && result.deleted_restaurant_id === newRestaurantId) setNewRestaurantId(null);
            } else {
                alert(result.message || '刪除失敗');
            }
        } catch (err) {
            console.error(err);
            alert('刪除時發生錯誤，請稍後再試');
        } finally {
            setIsDeleting(false);
        }
    };

    return (
        <main className="bg-[url('/icons/index0.png')] bg-cover bg-center bg-no-repeat min-h-screen py-5 px-3 md:py-10 md:px-6">
            <div className="max-w-[900px] mx-auto bg-white rounded-xl p-4 md:p-8 shadow-lg">
                {/* 頂部標題區 */}
                <header className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 pb-4 border-b border-gray-200">
                    <div>
                        <h1 className="text-3xl md:text-4xl font-bold text-gray-800 mb-2">
                            {newRestaurantId && (
                                <span className="text-base text-blue-600 mr-2">ID: {newRestaurantId}</span>
                            )}
                            新增餐廳
                        </h1>
                        <p className="text-gray-600">請填寫完整的餐廳資訊</p>
                    </div>
                    <div className="flex gap-3 mt-4 md:mt-0">
                        <button onClick={() => navigate('/restauranteditform')} className="px-4 py-2 btn-classic">編輯餐廳</button>
                        <button onClick={handleLogout} className="px-4 py-2 btn-classic">登出</button>
                    </div>
                </header>

                {/* ====== 新增：刪除餐廳（用名稱）區塊 ======
                <section className="mb-8 p-4 md:p-5 border border-red-200 rounded-lg bg-red-50">
                    <h2 className="text-lg font-bold text-red-700 mb-3">刪除餐廳（用名稱）</h2>
                    <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-3">
                        <input
                            type="text"
                            value={deleteName}
                            onChange={(e) => setDeleteName(e.target.value)}
                            placeholder="請輸入要刪除的餐廳名稱（完全相同）"
                            className="w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 border-red-200 focus:ring-red-400 bg-white"
                        />
                        <button
                            type="button"
                            onClick={handleDeleteByName}
                            disabled={isDeleting}
                            className="px-4 py-2 btn-classic"
                        >
                            {isDeleting ? '刪除中…' : '刪除此餐廳'}
                        </button>
                    </div>
                    <p className="text-sm text-red-600 mt-2">此操作不可逆，會連同後台帳號與圖片一併刪除。</p>
                </section> */}

                {/* ====== 原本整份表單，完全保留 ====== */}
                <form onSubmit={handleSubmit} className="space-y-8">
                    {/* 基本資訊區塊 */}
                    <section className="space-y-6">
                        <h2 className="text-xl font-bold text-gray-800 flex items-center">
                            <span className="w-2 h-6 bg-blue-500 rounded mr-3"></span>
                            基本資訊
                        </h2>

                        {/* 新增帳號密碼欄位（原樣保留） */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-2">
                                <label className="block text-sm font-bold text-gray-700">餐廳後台帳號 <span className="text-red-500">*</span></label>
                                <input
                                    type=""
                                    name="email"
                                    value={email}
                                    onChange={e => setEmail(e.target.value)}
                                    className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 transition-colors ${errors.email ? 'border-red-500 focus:ring-red-500' : 'border-gray-300 focus:ring-blue-500'}`}
                                    placeholder="請輸入餐廳帳號"
                                    maxLength={100}
                                />
                                {errors.email && <p className="text-red-500 text-sm flex items-center"><span className="mr-1">⚠</span>{errors.email}</p>}
                            </div>
                            <div className="space-y-2">
                                <label className="block text-sm font-bold text-gray-700">餐廳後台密碼 <span className="text-red-500">*</span></label>
                                <input
                                    type="password"
                                    name="password"
                                    value={password}
                                    onChange={e => setPassword(e.target.value)}
                                    className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 transition-colors ${errors.password ? 'border-red-500 focus:ring-red-500' : 'border-gray-300 focus:ring-blue-500'}`}
                                    placeholder="請輸入餐廳密碼"
                                    maxLength={50}
                                />
                                {errors.password && <p className="text-red-500 text-sm flex items-center"><span className="mr-1">⚠</span>{errors.password}</p>}
                            </div>
                        </div>

                        {/* 餐廳名稱（原樣保留） */}
                        <div className="space-y-2">
                            <label className="block text-sm font-bold text-gray-700">餐廳名稱 <span className="text-red-500">*</span></label>
                            <div className="relative">
                                <input
                                    type="text"
                                    name="name"
                                    value={formData.name}
                                    onChange={handleInputChange}
                                    onBlur={handleNameBlur}
                                    className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 transition-colors ${errors.name
                                        ? 'border-red-500 focus:ring-red-500'
                                        : duplicateNameCheck === 'available'
                                            ? 'border-green-500 focus:ring-green-500'
                                            : 'border-gray-300 focus:ring-blue-500'
                                        }`}
                                    placeholder="請輸入餐廳名稱"
                                    maxLength={100}
                                />
                                {duplicateNameCheck === 'available' && !errors.name && (
                                    <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                                        <span className="text-green-500 text-sm">✓ 可使用</span>
                                    </div>
                                )}
                            </div>
                            {errors.name && <p className="text-red-500 text-sm flex items-center"><span className="mr-1">⚠</span>{errors.name}</p>}
                        </div>

                        {/* 星數 & 地址（原樣保留） */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-2">
                                <label className="block text-sm font-bold text-gray-700">米其林星數 <span className="text-red-500">*</span></label>
                                <select
                                    name="star"
                                    value={formData.star}
                                    onChange={handleInputChange}
                                    className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 transition-colors ${errors.star ? 'border-red-500 focus:ring-red-500' : 'border-gray-300 focus:ring-blue-500'}`}
                                >
                                    {starOptions.map(option => (
                                        <option key={option.value} value={option.value}>{option.label}</option>
                                    ))}
                                </select>
                                {errors.star && <p className="text-red-500 text-sm flex items-center"><span className="mr-1">⚠</span>{errors.star}</p>}
                            </div>

                            <div className="space-y-2">
                                <label className="block text-sm font-bold text-gray-700">地址 <span className="text-red-500">*</span></label>
                                <input
                                    type="text"
                                    name="address"
                                    value={formData.address}
                                    onChange={handleInputChange}
                                    className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 transition-colors ${errors.address ? 'border-red-500 focus:ring-red-500' : 'border-gray-300 focus:ring-blue-500'}`}
                                    placeholder="請輸入完整地址"
                                    maxLength={200}
                                />
                                {errors.address && <p className="text-red-500 text-sm flex items-center"><span className="mr-1">⚠</span>{errors.address}</p>}
                            </div>
                        </div>
                        {/* 新增：經緯度欄位 */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-2">
                                <label className="block text-sm font-bold text-gray-700">緯度 <span className="text-red-500">*</span></label>
                                <input
                                    type="text"
                                    name="latitude"
                                    value={formData.latitude}
                                    onChange={handleInputChange}
                                    className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 transition-colors ${errors.latitude ? 'border-red-500 focus:ring-red-500' : 'border-gray-300 focus:ring-blue-500'}`}
                                    placeholder="請輸入緯度 (ex: 25.033964)"
                                    maxLength={20}
                                />
                                {errors.latitude && <p className="text-red-500 text-sm flex items-center"><span className="mr-1">⚠</span>{errors.latitude}</p>}
                            </div>
                            <div className="space-y-2">
                                <label className="block text-sm font-bold text-gray-700">經度 <span className="text-red-500">*</span></label>
                                <input
                                    type="text"
                                    name="longitude"
                                    value={formData.longitude}
                                    onChange={handleInputChange}
                                    className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 transition-colors ${errors.longitude ? 'border-red-500 focus:ring-red-500' : 'border-gray-300 focus:ring-blue-500'}`}
                                    placeholder="請輸入經度 (ex: 121.564472)"
                                    maxLength={20}
                                />
                                {errors.longitude && <p className="text-red-500 text-sm flex items-center"><span className="mr-1">⚠</span>{errors.longitude}</p>}
                            </div>
                        </div>

                        {/* 菜系（原樣保留） */}
                        <div className="space-y-2">
                            <label className="block text-sm font-bold text-gray-700">菜系 <span className="text-red-500">*</span></label>
                            <div className="relative">
                                <button
                                    type="button"
                                    onClick={() => setShowCuisineDropdown(!showCuisineDropdown)}
                                    className={`w-full px-4 py-3 border rounded-lg text-left focus:outline-none focus:ring-2 transition-colors ${errors.cuisine_type ? 'border-red-500 focus:ring-red-500' : 'border-gray-300 focus:ring-blue-500'}`}
                                >
                                    {formData.cuisine_type.length > 0 ? `已選擇 ${formData.cuisine_type.length} 種菜系` : '請選擇菜系'}
                                    <span className="float-right">{showCuisineDropdown ? '▲' : '▼'}</span>
                                </button>
                                {showCuisineDropdown && (
                                    <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-300 rounded-lg shadow-lg z-10 max-h-60 overflow-y-auto">
                                        {cuisineOptions.map(cuisine => (
                                            <label key={cuisine} className="flex items-center px-4 py-2 hover:bg-gray-50 cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={formData.cuisine_type.includes(cuisine)}
                                                    onChange={() => handleCuisineToggle(cuisine)}
                                                    className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500 mr-3"
                                                />
                                                <span className="text-sm">{cuisine}</span>
                                            </label>
                                        ))}
                                    </div>
                                )}
                            </div>
                            {formData.cuisine_type.length > 0 && (
                                <div className="flex flex-wrap gap-2 p-3 bg-blue-50 rounded-lg">
                                    {formData.cuisine_type.map(cuisine => (
                                        <span key={cuisine} className="inline-flex items-center px-3 py-1 bg-blue-500 text-white rounded-full text-sm">
                                            {cuisine}
                                            <button type="button" onClick={() => removeCuisine(cuisine)} className="ml-2 text-blue-200 hover:text-white font-bold text-lg leading-none">×</button>
                                        </span>
                                    ))}
                                </div>
                            )}
                            {errors.cuisine_type && <p className="text-red-500 text-sm flex items-center"><span className="mr-1">⚠</span>{errors.cuisine_type}</p>}
                        </div>
                    </section>

                    {/* 圖片上傳區塊（原樣保留） */}
                    <section className="space-y-6">
                        <h2 className="text-xl font-bold text-gray-800 flex items-center">
                            <span className="w-2 h-6 bg-green-500 rounded mr-3"></span>
                            餐點圖片
                        </h2>
                        <div className="space-y-2">
                            <label className="block text-sm font-bold text-gray-700">
                                餐點圖片 <span className="text-red-500">*</span>
                                <span className="text-gray-500 font-normal ml-2">(最多 5 張)</span>
                            </label>
                            <div className={`border-2 border-dashed rounded-lg p-6 text-center transition-colors ${errors.images ? 'border-red-500 bg-red-50' : 'border-gray-300 hover:border-blue-500 hover:bg-blue-50'}`}>
                                <input ref={fileInputRef} type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={handleImageChange} className="hidden" />
                                <button type="button" onClick={() => fileInputRef.current?.click()} className="text-blue-600 hover:text-blue-800 font-medium">點擊上傳圖片</button>
                                <p className="text-gray-500 text-sm mt-2">或拖拽圖片到此區域</p>
                            </div>
                            {errors.images && <p className="text-red-500 text-sm flex items-center"><span className="mr-1">⚠</span>{errors.images}</p>}
                            {imagePreviews.length > 0 && (
                                <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mt-4">
                                    {imagePreviews.map((preview, index) => (
                                        <div key={index} className="relative group">
                                            <img src={preview} alt={`預覽 ${index + 1}`} className="w-full h-24 object-cover rounded-lg border-2 border-gray-200 group-hover:border-blue-500 transition-colors" />
                                            <button type="button" onClick={() => removeImage(index)} className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm hover:bg-red-600 transition-colors">×</button>
                                            <div className="absolute bottom-1 left-1 bg-black bg-opacity-50 text-white text-xs px-1 rounded">{index + 1}</div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </section>

                    {/* 聯絡資訊區塊（原樣保留） */}
                    <section className="space-y-6">
                        <h2 className="text-xl font-bold text-gray-800 flex items-center">
                            <span className="w-2 h-6 bg-purple-500 rounded mr-3"></span>
                            聯絡資訊
                        </h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-2">
                                <label className="block text-sm font-bold text-gray-700">官方網站</label>
                                <input
                                    type="url"
                                    name="official_website"
                                    value={formData.official_website}
                                    onChange={handleInputChange}
                                    className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 transition-colors ${errors.official_website ? 'border-red-500 focus:ring-red-500' : 'border-gray-300 focus:ring-blue-500'}`}
                                    placeholder="https://example.com"
                                />
                                {errors.official_website && <p className="text-red-500 text-sm flex items-center"><span className="mr-1">⚠</span>{errors.official_website}</p>}
                            </div>
                            <div className="space-y-2">
                                <label className="block text-sm font-bold text-gray-700">訂位連結</label>
                                <input
                                    type="url"
                                    name="booking_url"
                                    value={formData.booking_url}
                                    onChange={handleInputChange}
                                    className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 transition-colors ${errors.booking_url ? 'border-red-500 focus:ring-red-500' : 'border-gray-300 focus:ring-blue-500'}`}
                                    placeholder="https://example.com/booking"
                                />
                                {errors.booking_url && <p className="text-red-500 text-sm flex items-center"><span className="mr-1">⚠</span>{errors.booking_url}</p>}
                            </div>
                        </div>
                        <div className="space-y-2">
                            <label className="block text-sm font-bold text-gray-700">外部社群連結</label>
                            <input
                                type="url"
                                name="external_link"
                                value={formData.external_link}
                                onChange={handleInputChange}
                                className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 transition-colors ${errors.external_link ? 'border-red-500 focus:ring-red-500' : 'border-gray-300 focus:ring-blue-500'}`}
                                placeholder="https://example.com/article"
                            />
                            {errors.external_link && <p className="text-red-500 text-sm flex items-center"><span className="mr-1">⚠</span>{errors.external_link}</p>}
                        </div>
                    </section>

                    {/* 詳細描述區塊（原樣保留） */}
                    <section className="space-y-6">
                        <h2 className="text-xl font-bold text-gray-800 flex items-center">
                            <span className="w-2 h-6 bg-orange-500 rounded mr-3"></span>
                            詳細描述
                        </h2>
                        <div className="space-y-2">
                            <label className="block text-sm font-bold text-gray-700">
                                餐廳簡介 <span className="text-gray-500 font-normal ml-2">(選填)</span>
                            </label>
                            <textarea
                                name="description"
                                value={formData.description}
                                onChange={handleInputChange}
                                rows={5}
                                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y"
                                placeholder="請輸入餐廳的特色、環境、推薦菜色等詳細資訊..."
                                maxLength={1000}
                            />
                            <div className="text-right text-sm text-gray-500">{formData.description.length}/1000</div>
                        </div>
                    </section>

                    {/* 提交按鈕（原樣保留） */}
                    <section className="pt-6 border-t border-gray-200">
                        <div className="flex flex-col md:flex-row gap-4 justify-end">
                            <button type="button" onClick={resetForm} className="px-8 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-medium transition-colors">重置表單</button>
                            <button type="submit" disabled={isSubmitting} className="px-8 py-3 btn-classic disabled:opacity-50 disabled:cursor-not-allowed font-bold text-lg transition-colors">
                                {isSubmitting ? (
                                    <span className="flex items-center">
                                        <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                        </svg>
                                        提交中...
                                    </span>
                                ) : ('新增餐廳')}
                            </button>
                        </div>
                    </section>
                </form>
            </div>
        </main>
    );
}
