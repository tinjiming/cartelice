import React, { useEffect, useState } from "react";
import H_Navbar from "../src/pages/header_nav";
import { renderToString } from "react-dom/server";
import InfoWindow from "./pages/infowindow";
import Footer from "./pages/footer";
import { useHistory } from "./pages/historycontext";
import { createRoot } from "react-dom/client";


/** ====== API（走 Vite proxy → /api） ====== */
const API = "/api";
async function getJSON(url) {
  const r = await fetch(url);
  const j = await r.json();
  if (j.ok) return j.data;
  if (Array.isArray(j.items)) return j.items;
  throw new Error(j?.error?.message || "API 錯誤");
}
async function postJSON(url, body) {
  const r = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const j = await r.json();
  if (!j.ok) throw new Error(j?.error?.message || "API 錯誤");
  return j.data;
}
const api = {
  listRestaurants: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return getJSON(`${API}/restaurants?${qs}`);
  },
  recordVisit: (restaurant_id) => postJSON(`${API}/visits`, { restaurant_id }),
  buyTicket: (restaurant_id, price) =>
    postJSON(`${API}/tickets`, { restaurant_id, price }),
};

/** ====== Google Maps 載入器 ====== */
const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
function getCurrentLang() {
  return localStorage.getItem("appLang") || "zh-TW";
}

function loadGoogleMaps() {
  if (window.google && window.google.maps) {
    return Promise.resolve(window.google.maps);
  }
  if (window.__gmapsLoaderPromise) return window.__gmapsLoaderPromise;

  window.__gmapsLoaderPromise = new Promise((resolve, reject) => {
    const SCRIPT_ID = "gmaps-js";
    let script = document.getElementById(SCRIPT_ID);

    const onLoad = () => resolve(window.google.maps);
    const onError = (e) => reject(e);

    if (!script) {
      script = document.createElement("script");
      script.id = SCRIPT_ID;

      // 語言與區域
      const LANG = getCurrentLang();
      const REGION = LANG === "zh-TW" ? "TW" : "US";

      script.src = `https://maps.googleapis.com/maps/api/js?key=${GOOGLE_MAPS_API_KEY}&v=weekly&libraries=marker&language=${LANG}&region=${REGION}`;
      script.async = true;
      script.defer = true;
      script.onload = onLoad;
      script.onerror = onError;
      document.head.appendChild(script);
    } else {
      script.addEventListener("load", onLoad, { once: true });
      script.addEventListener("error", onError, { once: true });
    }
  });
  return window.__gmapsLoaderPromise;
}


