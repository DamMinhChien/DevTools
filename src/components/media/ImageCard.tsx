import { useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { useTranslation } from "../../i18n/react";

export type ImageStatus = "pending" | "processing" | "done" | "error";

interface Props {
  name: string;
  originalUrl: string;
  resultUrl?: string;
  status: ImageStatus;
  /** Chữ hiển thị trên overlay khi đang xử lý */
  processingLabel: string;
  info: ReactNode;
  error?: string;
  downloadLabel: string;
  onDownload: () => void;
  onRemove: () => void;
  removeDisabled?: boolean;
  /** Bấm vào ảnh khi đã xong để xem lớn + so sánh trước/sau */
  onPreview?: () => void;
}

const checker = {
  backgroundImage: "conic-gradient(#8882 25%, transparent 0 50%, #8882 0 75%, transparent 0)",
  backgroundSize: "16px 16px",
};

const BADGE: Record<ImageStatus, { icon: string; cls: string }> = {
  pending: { icon: "schedule", cls: "bg-background/90 text-muted-foreground" },
  processing: { icon: "autorenew", cls: "bg-primary text-primary-foreground" },
  done: { icon: "check_circle", cls: "bg-emerald-500 text-white" },
  error: { icon: "error", cls: "bg-destructive text-destructive-foreground" },
};

export function ImageCard({
  name,
  originalUrl,
  resultUrl,
  status,
  processingLabel,
  info,
  error,
  downloadLabel,
  onDownload,
  onRemove,
  removeDisabled,
  onPreview,
}: Props) {
  const { t } = useTranslation("media");
  const [showOriginal, setShowOriginal] = useState(false);
  const showResult = status === "done" && resultUrl && !showOriginal;
  const badge = BADGE[status];

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.9, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.85 }}
      transition={{ type: "spring", stiffness: 320, damping: 26 }}
      className="group bg-card border border-border rounded-2xl overflow-hidden shadow-sm flex flex-col"
    >
      {/* Vùng preview lớn */}
      <div
        className={`relative aspect-[4/3] ${status === "done" && onPreview ? "cursor-zoom-in" : ""}`}
        style={checker}
        onClick={status === "done" ? onPreview : undefined}
      >
        <img
          src={showResult ? resultUrl : originalUrl}
          alt={name}
          draggable={false}
          className={`w-full h-full object-contain transition-[opacity,filter] duration-300 ${
            status === "processing" ? "opacity-60 blur-[2px]" : status === "pending" ? "opacity-90" : ""
          }`}
        />

        {/* Badge trạng thái */}
        <span
          className={`absolute top-2 left-2 px-2 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1 shadow ${badge.cls}`}
        >
          <span className={`material-symbols-outlined !text-[14px] ${status === "processing" ? "animate-spin" : ""}`}>
            {badge.icon}
          </span>
          {t(`status.${status}`)}
        </span>

        {/* Nút xóa */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          disabled={removeDisabled}
          aria-label={t("removeImage")}
          className="absolute top-2 right-2 w-7 h-7 rounded-full bg-background/90 text-muted-foreground hover:text-destructive shadow flex items-center justify-center opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-opacity disabled:hidden"
        >
          <span className="material-symbols-outlined !text-[18px]">close</span>
        </button>

        {/* Overlay đang xử lý: quét sáng + spinner */}
        {status === "processing" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 overflow-hidden">
            <div className="absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-primary/25 to-transparent animate-media-sweep" />
            <span className="relative w-10 h-10 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
            <span className="relative text-xs font-semibold text-foreground bg-background/80 px-2 py-0.5 rounded-full">
              {processingLabel}
            </span>
          </div>
        )}

        {/* Giữ để so sánh với ảnh gốc */}
        {status === "done" && (
          <button
            onPointerDown={() => setShowOriginal(true)}
            onPointerUp={() => setShowOriginal(false)}
            onPointerLeave={() => setShowOriginal(false)}
            onPointerCancel={() => setShowOriginal(false)}
            className="absolute bottom-2 left-2 px-2 py-1 rounded-full bg-background/90 text-[11px] font-semibold text-foreground shadow flex items-center gap-1 select-none touch-none"
          >
            <span className="material-symbols-outlined !text-[14px]">compare</span>
            {showOriginal ? t("originalImage") : t("holdToCompare")}
          </button>
        )}
      </div>

      {/* Footer */}
      <div className="p-3 flex items-center gap-2 border-t border-border">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold truncate" title={name}>
            {name}
          </p>
          <p className={`text-xs truncate ${status === "error" ? "text-destructive" : "text-muted-foreground"}`}>
            {status === "error" ? error : info}
          </p>
        </div>
        {status === "done" && (
          <motion.button
            whileTap={{ scale: 0.94 }}
            onClick={onDownload}
            className="shrink-0 px-3 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-semibold flex items-center gap-1 hover:opacity-90"
          >
            <span className="material-symbols-outlined !text-[16px]">download</span>
            {downloadLabel}
          </motion.button>
        )}
      </div>
    </motion.div>
  );
}
