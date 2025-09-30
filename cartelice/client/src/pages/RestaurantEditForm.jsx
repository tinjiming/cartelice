import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

/** ====== 後端 API ====== */
const LIST_API = "http://localhost:8000/restaurants.php";     // GET：清單/搜尋/單筆（?ids=）
const EDIT_API = "http://localhost:8000/editrestaurant.php";  // GET：列出圖片；POST：更新（JSON）

/** ====== 後端 → 表單正規化（保留你這版欄位） ====== */
function normalizeRestaurant(raw) {
  const id = String(raw.id ?? raw.restaurant_id ?? "");
  const name = raw.name ?? raw.restaurant_name ?? "";
  const address = raw.address ?? "";
  const description = raw.description ?? raw.desc ?? "";
  const cuisineRaw = raw.cuisine ?? raw.cuisine_type ?? "";
  const cuisineArr = Array.isArray(cuisineRaw)
    ? cuisineRaw
    : String(cuisineRaw || "")
      .split(/[,\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);

  // star：數字 → 中文
  const num2Label = { 0: "必比登", 1: "一星", 2: "二星", 3: "三星" };
  let star = "";
  if (raw.star != null) {
    const n = Number(raw.star);
    star = Number.isFinite(n) ? (num2Label[n] ?? "") : String(raw.star || "");
  }
  const is_active = String(raw.is_active ?? raw.active ?? '1');
  return {
    id,
    name,
    star,
    address,
    cuisine_type: cuisineArr,
    official_website: raw.official_website ?? "",
    booking_url: raw.booking_url ?? "",
    external_link: raw.external_link ?? "",
    description,
    latitude: raw.latitude != null ? String(raw.latitude) : "",
    longitude: raw.longitude != null ? String(raw.longitude) : "",
    phone: raw.phone ?? raw.phone_number ?? "",
    price_range: raw.price_range ?? raw.price ?? "",
    _firstImageUrl: raw.image_url || "",
    is_active,
  };
}

/** ====== 表單預設（僅保留這版欄位） ====== */
const EMPTY_FORM = {
  id: "",
  name: "",
  star: "",
  address: "",
  cuisine_type: [],
  official_website: "",
  booking_url: "",
  external_link: "",
  description: "",
  latitude: "",
  longitude: "",
  phone: "",
  price_range: "",
  _firstImageUrl: "",
  is_active: '1',
};

const STAR_OPTIONS = ["必比登", "一星", "二星", "三星"];
const CUISINE_OPTIONS = ["粵菜", "創新", "新加坡料理", "歐陸", "日本料理", "台灣菜", "牛排/燒烤", "拉丁美洲", "甜點"];

export default function RestaurantEditForm() {
  /** 🔐 Admin 檢查（只新增這段） */
  const navigate = useNavigate();
  useEffect(() => {
    const role = sessionStorage.getItem("role");
    if (role !== "admin") navigate("/login");
  }, [navigate]);

  /** 搜尋 */
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState([]); // {id,name,address}[]

  /** 編輯 */
  const [selectedId, setSelectedId] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);
  const [loadingOne, setLoadingOne] = useState(false);
  const [oneError, setOneError] = useState("");

  /** 舊圖清單（供勾選刪除） */
  const [existingImages, setExistingImages] = useState([]); // [{image_id, url, checked}]
  const [loadingImages, setLoadingImages] = useState(false);

  /** 新上傳圖片 */
  const fileInputRef = useRef(null);
  const [images, setImages] = useState([]);             // File[]
  const [base64Images, setBase64Images] = useState([]); // string[]
  const [imagePreviews, setImagePreviews] = useState([]); // 新選預覽

  /** 驗證/提交 */
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");
  const [saveErr, setSaveErr] = useState("");

  /** 伺服器端搜尋（debounce 300ms） */
  useEffect(() => {
    const t = setTimeout(async () => {
      if (!query.trim()) { setResults([]); return; }
      try {
        setSearching(true);
        const r = await fetch(`${LIST_API}?q=${encodeURIComponent(query)}&page=1&limit=20&admin=1`);
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const j = await r.json();
        // console.log(selectedId, j);
        const items = Array.isArray(j?.items) ? j.items : [];
        setResults(items.map(it => ({
          id: String(it.id ?? it.restaurant_id),
          name: it.name ?? "",
          address: it.address ?? "",
        })));
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  /** 取得單筆 + 舊圖清單 */
  useEffect(() => {
    if (!selectedId) {
      setForm(EMPTY_FORM);
      setExistingImages([]);
      setOneError("");
      clearNewImages();
      return;
    }
    let aborted = false;
    (async () => {
      setLoadingOne(true);
      setOneError("");
      try {
        // 1) 基本資料
        const r = await fetch(`${LIST_API}?ids=${encodeURIComponent(selectedId)}&admin=1`);
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const j = await r.json();
        console.log(selectedId, j);
        const items = Array.isArray(j?.items) ? j.items : Array.isArray(j) ? j : [];
        const target = items[0];
        if (!target) throw new Error("找不到該餐廳資料");
        if (!aborted) setForm(prev => ({ ...EMPTY_FORM, ...normalizeRestaurant(target) }));

        // 2) 舊圖清單（要帶 credentials 才會攜帶 session）
        setLoadingImages(true);
        const ir = await fetch(`${EDIT_API}?action=list_images&restaurant_id=${encodeURIComponent(selectedId)}`, {
          credentials: "include",
        });
        const ij = await ir.json().catch(() => ({ images: [] }));
        if (!aborted) {
          const arr = Array.isArray(ij?.images) ? ij.images : [];
          setExistingImages(arr.map(x => ({ ...x, checked: false })));
        }
      } catch (err) {
        if (!aborted) setOneError(err?.message || "取得餐廳資料失敗");
      } finally {
        if (!aborted) { setLoadingOne(false); setLoadingImages(false); }
      }
    })();
    return () => { aborted = true; };
  }, [selectedId]);

  function clearNewImages() {
    setImages([]); setBase64Images([]); setImagePreviews([]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  /** 欄位變更 */
  function onChange(e) {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors(p => ({ ...p, [name]: "" }));
  }

  /** 菜系多選 */
  function toggleCuisine(c) {
    setForm(prev => {
      const exists = prev.cuisine_type.includes(c);
      const cuisine_type = exists
        ? prev.cuisine_type.filter(x => x !== c)
        : [...prev.cuisine_type, c];
      return { ...prev, cuisine_type };
    });
    if (errors.cuisine_type) setErrors(p => ({ ...p, cuisine_type: "" }));
  }
  function removeCuisine(c) {
    setForm(prev => ({ ...prev, cuisine_type: prev.cuisine_type.filter(x => x !== c) }));
  }

  /** 舊圖勾選刪除 */
  function toggleExistingChecked(image_id) {
    setExistingImages(arr => arr.map(it => it.image_id === image_id ? { ...it, checked: !it.checked } : it));
  }
  const deleteCount = existingImages.filter(x => x.checked).length;

  /** 新圖片處理 */
  function handleImageChange(e) {
    const files = Array.from(e.target.files || []);
    if (files.length > 5) {
      setErrors(p => ({ ...p, images: "最多只能選擇 5 張圖片" })); clearNewImages(); return;
    }
    for (let file of files) {
      if (!file.type.match(/image\/(jpeg|png|webp)/)) {
        setErrors(p => ({ ...p, images: "僅支援 JPG/PNG/WebP 格式" })); clearNewImages(); return;
      }
      if (file.size > 16 * 1024 * 1024) {
        setErrors(p => ({ ...p, images: "單檔不得超過 16MB" })); clearNewImages(); return;
      }
    }
    setErrors(p => ({ ...p, images: "" }));
    setImages(files);

    const previews = [];
    Promise.all(files.map((file, idx) => new Promise(res => {
      const reader = new FileReader();
      reader.onload = ev => { previews[idx] = ev.target.result; res(ev.target.result); };
      reader.readAsDataURL(file);
    }))).then(base64Arr => { setBase64Images(base64Arr); setImagePreviews(previews); });
  }
  function removeImage(i) {
    setImages(arr => arr.filter((_, idx) => idx !== i));
    setBase64Images(arr => arr.filter((_, idx) => idx !== i));
    setImagePreviews(arr => arr.filter((_, idx) => idx !== i));
  }

  /** 驗證（與目前版本一致） */
  function validateForm() {
    const e = {};
    if (!form.id) e.id = "請先選擇一筆餐廳";
    if (!form.name.trim()) e.name = "餐廳名稱為必填";
    if (!form.star) e.star = "米其林星數為必填";
    if (!form.address.trim()) e.address = "地址為必填";
    if (form.cuisine_type.length === 0) e.cuisine_type = "請至少選擇一種菜系";
    if (!form.latitude.trim()) e.latitude = "緯度為必填";
    if (!form.longitude.trim()) e.longitude = "經度為必填";

    const urlOk = (u) => !u || /^(https?:\/\/)?([\w\-]+\.)+[\w\-]+(\/[\w\-._~:/?#[\]@!$&'()*+,;=]*)?$/i.test(u);
    if (!urlOk(form.official_website)) e.official_website = "官方網站網址格式不正確";
    if (!urlOk(form.booking_url)) e.booking_url = "訂位連結網址格式不正確";
    if (!urlOk(form.external_link)) e.external_link = "外部連結網址格式不正確";
    if (!(form.is_active === '0' || form.is_active === '1')) e.is_active = "請選擇顯示狀態";

    setErrors(e);
    return Object.keys(e).length === 0;
  }

  /** 送出（delete_image_ids + images 追加） */
  async function onSubmit(e) {
    e.preventDefault();
    if (isSubmitting) return;
    setSaveMsg(""); setSaveErr("");
    if (!validateForm()) return;

    setIsSubmitting(true);
    try {
      const payload = {
        restaurant_id: Number(form.id),
        name: form.name,
        star: form.star,
        address: form.address,
        cuisine_type: form.cuisine_type.join(""),
        latitude: form.latitude,
        longitude: form.longitude,
        official_website: form.official_website || "",
        booking_url: form.booking_url || "",
        external_link: form.external_link || "",
        description: form.description || "",
        phone: form.phone || "",
        price_range: form.price_range || "",
        is_active: form.is_active === '1' ? 1 : 0,
      };

      const delIds = existingImages.filter(x => x.checked).map(x => x.image_id);
      if (delIds.length) payload.delete_image_ids = delIds;
      if (base64Images.length > 0) payload.images = base64Images;

      const r = await fetch(EDIT_API, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });

      const text = await r.text();
      let j = null; try { j = JSON.parse(text); } catch { }
      if (!r.ok || j?.status === "error" || j?.ok === false) {
        const msg = j?.message || `HTTP ${r.status}`;
        const detail = j?.detail ? `｜${j.detail}` : (text && !j ? `｜${text}` : "");
        throw new Error(msg + detail);
      }

      setSaveMsg(j?.message || "已更新餐廳資料");
      // 重新抓舊圖（讓刪除/新增後結果立刻反映）
      setLoadingImages(true);
      const ir = await fetch(`${EDIT_API}?action=list_images&restaurant_id=${encodeURIComponent(form.id)}`, {
        credentials: "include",
      });
      const ij = await ir.json().catch(() => ({ images: [] }));
      const arr = Array.isArray(ij?.images) ? ij.images : [];
      setExistingImages(arr.map(x => ({ ...x, checked: false })));
      clearNewImages();
    } catch (err) {
      setSaveErr(String(err.message || err));
      console.error("Edit submit error:", err);
    } finally {
      setIsSubmitting(false);
      setLoadingImages(false);
    }
  }

  return (
    <main className="bg-[url('/icons/index0.png')] bg-cover bg-center bg-no-repeat min-h-screen py-5 px-3 md:py-10 md:px-6">
      <div className="max-w-[900px] mx-auto bg-white rounded-xl p-4 md:p-8 shadow-lg">
        {/* 標題區 */}
        <header className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 pb-4 border-b border-gray-200">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold text-gray-800 mb-2">
              {form.id && <span className="text-base text-blue-600 mr-2">ID: {form.id}</span>}
              編輯餐廳
            </h1>
            <p className="text-gray-600">先以關鍵字搜尋並選取一筆餐廳，再進行編輯與儲存</p>
          </div>
          <div className="flex gap-3 mt-4 md:mt-0">
            <button onClick={() => navigate('/restaurantaddform')} className="px-4 py-2 btn-classic">新增餐廳</button>
            <button onClick={() => { sessionStorage.clear(); navigate('/login'); }} className="px-4 py-2 btn-classic">登出</button>
          </div>
        </header>

        {/* ✅ 搜尋區（恢復） */}
        <section className="mb-8 p-4 md:p-5 border border-blue-200 rounded-lg bg-blue-50">
          <label className="block text-sm mb-1 font-bold text-gray-700">搜尋餐廳</label>
          <input
            className="w-full border rounded-lg p-3 focus:outline-none focus:ring-2 border-gray-300 focus:ring-blue-400 bg-white"
            placeholder="輸入餐廳名稱或地址關鍵字（例如：鼎泰豐 / 台北）"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {searching && <div className="text-xs opacity-70 mt-1">搜尋中…</div>}

          {query.trim() !== "" && (
            <div className="mt-2 border rounded-lg divide-y max-h-64 overflow-auto bg-white">
              {results.length === 0 && !searching ? (
                <div className="p-2 text-sm text-gray-500">找不到結果</div>
              ) : (
                results.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => { setSelectedId(r.id); setQuery(""); setResults([]); }}
                    className="w-full text-left p-2 hover:bg-blue-100"
                    title={r.address}
                  >
                    <span className="font-bold mr-2">#{r.id}</span>
                    {r.name}
                    {r.address ? <span className="text-xs text-gray-500 ml-2">{r.address}</span> : null}
                  </button>
                ))
              )}
            </div>
          )}
        </section>

        {/* 單筆載入/錯誤 */}
        {selectedId && <div className="mb-2 text-sm text-gray-600">目前編輯 ID：{selectedId}</div>}
        {loadingOne && <div className="mb-4 text-sm opacity-70">正在載入餐廳資料…</div>}
        {oneError && <div className="mb-4 text-sm text-red-500">資料錯誤：{oneError}</div>}

        {/* 表單（有選到一筆才顯示） */}
        {form.id && (
          <form onSubmit={onSubmit} className="space-y-8">
            {/* 基本資訊 */}
            <section className="space-y-6">
              <h2 className="text-xl font-bold text-gray-800 flex items-center">
                <span className="w-2 h-6 bg-blue-500 rounded mr-3"></span>
                基本資訊
              </h2>

              <div className="space-y-2">
                <label className="block text-sm font-bold text-gray-700">餐廳名稱 <span className="text-red-500">*</span></label>
                <input
                  name="name" value={form.name} onChange={onChange}
                  className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 transition-colors ${errors.name ? "border-red-500 focus:ring-red-500" : "border-gray-300 focus:ring-blue-500"}`}
                  maxLength={100}
                />
                {errors.name && <p className="text-red-500 text-sm">⚠ {errors.name}</p>}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="block text-sm font-bold text-gray-700">米其林星數 <span className="text-red-500">*</span></label>
                  <select
                    name="star" value={form.star} onChange={onChange}
                    className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 transition-colors ${errors.star ? "border-red-500 focus:ring-red-500" : "border-gray-300 focus:ring-blue-500"}`}
                  >
                    <option value="">請選擇</option>
                    {STAR_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                  {errors.star && <p className="text-red-500 text-sm">⚠ {errors.star}</p>}
                </div>
                <div className="space-y-2">
                  <label className="block text-sm font-bold text-gray-700">地址 <span className="text-red-500">*</span></label>
                  <input
                    name="address" value={form.address} onChange={onChange}
                    className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 transition-colors ${errors.address ? "border-red-500 focus:ring-red-500" : "border-gray-300 focus:ring-blue-500"}`}
                    maxLength={200}
                  />
                  {errors.address && <p className="text-red-500 text-sm">⚠ {errors.address}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="block text-sm font-bold text-gray-700">緯度 <span className="text-red-500">*</span></label>
                  <input
                    name="latitude" value={form.latitude} onChange={onChange}
                    className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 transition-colors ${errors.latitude ? "border-red-500 focus:ring-red-500" : "border-gray-300 focus:ring-blue-500"}`}
                    placeholder="25.033964"
                    maxLength={20}
                  />
                  {errors.latitude && <p className="text-red-500 text-sm">⚠ {errors.latitude}</p>}
                </div>
                <div className="space-y-2">
                  <label className="block text-sm font-bold text-gray-700">經度 <span className="text-red-500">*</span></label>
                  <input
                    name="longitude" value={form.longitude} onChange={onChange}
                    className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 transition-colors ${errors.longitude ? "border-red-500 focus:ring-red-500" : "border-gray-300 focus:ring-blue-500"}`}
                    placeholder="121.564472"
                    maxLength={20}
                  />
                  {errors.longitude && <p className="text-red-500 text-sm">⚠ {errors.longitude}</p>}
                </div>
              </div>

              {/* 菜系 */}
              <div className="space-y-2">
                <label className="block text-sm font-bold text-gray-700">菜系 <span className="text-red-500">*</span></label>
                <div className={`border rounded-lg p-3 bg-blue-50 ${errors.cuisine_type ? "border-red-500" : "border-gray-300"}`}>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    {CUISINE_OPTIONS.map(c => (
                      <label key={c} className="inline-flex items-center gap-2">
                        <input type="checkbox" checked={form.cuisine_type.includes(c)} onChange={() => toggleCuisine(c)} className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500" />
                        <span className="text-sm">{c}</span>
                      </label>
                    ))}
                  </div>
                  {form.cuisine_type.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-2 p-2 bg-blue-100 rounded-lg">
                      {form.cuisine_type.map(c => (
                        <span key={c} className="inline-flex items-center px-3 py-1 bg-blue-500 text-white rounded-full text-sm">
                          {c}
                          <button type="button" className="ml-2 text-blue-200 hover:text-white font-bold text-lg leading-none" onClick={() => removeCuisine(c)}>×</button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                {errors.cuisine_type && <p className="text-red-500 text-sm">⚠ {errors.cuisine_type}</p>}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="block text-sm font-bold text-gray-700">顯示狀態 <span className="text-red-500">*</span></label>
                  <div className={`flex gap-6 px-4 py-3 border rounded-lg ${errors.is_active ? 'border-red-500' : 'border-gray-300'}`}>
                    <label className="inline-flex items-center gap-2">
                      <input type="radio" name="is_active" value="1" checked={form.is_active === '1'} onChange={onChange} />
                      <span>顯示於網站</span>
                    </label>
                    <label className="inline-flex items-center gap-2">
                      <input type="radio" name="is_active" value="0" checked={form.is_active === '0'} onChange={onChange} />
                      <span>移除網站顯示</span>
                    </label>
                  </div>
                  {errors.is_active && <p className="text-red-500 text-sm">⚠ {errors.is_active}</p>}
                </div>
              </div>
            </section>

            {/* 圖片：舊圖勾選刪除 + 新圖上傳 */}
            <section className="space-y-6">
              <h2 className="text-xl font-bold text-gray-800 flex items-center">
                <span className="w-2 h-6 bg-green-500 rounded mr-3"></span>
                餐點圖片
              </h2>

              {/* 舊圖清單（可勾選刪除） */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="text-sm font-bold text-gray-700">現有圖片（勾選要刪除的）</div>
                  <div className="text-sm text-gray-600">{loadingImages ? "讀取中…" : `已勾選刪除：${deleteCount} 張`}</div>
                </div>
                {existingImages.length === 0 && !loadingImages && <div className="text-sm text-gray-500">目前沒有圖片</div>}
                {existingImages.length > 0 && (
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                    {existingImages.map(img => (
                      <label key={img.image_id} className="relative cursor-pointer group">
                        <img src={img.url} alt={`img-${img.image_id}`} className={`w-full h-24 object-cover rounded-lg border-2 transition-colors ${img.checked ? "border-red-500" : "border-gray-200 group-hover:border-blue-500"}`} />
                        <input type="checkbox" checked={!!img.checked} onChange={() => toggleExistingChecked(img.image_id)} className="absolute top-2 left-2 w-5 h-5" title="勾選刪除此圖" />
                        <span className="absolute bottom-1 left-1 bg-black/60 text-white text-xs px-1 rounded">#{img.image_id}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              {/* 新圖上傳 */}
              <div className={`border-2 border-dashed rounded-lg p-6 text-center transition-colors ${errors.images ? 'border-red-500 bg-red-50' : 'border-gray-300 hover:border-blue-500 hover:bg-blue-50'}`}>
                <input ref={fileInputRef} type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={handleImageChange} className="hidden" />
                <button type="button" onClick={() => fileInputRef.current?.click()} className="text-blue-600 hover:text-blue-800 font-medium">點擊上傳新圖片（最多 5 張）</button>
                <p className="text-gray-500 text-sm mt-2">上傳的新圖會「追加」於現有圖片後方</p>
              </div>
              {errors.images && <p className="text-red-500 text-sm">⚠ {errors.images}</p>}

              {imagePreviews.length > 0 && (
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mt-2">
                  {imagePreviews.map((src, i) => (
                    <div key={i} className="relative group">
                      <img src={src} alt={`preview-${i}`} className="w-full h-24 object-cover rounded-lg border-2 border-gray-200 group-hover:border-blue-500 transition-colors" />
                      <button type="button" onClick={() => removeImage(i)} className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm hover:bg-red-600 transition-colors">×</button>
                      <div className="absolute bottom-1 left-1 bg-black bg-opacity-50 text-white text-xs px-1 rounded">{i + 1}</div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 連結/其它 */}
            <section className="space-y-6">
              <h2 className="text-xl font-bold text-gray-800 flex items-center">
                <span className="w-2 h-6 bg-purple-500 rounded mr-3"></span>
                連結與其它
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="block text-sm font-bold text-gray-700">官方網站</label>
                  <input name="official_website" value={form.official_website} onChange={onChange} className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 transition-colors ${errors.official_website ? 'border-red-500 focus:ring-red-500' : 'border-gray-300 focus:ring-blue-500'}`} placeholder="https://example.com" />
                  {errors.official_website && <p className="text-red-500 text-sm">⚠ {errors.official_website}</p>}
                </div>
                <div className="space-y-2">
                  <label className="block text-sm font-bold text-gray-700">訂位連結</label>
                  <input name="booking_url" value={form.booking_url} onChange={onChange} className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 transition-colors ${errors.booking_url ? 'border-red-500 focus:ring-red-500' : 'border-gray-300 focus:ring-blue-500'}`} placeholder="https://example.com/booking" />
                  {errors.booking_url && <p className="text-red-500 text-sm">⚠ {errors.booking_url}</p>}
                </div>
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-bold text-gray-700">外部連結</label>
                <input name="external_link" value={form.external_link} onChange={onChange} className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 transition-colors ${errors.external_link ? 'border-red-500 focus:ring-red-500' : 'border-gray-300 focus:ring-blue-500'}`} placeholder="https://example.com/article" />
                {errors.external_link && <p className="text-red-500 text-sm">⚠ {errors.external_link}</p>}
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-bold text-gray-700">餐廳簡介（選填）</label>
                <textarea name="description" value={form.description} onChange={onChange} rows={4} className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y" />
                <div className="text-right text-sm text-gray-500">{form.description.length}/1000</div>
              </div>
            </section>

            {/* 訊息＋提交 */}
            <section className="pt-6 border-t border-gray-200">
              {saveMsg && <div className="text-green-600 text-sm mb-3">{saveMsg}</div>}
              {saveErr && <div className="text-red-500 text-sm mb-3">儲存錯誤：{saveErr}</div>}
              <div className="flex flex-col md:flex-row gap-4 justify-end">
                <button type="submit" disabled={isSubmitting || !form.id} className="px-8 py-3 btn-classic disabled:opacity-50 disabled:cursor-not-allowed font-bold text-lg transition-colors">
                  {isSubmitting ? "提交中..." : "儲存變更"}
                </button>
              </div>
            </section>
          </form>
        )}
      </div>
    </main>
  );
}
