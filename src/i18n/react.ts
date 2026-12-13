import i18next from "i18next";
import { initReactI18next } from "react-i18next";
import { defaultLocale, isLocale, localeFromPath, type Locale } from "./config";
import { resources } from "./resources";

/** Locale của trang hiện tại, lấy từ <html lang> (do layout đặt) hoặc từ URL */
export function currentLocale(): Locale {
  if (typeof document === "undefined") return defaultLocale;
  const attr = document.documentElement.lang;
  return isLocale(attr) ? attr : localeFromPath(window.location.pathname);
}

// Mỗi React island là một root riêng nhưng dùng chung 1 instance i18next đã khởi tạo đồng bộ
if (!i18next.isInitialized) {
  void i18next.use(initReactI18next).init({
    resources,
    lng: currentLocale(),
    fallbackLng: defaultLocale,
    defaultNS: "common",
    ns: Object.keys(resources[defaultLocale] ?? {}),
    interpolation: { escapeValue: false },
    initAsync: false,
    returnNull: false,
  });
}

export { useTranslation, Trans } from "react-i18next";
export { i18next };