/** ====== 地圖元件 ====== */
const MapComponent = ({ setUserDistrict }) => {
  const [userLocation, setUserLocation] = useState(null);
  const { setHistory } = useHistory();

  const directionsServiceRef = React.useRef(null);
  const directionsRendererRef = React.useRef(null);
  const userLocationRef = React.useRef(null);


  useEffect(() => {
    let cancelled = false;
    let map, infoWindow, userMarker;
    const params = new URLSearchParams(window.location.search);
    const focusId = params.get("focus");


    async function init() {
      const maps = await loadGoogleMaps();
      if (cancelled) return;

      const defaultLocation = { lat: 25.033, lng: 121.5654 };
      map = new maps.Map(document.getElementById("map"), {
        zoom: 13,
        center: defaultLocation,
        mapId: "你的地圖ID",
        mapTypeControl: false,   // 「地圖/衛星」
        streetViewControl: false, // 小黃人
        fullscreenControl: false,  // 全螢幕
        zoomControl: false,        // 縮放
      });
      infoWindow = new maps.InfoWindow();
      directionsServiceRef.current = new maps.DirectionsService();
      directionsRendererRef.current = new maps.DirectionsRenderer({
        suppressMarkers: true, // 關閉預設的 A/B 標記
      });
      directionsRendererRef.current.setMap(map);

      const geocoder = new maps.Geocoder();

      // ========== 使用者定位處理 ==========
      const LAST_KNOWN_KEY = "lastKnownUserLoc";
      let isFirstCenterDone = false; // 控制只在「沒帶 focusId」時自動置中一次

      function applyUserLoc(userLoc) {
        setUserLocation(userLoc);
        userLocationRef.current = userLoc;
        try { localStorage.setItem(LAST_KNOWN_KEY, JSON.stringify(userLoc)); } catch { }
        if (!userMarker) {
          userMarker = new maps.Marker({
            position: userLoc,
            map,
            title: "您的位置",
            icon: "https://maps.google.com/mapfiles/ms/icons/blue-dot.png",
          });
        } else {
          userMarker.setPosition(userLoc);
        }
        // 只有沒帶 focusId 且第一次，才自動置中
        if (!focusId && !isFirstCenterDone) {
          map.setCenter(userLoc);
          isFirstCenterDone = true;
        }
      }

      // 專門用來清導航線
      function clearDirections() {
        if (directionsRendererRef.current) {
          directionsRendererRef.current.setDirections({ routes: [] });
        }
        const resultEl = document.getElementById("nav-result");
        if (resultEl) resultEl.innerHTML = "";
      }

      // 共用：綁定 InfoWindow 關閉/點地圖 → 清導航
      function bindClearDirections(infoWindow, map) {
        // 點地圖空白處
        const mapClickListener = map.addListener("click", () => {
          infoWindow.close();
          clearDirections();
          google.maps.event.removeListener(mapClickListener); // 避免重複
        });

        // InfoWindow 關閉
        infoWindow.addListener("closeclick", () => {
          clearDirections();
        });
      }

      // 共用：綁定導航
      function bindNavEvent(infoWindow, r) {
        google.maps.event.addListenerOnce(infoWindow, "domready", () => {
          const navBtn = document.getElementById("btn-nav");
          const navMode = document.getElementById("nav-mode");

          navBtn?.addEventListener("click", () => {
            const mode = navMode?.value || "DRIVING";
            navigateTo(r.latitude, r.longitude, mode);
          });
        });
      }


      // 「目前位置」按鈕
      const locationButton = document.createElement("button");
      locationButton.textContent = "📍 目前位置";
      locationButton.classList.add("bg-white", "p-2", "rounded-md", "shadow-md", "m-2");

      locationButton.addEventListener("click", () => {
        let loc = userLocationRef.current;
        if (!loc) {
          try {
            const cached = JSON.parse(localStorage.getItem(LAST_KNOWN_KEY) || "null");
            if (cached && typeof cached.lat === "number" && typeof cached.lng === "number") {
              loc = { lat: Number(cached.lat), lng: Number(cached.lng) };
            }
          } catch { }
        }

        if (loc) {
          map.setCenter(loc);
          map.setZoom(15);
        } else {
          locationButton.textContent = "📍 定位中…";
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              const userLoc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
              applyUserLoc(userLoc);
              map.setCenter(userLoc);
              map.setZoom(15);
              locationButton.textContent = "📍 目前位置";
            },
            () => { alert("尚未取得定位"); locationButton.textContent = "📍 目前位置"; },
            { enableHighAccuracy: false, timeout: 7000, maximumAge: 120000 }
          );
        }
      });
      map.controls[maps.ControlPosition.RIGHT_BOTTOM].push(locationButton);

      // 冷啟 → 先畫快取位置（不置中）
      try {
        const cached = JSON.parse(localStorage.getItem(LAST_KNOWN_KEY) || "null");
        if (cached && typeof cached.lat === "number" && typeof cached.lng === "number") {
          const userLoc = { lat: Number(cached.lat), lng: Number(cached.lng) };
          setUserLocation(userLoc);
          userLocationRef.current = userLoc;
          userMarker = new maps.Marker({
            position: userLoc,
            map,
            title: "您的位置",
            icon: "https://maps.google.com/mapfiles/ms/icons/blue-dot.png",
          });
        }
      } catch { }

      // 一載入就立刻抓一次位置（允許快取）
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const userLoc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          applyUserLoc(userLoc);
        },
        (err) => console.warn("取得定位失敗：", err),
        { enableHighAccuracy: false, timeout: 8000, maximumAge: 120000 }
      );

      // 持續監聽 → 更新藍點，但不會自動置中
      navigator.geolocation.watchPosition(
        (pos) => {
          const userLoc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setUserLocation(userLoc);
          userLocationRef.current = userLoc;
          try { localStorage.setItem(LAST_KNOWN_KEY, JSON.stringify(userLoc)); } catch { }
          if (userMarker) userMarker.setPosition(userLoc);
        },
        (err) => console.warn("watch 定位失敗：", err),
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 }
      );
      // ========== 使用者定位處理結束 ==========

      // 專門用來清導航線
      function clearDirections() {
        if (directionsRendererRef.current) {
          directionsRendererRef.current.setDirections({ routes: [] });
        }
        const resultEl = document.getElementById("nav-result");
        if (resultEl) resultEl.innerHTML = "";
      }

      // 最新消息懸浮框內的地區顯示
      map.addListener("idle", () => {
        const center = map.getCenter();
        if (!center) return;

        geocoder.geocode({ location: center.toJSON() }, (results, status) => {
          if (status === "OK" && results[0]) {
            let city = "";
            let district = "";
            results[0].address_components.forEach((c) => {
              if (c.types.includes("administrative_area_level_1")) city = c.long_name;
              if (c.types.includes("administrative_area_level_2")) district = c.long_name;
            });

            if (city && district) {
              setUserDistrict(`${city}${district}`);
            } else if (city) {
              setUserDistrict(city);
            } else {
              setUserDistrict("未知地區");
            }
          } else {
            setUserDistrict("未知地區");
          }
        });
      });


      // 讀餐廳清單
      const list = await api.listRestaurants({ limit: 200 });

      // 畫 Marker -> 以資料庫r.star判斷
      const AdvancedMarker = maps.marker && maps.marker.AdvancedMarkerElement;
      list.forEach((r) => {
        if (r.is_active != 1) return;

        const pos = r.latitude && r.longitude
          ? { lat: Number(r.latitude), lng: Number(r.longitude) }
          : null;
        if (!pos) return;

        let marker;
        let markerIcon =
          r.star == 0
            ? "/icons/marker_bibi.png"
            : r.star > 0
              ? "/icons/marker_michelin.png"
              : null;

        if (AdvancedMarker) {
          marker = new AdvancedMarker({
            map,
            position: pos,
            title: r.name,
            content: markerIcon
              ? Object.assign(document.createElement("img"), {
                src: markerIcon,
                style: "width:27px;height:35px;",
              })
              : undefined,
          });
        } else {
          marker = new maps.Marker({
            map,
            position: pos,
            title: r.name,
            icon: markerIcon,
          });
        }


        // 點 Marker → 開 InfoWindow
        const html = renderToString(
          <InfoWindow r={r} />
        );

        marker.addListener("click", () => {
          const container = document.createElement("div");
          const root = createRoot(container);
          root.render(<InfoWindow r={r} />);

          infoWindow.setContent(container);
          infoWindow.open({ anchor: marker, map });

          // 把點擊紀錄存到 history
          setHistory((prev) => [
            { name: r.name, id: r.id, time: Date.now() },
            ...prev,
          ].slice(0, 50));

          bindClearDirections(infoWindow, map);
          bindNavEvent(infoWindow, r);
        });

        // 新增：如果 focusId 有值且等於此餐廳 id，則自動開啟 InfoWindow並置中
        if (focusId && String(r.id) === String(focusId)) {
          setTimeout(() => {
            const container = document.createElement("div");
            const root = createRoot(container);
            root.render(<InfoWindow r={r} />);
            infoWindow.setContent(container);
            infoWindow.open({ anchor: marker, map });
            map.setCenter(pos); // 置中到該地標

            bindNavEvent(infoWindow, r);
            bindClearDirections(infoWindow, map);
          }, 500);
        }

      });
    }

    init().catch((err) => {
      console.error("初始化地圖失敗：", err);
      const el = document.getElementById("map");
      if (el) el.innerHTML = '<div class="m-3 text-red-600">地圖載入失敗</div>';
    });

    return () => {
      cancelled = true;
    };
  }, []);

  // navigateTo 路線規劃(導航)
  function navigateTo(destLat, destLng, mode = "DRIVING") {
    const origin = userLocationRef.current;
    if (!origin) {
      alert("尚未取得定位");
      return;
    }

    const destination = { lat: Number(destLat), lng: Number(destLng) };

    directionsServiceRef.current.route(
      {
        origin,
        destination,
        travelMode: window.google.maps.TravelMode[mode],
      },
      (result, status) => {
        const resultEl = document.getElementById("nav-result");
        if (status === "OK") {
          directionsRendererRef.current.setDirections(result);

          const leg = result.routes[0].legs[0];
          const distance = leg.distance.text;
          const duration = leg.duration.text;

          if (resultEl) {
            let html = `距離：${distance} 時間：約 ${duration} `;

            // 如果是大眾運輸，把每段路線列出來
            if (mode === "TRANSIT") {
              html += "<div class='mt-2'><b>搭乘路線：</b><ul class='list-disc pl-4'>";
              leg.steps.forEach((step) => {
                if (step.travel_mode === "TRANSIT" && step.transit) {
                  const line = step.transit.line;
                  const vehicle = line.vehicle?.name || "";
                  const shortName = line.short_name || line.name || "";
                  const dep = step.transit.departure_stop.name;
                  const arr = step.transit.arrival_stop.name;
                  const stops = step.transit.num_stops;

                  html += `<li> ${vehicle} ${shortName}：${dep} → ${arr}（共 ${stops} 站）</li> `;
                }
              });
              html += "</ul></div>";
            }

            resultEl.innerHTML = html;
          }

        } else {
          if (resultEl) resultEl.innerHTML = "導航失敗：" + status;
        }
      }
    );
  }


  return <div id="map" className="w-full h-full"></div>;
};

/** ====== 頁面 ====== */
const HomeIndex = () => {
  const [userDistrict, setUserDistrict] = useState("");

  return (
    <div className="flex flex-col h-[calc(100vh-60px)]">
      <H_Navbar userDistrict={userDistrict} />
      <div className="flex-1 relative">
        <MapComponent setUserDistrict={setUserDistrict} />
      </div>
      <Footer />
    </div>
  );
};


export default HomeIndex;