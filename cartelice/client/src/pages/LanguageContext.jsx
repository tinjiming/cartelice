import React, { createContext, useContext, useState, useEffect } from "react";

const LanguageContext = createContext();
export const useLanguage = () => useContext(LanguageContext);

export const LanguageProvider = ({ children }) => {
  const [lang, setLang] = useState("zh-TW");

  // 載入 Google Translate 小工具（僅載一次）
  React.useEffect(() => {
    if (window.google?.translate) return;
    window.googleTranslateElementInit = function () {
      new window.google.translate.TranslateElement(
        { pageLanguage: "zh-TW", includedLanguages: "en,zh-TW", autoDisplay: false },
        "google_translate_element"
      );
    };
    const s = document.createElement("script");
    s.src = "https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit";
    s.async = true;
    document.body.appendChild(s);
  }, []);

  // ★ 啟動時先讀 localStorage
  useEffect(() => {
    const saved = localStorage.getItem("appLang");
    if (saved && saved !== lang) {
      setLang(saved);
    }
  }, []);

  // ★ 每次 lang 改變時同步到 localStorage
  useEffect(() => {
    localStorage.setItem("appLang", lang);
  }, [lang]);

  // 啟動時讀取 googtrans cookie，讓 lang 與實際語言一致
  useEffect(() => {
    const m = document.cookie.match(/(?:^|;\s*)googtrans=([^;]+)/);
    if (!m) return; // 沒 cookie 就維持預設 zh-TW
    try {
      const val = decodeURIComponent(m[1]); 
      const segs = val.split("/");
      const to = segs[2] || "";
      if (to && to !== lang) setLang(to);
    } catch {}
  }, []); // 只在第一次掛載時做一次

  // 設定 googtrans cookie，讓小工具切換整站語言
  const setGoogleTransCookie = (from, to) => {
    const host = location.hostname;
    const parts = host.split(".");
    const root = parts.length > 1 ? `.${parts.slice(-2).join(".")}` : host; // 支援子網域
    const value = `/${from}/${to}`;
    // 同時設兩個 domain 以提升成功率
    document.cookie = `googtrans=${value}; path=/; domain=${root}`;
    document.cookie = `googtrans=${value}; path=/`;
  };

  // 切換語言
  const toggleLanguage = () => {
    const next = lang === "zh-TW" ? "en" : "zh-TW";
    setLang(next);
    setGoogleTransCookie("zh-TW", next);
    // 讓小工具實際作用在整個 DOM（最保險的方式）
    window.location.reload();
  };


  // 模擬 Google 翻譯 API
  const translateText = async (text) => {
    try {
      const res = await fetch("/api/translate.php", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ q: text, target: lang }),
        credentials: "include",
      });
      const data = await res.json();
      return data?.translatedText || text;
    } catch (err) {
      console.error("翻譯失敗:", err);
      return text;
    }
  };

  // 整合「移除 Google 翻譯工具列」的邏輯
  useEffect(() => {
    const removeBanner = () => {
      const iframe = document.querySelector(".goog-te-banner-frame");
      if (iframe) {
        iframe.remove(); // 移除 iframe
      }
      document.body.style.top = "0px"; // 確保 body 不會被推下去
      
    };

    // 先嘗試移除一次
    removeBanner();

    // 監聽 DOM 變化，如果 Google 又插入工具列就移掉
    const observer = new MutationObserver(removeBanner);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => observer.disconnect();
  }, []);

  return (
    <LanguageContext.Provider value={{ lang, toggleLanguage, translateText }}>
      {children}
    </LanguageContext.Provider>
  );
};
