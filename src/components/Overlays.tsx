import { useEffect } from "react";
import { useHotkeys } from "react-hotkeys-hook";
import { useAppStore } from "../store/useAppStore";
import CommandPalette from "./CommandPalette";
import ContactModal from "./ContactModal";
import FallingEffect from "./FallingEffect";

/** Island toàn cục: đồng bộ theme, phím tắt Ctrl+K, các modal và hiệu ứng rơi. */
export default function Overlays() {
  const { theme, setSearchOpen, isFallingEffectActive } = useAppStore();

  // Đồng bộ class dark/light lên <html>
  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove("light", "dark");
    if (theme === "system") {
      root.classList.add(window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
      return;
    }
    root.classList.add(theme);
  }, [theme]);

  // Ctrl+K / Cmd+K mở tìm kiếm
  useHotkeys("mod+k", (e) => {
    e.preventDefault();
    setSearchOpen(true);
  });

  return (
    <>
      <CommandPalette />
      <ContactModal />
      <FallingEffect active={isFallingEffectActive} />
    </>
  );
}
