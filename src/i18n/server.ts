import i18next, { type TFunction } from "i18next";
import { defaultLocale, type Locale } from "./config";
import { resources } from "./resources";

export type T = TFunction;

/** Dùng trong file .astro (build tĩnh): const t = getT(locale, "home") */
export function getT(locale: Locale, ns: string | string[] = "common"): T {
  const instance = i18next.createInstance();
  void instance.init({
    resources,
    lng: locale,
    fallbackLng: defaultLocale,
    defaultNS: "common",
    ns: Object.keys(resources[locale] ?? {}),
    interpolation: { escapeValue: false },
    initAsync: false,
    returnNull: false,
  });
  return instance.getFixedT(locale, ns) as T;
}
