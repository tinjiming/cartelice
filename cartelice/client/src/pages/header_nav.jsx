import { useState, useRef } from "react";
import { useLocation } from "react-router-dom";
import NewsPanel from "./newspanel";
import RankPanel from "./rankpanel";

// 排行榜按鈕
function ChartsButton({ isIndex, onClick, buttonRef, t }) {
  return (
    <button
      ref={buttonRef}
      onClick={onClick}
      className={
        isIndex
          ? "the_charrts  bg-board_d hover:bg-board_l"
          : "the_charrts  bg-board_l hover:bg-board_d hover:text-board_l group"
      }
      style={{ top: `calc(var(--header-height) + 15px)` }}
    >
      <div className="mt-3 mb-3">
        <h4 className="[writing-mode:vertical-rl] [letter-spacing:0.3em]">
          排行榜
        </h4>
      </div>
      <div className="relative mb-3 w-[12px] h-[10px] md:w-[17px] md:h-[14.2px]">
        {isIndex ? (
          <img
            src="/icons/board_burger.png"
            className="absolute inset-0 duration-300 ease-in-out"
          />
        ) : (
          <>
            <img
              src="/icons/board_burger.png"
              className="absolute inset-0 transition-opacity duration-300 ease-in-out opacity-100 group-hover:opacity-0"
            />
            <img
              src="/icons/board_burger_hover.png"
              className="absolute inset-0 transition-opacity duration-300 ease-in-out opacity-0 group-hover:opacity-100"
            />
          </>
        )}
      </div>
    </button>
  );
}

// Navbar 主元件
function H_Navbar({ userDistrict }) {
  const location = useLocation();
  const isIndex = location.pathname === "/";
  const [openNews, setOpenNews] = useState(false);
  const [openRank, setOpenRank] = useState(false);
  const rankBtnRef = useRef(null);
  const isBackStage =
    location.pathname.startsWith("/restaurantbackstage") ||
    location.pathname.startsWith("/restaurantaddform") ||
    location.pathname.startsWith("/restauranteditform");

  if (isBackStage) {
    return null; // 什麼都不顯示
  }

  return (
    <div className="relative items-center justify-between bg-transparent z-50">
      {/* 最新消息 */}
      <button
        className="news-btn icon-btn-rwd"
        style={{ top: `calc(var(--header-height) + 15px)` }}
        onClick={() => setOpenNews((o) => !o)}
      >
        <img
          src="/icons/icon_news.png"
          className="icon opacity-100 hover:opacity-0"
        />
        <img
          src="/icons/icon_news_hover.png"
          className="icon opacity-0 hover:opacity-100"
        />
      </button>

      {/* 最新消息懸浮窗 */}
      <NewsPanel
        isOpen={openNews}
        onClose={() => setOpenNews(false)}
        district={userDistrict}
      />

      {/* 排行榜 */}
      <ChartsButton
        isIndex={isIndex}
        buttonRef={rankBtnRef}
        onClick={() => setOpenRank((o) => !o)}
      />

      {/* 排行榜懸浮窗 */}
      {openRank && (
        <RankPanel
          buttonRef={rankBtnRef}
          onClose={() => setOpenRank(false)}
        />
      )}

    </div>
  );
}

export default H_Navbar;

// function H_Navbar() {
//   const location = useLocation();

//   // 判斷現在是不是在首頁
//   const isIndex = location.pathname === "/";
//   // 首頁多加 60px，非首頁多加 10px
//   const baseTop = isIndex ? 60 : 10; 

//   return (
//     <div className="relative items-center justify-between bg-transparent z-50">
//       {isIndex ? (
//         // 首頁nav
//         <>
//           {/* 最新消息 */}
//           <button className="news-btn icon-btn-rwd"
//           style={{ top: `calc(var(--header-height) + ${baseTop}px)` }}>
//             {/* default 最新消息 */}
//             <img src="/icons/icon_news.png"
//               className="icon opacity-100 hover:opacity-0" />
//             {/* hover 最新消息 */}
//             <img src="/icons/icon_news_hover.png"
//               className="icon opacity-0 hover:opacity-100" />
//           </button>
//           {/* 排行榜 */}
//           <button className="the_charrts bg-board_d hover:bg-board_l"
//           style={{ top: `calc(var(--header-height) + ${baseTop}px)` }}>
//             <div className="mt-0 mb-3">
//               <h4>
//                 排
//               </h4>
//               <h4>
//                 行
//               </h4>
//               <h4>
//                 榜
//               </h4>
//             </div>
//             <div className="relative w-[12px] h-[10px] md:w-[17px] md:h-[14.2px]">
//               <img
//                 src="/icons/board_burger.png"
//                 className="absolute inset-0 duration-300 ease-in-out"
//               />
//             </div>
//           </button>
//         </>
//       ) : (
//         // 非首頁nav
//         <>
//           {/* 最新消息 */}
//           <button className="news-btn icon-btn-rwd"
//           style={{ top: `calc(var(--header-height) + ${baseTop}px)` }}>
//             {/* default 最新消息 */}
//             <img src="/icons/icon_news.png"
//               className="icon opacity-100 hover:opacity-0" />
//             {/* hover 最新消息 */}
//             <img src="/icons/icon_news_hover.png"
//               className="icon opacity-0 hover:opacity-100" />
//           </button>
//           {/* 排行榜 */}
//           <button className="the_charrts bg-board_l hover:bg-board_d hover:text-board_l group"
//           style={{ top: `calc(var(--header-height) + ${baseTop}px)` }}>
//             <div className="mt-0 mb-3">
//               <h4>
//                 排
//               </h4>
//               <h4>
//                 行
//               </h4>
//               <h4>
//                 榜
//               </h4>
//             </div>
//             <div className="relative w-[12px] h-[10px] md:w-[17px] md:h-[14.2px]">
//               <img
//                 src="/icons/board_burger.png"
//                 className="absolute inset-0 transition-opacity duration-300 ease-in-out opacity-100 group-hover:opacity-0"
//               />
//               <img
//                 src="/icons/board_burger_hover.png"
//                 className="absolute inset-0 transition-opacity duration-300 ease-in-out opacity-0 group-hover:opacity-100"
//               />
//             </div>
//           </button>
//         </>
//       )}
//     </div>
//   );
// };