export const locales = ["vi", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "vi";

/** Tên hiển thị của từng ngôn ngữ (luôn viết bằng chính ngôn ngữ đó) */
export const localeNames: Record<Locale, string> = { vi: "Tiếng Việt", en: "English" };
/** Mã dùng cho og:locale / hreflang */
export const localeTags: Record<Locale, { og: string; bcp47: string }> = {
  vi: { og: "vi_VN", bcp47: "vi-VN" },
  en: { og: "en_US", bcp47: "en-US" },
};

export const LANG_STORAGE_KEY = "devtools-lang";

export const isLocale = (v: unknown): v is Locale => locales.includes(v as Locale);

/** Lấy locale từ đường dẫn: /en/base64 -> "en", /base64 -> "vi" */
export function localeFromPath(pathname: string): Locale {
  const seg = pathname.split("/")[1];
  return isLocale(seg) && seg !== defaultLocale ? seg : defaultLocale;
}

/** Bỏ tiền tố ngôn ngữ: /en/base64 -> /base64 */
export function stripLocale(pathname: string): string {
  const m = pathname.match(/^\/(\w{2})(\/|$)/);
  if (m && isLocale(m[1]) && m[1] !== defaultLocale) return pathname.slice(m[1].length + 1) || "/";
  return pathname || "/";
}

/** Ghép tiền tố ngôn ngữ vào đường dẫn nội bộ: localePath("en", "/base64") -> /en/base64 */
export function localePath(locale: Locale, path = "/"): string {
  const clean = stripLocale(path.startsWith("/") ? path : `/${path}`);
  if (locale === defaultLocale) return clean;
  return clean === "/" ? `/${locale}` : `/${locale}${clean}`;
}

/** Dùng cho getStaticPaths của các trang `src/pages/[...lang]/*.astro` */
export function localeStaticPaths() {
  return locales.map((l) => ({ params: { lang: l === defaultLocale ? undefined : l } }));
}
