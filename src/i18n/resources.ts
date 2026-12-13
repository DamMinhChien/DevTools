import type { Locale } from "./config";

/**
 * Gom mọi file `locales/<locale>/<namespace>.json` thành resources của i18next.
 * Thêm ngôn ngữ/namespace mới chỉ cần thêm file JSON, không phải sửa code ở đây.
 */
const files = import.meta.glob("./locales/*/*.json", { eager: true, import: "default" }) as Record<
  string,
  Record<string, unknown>
>;

export const resources: Record<string, Record<string, Record<string, unknown>>> = {};
for (const [path, data] of Object.entries(files)) {
  const m = path.match(/\.\/locales\/([^/]+)\/([^/]+)\.json$/);
  if (!m) continue;
  (resources[m[1]] ??= {})[m[2]] = data;
}

export type { Locale };
