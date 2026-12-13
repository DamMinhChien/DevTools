import { useState } from "react";
import { motion } from "framer-motion";
import { useTranslation } from "../../i18n/react";

export const checkerStyle = {
  backgroundImage: "conic-gradient(#8882 25%, transparent 0 50%, #8882 0 75%, transparent 0)",
  backgroundSize: "18px 18px",
};

/** Vòng tròn tiến trình xoay (giống Canva) */
export function RingSpinner({ size = 36 }: { size?: number }) {
  return (
    <span className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <span className="absolute inset-0 rounded-full border-[3px] border-border" />
      <span className="absolute inset-0 rounded-full border-[3px] border-transparent border-t-violet-500 animate-spin" />
      <span className="w-[28%] h-[28%] rounded-sm bg-foreground" />
    </span>
  );
}

/** Chữ gradient dùng cho trạng thái đang xử lý */
export function GradientText({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-sm font-semibold bg-gradient-to-r from-violet-500 to-cyan-500 bg-clip-text text-transparent">
      {children}
    </span>
  );
}

interface Props {
  originalUrl: string;
  resultUrl?: string;
  alt?: string;
  /** Đang xử lý: ảnh tối đi và có dải gradient quét ngang */
  processing: boolean;
  /** Đã có kết quả */
  done: boolean;
  /** false = tạm hiện ảnh gốc (dùng cho nút so sánh) */
  showResult?: boolean;
  /** Hiện nền caro khi đã xong (hợp ảnh trong suốt) */
  checker?: boolean;
  /** Bấm vào ảnh khi đã xong (mở preview) */
  onClick?: () => void;
  className?: string;
}

/**
 * Ảnh có hiệu ứng "quét": lúc xử lý ảnh tối đi + gradient quét ngang,
 * khi xong thì ảnh kết quả được quét lộ ra từ trái sang phải.
 * Hiệu ứng lộ ảnh chỉ chạy khi component được mount lúc đang xử lý.
 */
export function SweepImage({
  originalUrl,
  resultUrl,
  alt = "",
  processing,
  done,
  showResult = true,
  checker = true,
  onClick,
  className = "",
}: Props) {
  const { t } = useTranslation("media");
  const [wipe] = useState(processing);
  const [wiped, setWiped] = useState(false);
  const displayResult = done && showResult && !!resultUrl;

  return (
    <div
      className={`group relative max-w-full rounded-xl overflow-hidden ${done && onClick ? "cursor-zoom-in" : ""} ${className}`}
      style={done && checker ? checkerStyle : undefined}
      onClick={done ? onClick : undefined}
    >
      <motion.img
        key={displayResult ? "result" : "original"}
        src={displayResult ? resultUrl : originalUrl}
        alt={alt}
        draggable={false}
        initial={displayResult && wipe && !wiped ? { clipPath: "inset(0 100% 0 0)" } : false}
        animate={{ clipPath: "inset(0 0% 0 0)" }}
        transition={{ duration: 0.9, ease: "easeInOut" }}
        onAnimationComplete={() => setWiped(true)}
        className="block max-h-[52vh] max-w-full min-w-[160px] min-h-[120px] w-auto h-auto mx-auto object-contain transition-[filter] duration-500"
        style={processing ? { filter: "grayscale(0.7) brightness(0.65)" } : undefined}
      />

      {done && onClick && (
        <span className="absolute bottom-2 right-2 px-2.5 py-1 rounded-full bg-black/60 text-white text-xs font-semibold backdrop-blur flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
          <span className="material-symbols-outlined !text-[14px]">compare</span>
          {t("clickToCompare")}
        </span>
      )}

      {processing && (
        <div
          className="absolute inset-y-0 left-0 w-2/3 pointer-events-none animate-media-sweep"
          style={{
            background: "linear-gradient(90deg, transparent, rgba(124,92,255,.55) 55%, rgba(79,107,255,.95))",
          }}
        />
      )}
    </div>
  );
}
