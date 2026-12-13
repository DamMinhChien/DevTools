import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { useTranslation } from "../../i18n/react";

interface Props {
  open: boolean;
  title: string;
  onClose: () => void;
  /** Nội dung chính (thường là <SweepImage />) */
  children: ReactNode;
  /** Thanh dưới: trạng thái đang xử lý hoặc các nút hành động */
  footer: ReactNode;
  widthClass?: string;
  zClass?: string;
}

/** Modal bo góc lớn kiểu Canva: tiêu đề, ảnh ở giữa, thanh trạng thái gradient ở dưới */
export function ProcessingModal({ open, title, onClose, children, footer, widthClass = "max-w-3xl", zClass = "z-[100]" }: Props) {
  const { t } = useTranslation("media");
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className={`fixed inset-0 ${zClass} flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(e) => e.target === e.currentTarget && onClose()}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ opacity: 0, scale: 0.92, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            className={`relative w-full ${widthClass} max-h-[94vh] flex flex-col overflow-hidden rounded-3xl bg-card text-foreground border border-border shadow-2xl`}
          >
            <div className="relative flex items-center justify-center px-6 pt-5 pb-3 shrink-0">
              <h3 className="font-semibold">{title}</h3>
              <button
                onClick={onClose}
                aria-label={t("close")}
                className="absolute right-4 top-4 w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <div className="px-6 pb-5 flex-1 min-h-0 overflow-y-auto no-scrollbar flex flex-col items-center gap-3">
              {children}
            </div>

            <div className="shrink-0 px-6 py-4 flex items-center justify-center bg-gradient-to-r from-sky-500/10 via-violet-500/10 to-fuchsia-500/10 border-t border-border">
              {footer}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
