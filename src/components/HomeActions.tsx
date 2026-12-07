import { useAppStore } from "../store/useAppStore";

/** Ô tìm kiếm ở hero trang chủ, mở Command Palette. */
export function HomeSearchButton() {
  const setSearchOpen = useAppStore((s) => s.setSearchOpen);
  return (
    <button
      onClick={() => setSearchOpen(true)}
      className="mx-auto w-full max-w-xl flex items-center gap-3 rounded-full border border-border bg-card px-6 py-4 text-left text-muted-foreground shadow-lg shadow-primary/5 hover:border-primary/50 hover:shadow-xl hover:shadow-primary/10 transition-all"
    >
      <span className="material-symbols-outlined text-[22px]">search</span>
      <span className="flex-1">Tìm công cụ (JSON, hash, base64, xóa nền...)</span>
      <kbd className="hidden sm:inline rounded-md border border-border bg-muted px-2 py-0.5 text-xs font-semibold">
        Ctrl K
      </kbd>
    </button>
  );
}

/** Nút "Góp ý / Báo lỗi" ở footer, mở ContactModal. */
export function ContactButton() {
  const setContactOpen = useAppStore((s) => s.setContactOpen);
  return (
    <button
      onClick={() => setContactOpen(true)}
      className="px-5 py-2.5 text-white font-semibold rounded-full bg-gradient-to-r from-violet-500 to-indigo-500 shadow-md shadow-violet-500/25 hover:opacity-95 transition-opacity flex items-center gap-2"
    >
      <span className="material-symbols-outlined text-lg">mail</span>
      Góp ý / Báo lỗi
    </button>
  );
}
