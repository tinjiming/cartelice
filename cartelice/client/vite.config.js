// vite.config.js
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 8888,
    allowedHosts: [
      '28ded07422de.ngrok-free.app', // 加上 ngrok 提供的 URL
    ],
    proxy: {
      // === Restaurants ===
      "/api/restaurants.php": {
        target: "http://localhost:8000",
        changeOrigin: true,
        rewrite: (p) => {
          const u = new URL("http://x" + p);
          return "/restaurants.php" + u.search;
        },
      },
      "/api/restaurants": {
        target: "http://localhost:8000",
        changeOrigin: true,
        rewrite: (p) => {
          const u = new URL("http://x" + p);
          return "/restaurants.php" + u.search;
        },
      },

      // === Images stream ===
      "/api/images.php": {
        target: "http://localhost:8000",
        changeOrigin: true,
        rewrite: (p) => {
          const u = new URL("http://x" + p);
          return "/images.php" + u.search;
        },
      },

      // === Ticket ===
      "/api/ticket.php": {
        target: "http://localhost:8000",
        changeOrigin: true,
        rewrite: (p) => {
          const u = new URL("http://x" + p);
          return "/ticket.php" + u.search;
        },
      },
      "/api/ticket": {
        target: "http://localhost:8000",
        changeOrigin: true,
        rewrite: (p) => {
          const u = new URL("http://x" + p);
          return "/ticket.php" + u.search;
        },
      },

      // 若你的圖片也走 /restaurant-images/ 靜態目錄
      "/restaurant-images": {
        target: "http://localhost:8000",
        changeOrigin: true,
      },

      // === Auth ===
      "/api/auth.php": {
        target: "http://localhost:8000",
        changeOrigin: true,
        rewrite: (p) => {
          const u = new URL("http://x" + p);
          return "/auth.php" + u.search;
        },
      },

      // === Favorite（新增；同時相容單數/複數、帶不帶 .php）===
      "/api/favorite.php": {
        target: "http://localhost:8000",
        changeOrigin: true,
        rewrite: (p) => {
          const u = new URL("http://x" + p);
          return "/favorite.php" + u.search;
        },
      },
      "/api/favorite": {
        target: "http://localhost:8000",
        changeOrigin: true,
        rewrite: (p) => {
          const u = new URL("http://x" + p);
          return "/favorite.php" + u.search;
        },
      },
      "/api/favorites": {
        target: "http://localhost:8000",
        changeOrigin: true,
        rewrite: (p) => {
          const u = new URL("http://x" + p);
          return "/favorite.php" + u.search;
        },
      },
      "/api/restaurantsdetail.php": {
        target: "http://localhost:8000",
        changeOrigin: true,
        rewrite: (p) =>
          "/restaurantsdetail.php" + new URL("http://x" + p).search,
      },
      "/api/reviews.php": {
        target: "http://localhost:8000",
        changeOrigin: true,
        rewrite: (p) => "/reviews.php" + new URL("http://x" + p).search,
      },
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''), // 去掉 /api 前綴
      },
      '/payment': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      "/api/views.php": {
        target: "http://localhost:8000",
        changeOrigin: true,
        rewrite: (p) => "/views.php" + new URL("http://x" + p).search,
      },
      // === News ===
      "/api/news.php": {
        target: "http://localhost:8000",
        changeOrigin: true,
        rewrite: (path) => {
          const i = path.indexOf("?");
          const qs = i >= 0 ? path.slice(i) : "";
          return "/news.php" + qs;
        },
      },

      "/api/news": {
        target: "http://localhost:8000",
        changeOrigin: true,
        rewrite: (p) => {
          const u = new URL("http://x" + p);
          return "/public/news.php" + u.search;
        },
      },

      // === Rank ===
      "/api/rank.php": {
        target: "http://localhost:8000",
        changeOrigin: true,
        rewrite: (p) => "/rank.php",
      },

      "/api/rank": {
        target: "http://localhost:8000",
        changeOrigin: true,
        rewrite: (p) => {
          const u = new URL("http://x" + p);
          return "/public/rank.php" + u.search;
        },
      },
    },
  },
});
