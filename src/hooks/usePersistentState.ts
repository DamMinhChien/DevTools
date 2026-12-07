import { useEffect, useRef, useState } from "react";

const PREFIX = "devtools:";

/**
 * useState nhưng tự lưu vào localStorage (giữ lại khi F5 / quay lại trang).
 * Mọi thao tác storage đều bọc try/catch để không vỡ trong private mode.
 * KHÔNG dùng cho dữ liệu nhạy cảm (secret, private key, mật khẩu).
 */
export function usePersistentState<T>(key: string, initial: T) {
  const storageKey = PREFIX + key;

  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw !== null) return JSON.parse(raw) as T;
    } catch {
      /* ignore */
    }
    return initial;
  });

  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    clearTimeout(timer.current);
    // debounce để không ghi liên tục mỗi lần gõ phím
    timer.current = setTimeout(() => {
      try {
        localStorage.setItem(storageKey, JSON.stringify(value));
      } catch {
        /* ignore (quota / private mode) */
      }
    }, 300);
    return () => clearTimeout(timer.current);
  }, [storageKey, value]);

  return [value, setValue] as const;
}
