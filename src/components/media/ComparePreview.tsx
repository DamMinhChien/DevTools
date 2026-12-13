import { useCallback, useEffect, useRef, useState } from "react";
import { animate } from "framer-motion";
import { ProcessingModal } from "./ProcessingModal";
import { checkerStyle } from "./SweepImage";
import { useTranslation } from "../../i18n/react";

interface SliderProps {
  originalUrl: string;
  resultUrl: string;
  alt?: string;
}

/** Hai ảnh chồng nhau, kéo thanh ở giữa sang trái/phải để so sánh Gốc | Kết quả */
export function CompareSlider({ originalUrl, resultUrl, alt = "" }: SliderProps) {
  const { t } = useTranslation("media");
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState(100); // % phần ảnh gốc đang hiện từ bên trái
  const dragging = useRef(false);
  const intro = useRef<ReturnType<typeof animate> | null>(null);

  // Mở ra: thanh trượt chạy từ mép phải về giữa
  useEffect(() => {
    intro.current = animate(100, 50, { duration: 0.9, ease: "easeInOut", onUpdate: setPos });
    return () => intro.current?.stop();
  }, []);

  const move = useCallback((clientX: number) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setPos(Math.min(100, Math.max(0, ((clientX - r.left) / r.width) * 100)));
  }, []);

  return (
    <div
      ref={ref}
      className="relative max-w-full select-none touch-none rounded-xl overflow-hidden cursor-ew-resize"
      style={checkerStyle}
      onPointerDown={(e) => {
        intro.current?.stop();
        dragging.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e.clientX);
      }}
      onPointerMove={(e) => dragging.current && move(e.clientX)}
      onPointerUp={() => (dragging.current = false)}
      onPointerCancel={() => (dragging.current = false)}
    >
      {/* Kết quả nằm dưới */}
      <img
        src={resultUrl}
        alt={`${alt} - ${t("result").toLowerCase()}`}
        draggable={false}
        className="absolute inset-0 w-full h-full object-contain"
      />
      {/* Ảnh gốc nằm trên, cắt theo vị trí thanh */}
      <img
        src={originalUrl}
        alt={`${alt} - ${t("original").toLowerCase()}`}
        draggable={false}
        className="relative block max-h-[68vh] max-w-full w-auto h-auto min-w-[240px] object-contain"
        style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
      />

      <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/60 text-white text-xs font-semibold backdrop-blur pointer-events-none">
        {t("original")}
      </span>
      <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-black/60 text-white text-xs font-semibold backdrop-blur pointer-events-none">
        {t("result")}
      </span>

      {/* Thanh kéo */}
      <div
        role="slider"
        tabIndex={0}
        aria-label={t("compareAria")}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pos)}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") setPos((p) => Math.max(0, p - 3));
          if (e.key === "ArrowRight") setPos((p) => Math.min(100, p + 3));
        }}
        className="absolute inset-y-0 w-0.5 bg-white shadow-[0_0_8px_rgba(0,0,0,.6)] outline-none"
        style={{ left: `${pos}%`, transform: "translateX(-50%)" }}
      >
        <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white text-zinc-800 shadow-lg flex items-center justify-center">
          <span className="material-symbols-outlined text-[22px]">code</span>
        </span>
      </div>
    </div>
  );
}

interface PreviewProps {
  open: boolean;
  onClose: () => void;
  originalUrl?: string;
  resultUrl?: string;
  name?: string;
  onDownload?: () => void;
  downloadLabel?: string;
}

/** Modal xem ảnh lớn với thanh so sánh trước/sau */
export function ComparePreview({ open, onClose, originalUrl, resultUrl, name, onDownload, downloadLabel }: PreviewProps) {
  const { t } = useTranslation("media");
  // Esc chỉ đóng modal trên cùng (khi mở chồng trên modal khác)
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, onClose]);

  return (
    <ProcessingModal
      open={open && !!originalUrl && !!resultUrl}
      title={name ? `${t("compareTitle")} · ${name}` : t("compareTitle")}
      onClose={onClose}
      widthClass="max-w-5xl"
      zClass="z-[110]"
      footer={
        <div className="flex flex-wrap items-center justify-center gap-3">
          <span className="text-xs text-muted-foreground flex items-center gap-1">
            <span className="material-symbols-outlined text-[16px]">swipe</span>
            {t("compareHint")}
          </span>
          {onDownload && (
            <button
              onClick={onDownload}
              className="px-5 py-2 rounded-xl text-white text-sm font-semibold flex items-center gap-1.5 shadow-lg shadow-violet-500/30 bg-gradient-to-r from-violet-500 to-indigo-500 hover:opacity-95"
            >
              <span className="material-symbols-outlined text-[18px]">download</span>
              {downloadLabel ?? t("download")}
            </button>
          )}
        </div>
      }
    >
      {originalUrl && resultUrl && <CompareSlider originalUrl={originalUrl} resultUrl={resultUrl} alt={name} />}
    </ProcessingModal>
  );
}
