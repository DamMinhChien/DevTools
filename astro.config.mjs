// @ts-check
import { fileURLToPath } from "node:url";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import { defineConfig } from "astro/config";

// https://astro.build/config
export default defineConfig({
  // Bắt buộc để sinh canonical URL và sitemap
  site: "https://dev-tools-chi-one.vercel.app",
  // Xuất HTML tĩnh (SSG) - mỗi công cụ là một file .html riêng
  output: "static",
  // /base64 -> base64.html (Vercel `cleanUrls` phục vụ đúng /base64)
  build: { format: "file" },
  trailingSlash: "never",
  integrations: [
    react(),
    sitemap({
      // Sinh <xhtml:link hreflang> cho từng cặp trang vi/en
      i18n: { defaultLocale: "vi", locales: { vi: "vi-VN", en: "en-US" } },
    }),
  ],
  vite: {
    resolve: {
      alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
    },
  },
});
