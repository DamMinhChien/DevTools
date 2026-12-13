import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useMemo } from "react";
import { getToolCategories } from "../config/tools";
import { useTranslation, currentLocale } from "../i18n/react";
import { LANG_STORAGE_KEY, localeNames, localePath, stripLocale, type Locale } from "../i18n/config";
import { useAppStore } from "../store/useAppStore";
import { SimpleTooltip } from "./ui/tooltip";

function Link({ to, className, children }: { to: string; className?: string; children: React.ReactNode }) {
  return (
    <a href={to} className={className}>
      {children}
    </a>
  );
}

function ToolIcon({ icon, color, size = "w-9 h-9" }: { icon: string; color: string; size?: string }) {
  return (
    <span className={`${size} rounded-xl ${color} flex items-center justify-center shrink-0 shadow-sm`}>
      <span className="material-symbols-outlined text-white text-[20px]">{icon}</span>
    </span>
  );
}

export default function TopNav() {
  const { theme, setTheme, setSearchOpen, setContactOpen, isFallingEffectActive, toggleFallingEffect } = useAppStore();
  const { t } = useTranslation("common");
  const { t: tt } = useTranslation("tools");
  const toolCategories = useMemo(() => getToolCategories(tt), [tt]);
  const locale = currentLocale();
  const otherLocale: Locale = locale === "vi" ? "en" : "vi";
  // Đường dẫn không kèm tiền tố ngôn ngữ, dùng để so khớp tool đang mở và dựng link đổi ngôn ngữ
  const pathname = stripLocale(window.location.pathname.replace(/\/$/, "") || "/");
  const href = (path: string) => localePath(locale, path);
  const [openId, setOpenId] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileCat, setMobileCat] = useState<string | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const closeTimer = useRef<number | undefined>(undefined);

  // Đóng mọi menu khi chuyển trang
  useEffect(() => {
    setOpenId(null);
    setMobileOpen(false);
  }, [pathname]);

  // Click ra ngoài / Esc để đóng dropdown
  useEffect(() => {
    if (!openId) return;
    const onDown = (e: PointerEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) setOpenId(null);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenId(null);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [openId]);

  const open = (id: string) => {
    window.clearTimeout(closeTimer.current);
    setOpenId(id);
  };
  const scheduleClose = () => {
    closeTimer.current = window.setTimeout(() => setOpenId(null), 140);
  };

  const isDark = theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);

  return (
    <header className="sticky top-0 z-50 w-full h-16 shrink-0 bg-background/75 backdrop-blur-xl border-b border-border/60">
      <div className="max-w-7xl mx-auto h-full px-4 md:px-8 flex items-center gap-3">
        {/* Logo */}
        <Link to={href("/")} className="flex items-center gap-2.5 mr-2 shrink-0 hover:opacity-85 transition-opacity">
          <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-cyan-500 flex items-center justify-center shadow-lg shadow-violet-500/30">
            <span className="material-symbols-outlined text-white text-[20px]">terminal</span>
          </span>
          <span className="text-lg font-bold tracking-tight text-foreground">DevTools</span>
        </Link>

        {/* Menu desktop */}
        <nav ref={navRef} className="hidden xl:flex items-center gap-1 flex-1">
          {toolCategories.map((cat) => {
            const active = cat.tools.some((x) => pathname === `/${x.id}`);
            const isOpen = openId === cat.id;
            return (
              <div key={cat.id} className="relative" onMouseEnter={() => open(cat.id)} onMouseLeave={scheduleClose}>
                <button
                  onClick={() => (isOpen ? setOpenId(null) : open(cat.id))}
                  aria-expanded={isOpen}
                  className={`px-2.5 py-2 rounded-lg text-sm font-semibold flex items-center gap-0.5 whitespace-nowrap transition-colors ${
                    active || isOpen
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/70"
                  }`}
                >
                  {cat.name}
                  <span
                    className={`material-symbols-outlined text-[18px] transition-transform ${isOpen ? "rotate-180" : ""}`}
                  >
                    expand_more
                  </span>
                </button>

                <AnimatePresence>
                  {isOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -6, scale: 0.98 }}
                      transition={{ duration: 0.15 }}
                      className="absolute left-0 top-full pt-2 z-50"
                    >
                      <div className="w-[22rem] rounded-2xl border border-border bg-card p-2 shadow-2xl shadow-black/10">
                        {cat.tools.map((tool) => (
                          <Link
                            key={tool.id}
                            to={href(`/${tool.id}`)}
                            className={`flex items-start gap-3 rounded-xl p-2.5 transition-colors ${
                              pathname === `/${tool.id}` ? "bg-primary/10" : "hover:bg-muted/70"
                            }`}
                          >
                            <ToolIcon icon={tool.icon} color={tool.color} />
                            <span className="min-w-0">
                              <span className="block text-sm font-semibold text-foreground">{tool.name}</span>
                              <span className="block text-xs text-muted-foreground line-clamp-1">{tool.description}</span>
                            </span>
                          </Link>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </nav>

        <div className="flex-1 xl:hidden" />

        {/* Hành động bên phải */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setSearchOpen(true)}
            className="hidden 2xl:flex items-center gap-2 h-10 w-60 rounded-full border border-border bg-card/80 px-4 text-sm text-muted-foreground hover:border-primary/50 hover:text-foreground transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">search</span>
            <span className="flex-1 text-left">{t("nav.searchTools")}</span>
            <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-semibold">Ctrl K</kbd>
          </button>
          <button
            onClick={() => setSearchOpen(true)}
            aria-label={t("nav.search")}
            className="2xl:hidden w-10 h-10 rounded-full hover:bg-muted flex items-center justify-center text-muted-foreground"
          >
            <span className="material-symbols-outlined">search</span>
          </button>

          <a
            href={localePath(otherLocale, pathname)}
            hrefLang={otherLocale}
            onClick={() => localStorage.setItem(LANG_STORAGE_KEY, otherLocale)}
            title={t("nav.switchTo", { language: localeNames[otherLocale] })}
            aria-label={t("nav.switchTo", { language: localeNames[otherLocale] })}
            className="h-10 px-2.5 rounded-full flex items-center gap-1 text-sm font-semibold text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          >
            <span className="material-symbols-outlined text-[20px]">translate</span>
            <span className="uppercase">{otherLocale}</span>
          </a>

          <SimpleTooltip content={isFallingEffectActive ? t("nav.fallingOff") : t("nav.fallingOn")} side="bottom">
            <button
              onClick={toggleFallingEffect}
              aria-label={t("nav.fallingEffect")}
              className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
                isFallingEffectActive ? "bg-primary/10 text-primary ring-2 ring-primary/30" : "text-muted-foreground hover:bg-muted"
              }`}
            >
              <span className="material-symbols-outlined">auto_awesome</span>
            </button>
          </SimpleTooltip>

          <SimpleTooltip content={t("nav.themeTooltip")} side="bottom">
            <button
              onClick={() => setTheme(isDark ? "light" : "dark")}
              aria-label={t("nav.themeLabel")}
              className="w-10 h-10 rounded-full flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
            >
              <span className="material-symbols-outlined">{isDark ? "light_mode" : "dark_mode"}</span>
            </button>
          </SimpleTooltip>

          <button
            onClick={() => setContactOpen(true)}
            className="hidden md:flex shrink-0 whitespace-nowrap items-center gap-1.5 h-10 px-3 2xl:px-4 rounded-full text-sm font-semibold text-white bg-gradient-to-r from-violet-500 to-indigo-500 shadow-md shadow-violet-500/25 hover:opacity-95 transition-opacity"
          >
            <span className="material-symbols-outlined text-[18px]">mail</span>
            <span className="hidden 2xl:inline">{t("nav.feedback")}</span>
          </button>

          <button
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={t("nav.menu")}
            className="xl:hidden w-10 h-10 rounded-full hover:bg-muted flex items-center justify-center text-foreground"
          >
            <span className="material-symbols-outlined">{mobileOpen ? "close" : "menu"}</span>
          </button>
        </div>
      </div>

      {/* Menu mobile */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="xl:hidden absolute top-full inset-x-0 max-h-[calc(100vh-4rem)] overflow-y-auto bg-background border-b border-border shadow-xl p-3 space-y-1"
          >
            <Link
              to={href("/")}
              className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-foreground hover:bg-muted"
            >
              <span className="material-symbols-outlined text-primary">home</span>
              {t("nav.home")}
            </Link>
            {toolCategories.map((cat) => {
              const expanded = mobileCat === cat.id;
              return (
                <div key={cat.id}>
                  <button
                    onClick={() => setMobileCat(expanded ? null : cat.id)}
                    className="w-full flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-foreground hover:bg-muted"
                  >
                    <span className="material-symbols-outlined text-primary">{cat.icon}</span>
                    <span className="flex-1 text-left">{cat.name}</span>
                    <span className={`material-symbols-outlined transition-transform ${expanded ? "rotate-180" : ""}`}>
                      expand_more
                    </span>
                  </button>
                  <AnimatePresence initial={false}>
                    {expanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden pl-3"
                      >
                        {cat.tools.map((tool) => (
                          <Link
                            key={tool.id}
                            to={href(`/${tool.id}`)}
                            className="flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-muted"
                          >
                            <ToolIcon icon={tool.icon} color={tool.color} size="w-8 h-8" />
                            <span className="text-sm font-medium text-foreground">{tool.name}</span>
                          </Link>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
            <button
              onClick={() => {
                setMobileOpen(false);
                setContactOpen(true);
              }}
              className="w-full flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-primary hover:bg-primary/10"
            >
              <span className="material-symbols-outlined">mail</span>
              {t("nav.sendFeedback")}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
