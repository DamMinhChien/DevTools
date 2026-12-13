/**
 * Cache bền vững cho model AI (hàng chục đến vài trăm MB) bằng Cache Storage API.
 * HTTP cache của trình duyệt có thể bị xóa bất cứ lúc nào và phụ thuộc header của CDN,
 * còn Cache Storage chỉ bị xóa khi người dùng xóa dữ liệu trang (hoặc hết dung lượng,
 * trừ khi đã xin quyền persist).
 */
const CACHE_NAME = "devtools-ai-models-v1";
const MODEL_HOSTS = ["https://staticimgly.com/"];

let installed = false;

const isModelUrl = (url: string) => MODEL_HOSTS.some((h) => url.startsWith(h));

/** Bọc window.fetch: URL của model đi qua Cache Storage, các URL khác giữ nguyên. */
export function installModelCache() {
  if (installed || typeof window === "undefined" || !("caches" in window)) return;
  installed = true;

  // Xin trình duyệt không tự dọn dữ liệu này khi thiếu dung lượng
  void navigator.storage?.persist?.().catch(() => {});

  const nativeFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!isModelUrl(url) || (init?.method && init.method !== "GET")) return nativeFetch(input, init);

    try {
      const cache = await caches.open(CACHE_NAME);
      const hit = await cache.match(url);
      if (hit) return hit;
      const res = await nativeFetch(input, init);
      if (res.ok && res.status === 200) {
        // Ghi cache song song với việc trả stream cho người gọi (giữ nguyên progress)
        void cache.put(url, res.clone()).catch(() => {});
      }
      return res;
    } catch {
      return nativeFetch(input, init);
    }
  };
}

/** Đã có model nào trong cache chưa (dùng để báo "khởi động" thay vì "đang tải") */
export async function hasCachedModels(): Promise<boolean> {
  if (typeof window === "undefined" || !("caches" in window)) return false;
  try {
    return await caches.has(CACHE_NAME);
  } catch {
    return false;
  }
}
