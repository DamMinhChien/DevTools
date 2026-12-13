import { motion } from "framer-motion";
import { checkerStyle } from "./SweepImage";
import { useTranslation } from "../../i18n/react";

/** Nhân vật minh họa (vẽ bằng SVG, không dùng ảnh bản quyền) */
function Subject() {
  return (
    <g>
      {/* thân */}
      <path d="M95 300 C100 235 140 215 200 215 C260 215 300 235 305 300 Z" fill="#7c5cff" />
      <path d="M150 300 L165 232 M200 300 L200 224 M250 300 L235 232" stroke="#a78bfa" strokeWidth="6" fill="none" />
      {/* cổ */}
      <rect x="183" y="185" width="34" height="38" rx="14" fill="#c98a5e" />
      {/* tóc xoăn */}
      {[
        [140, 120, 34],
        [165, 92, 36],
        [205, 86, 38],
        [245, 100, 36],
        [262, 135, 32],
        [138, 158, 28],
        [262, 168, 26],
      ].map(([cx, cy, r]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill="#5b3a29" />
      ))}
      {/* mặt */}
      <ellipse cx="200" cy="150" rx="52" ry="58" fill="#d99a6c" />
      <circle cx="180" cy="146" r="5" fill="#2b1a12" />
      <circle cx="222" cy="146" r="5" fill="#2b1a12" />
      <path d="M182 172 Q201 190 220 172" stroke="#8a3d2a" strokeWidth="5" fill="none" strokeLinecap="round" />
    </g>
  );
}

function Scene() {
  return (
    <g>
      <defs>
        <linearGradient id="demo-sky" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fde68a" />
          <stop offset="0.55" stopColor="#fda4af" />
          <stop offset="1" stopColor="#93c5fd" />
        </linearGradient>
      </defs>
      <rect width="400" height="300" fill="url(#demo-sky)" />
      <circle cx="320" cy="70" r="34" fill="#fff7d6" opacity="0.9" />
      <ellipse cx="90" cy="60" rx="46" ry="14" fill="#fff" opacity="0.7" />
      <ellipse cx="130" cy="72" rx="34" ry="11" fill="#fff" opacity="0.7" />
      <path d="M0 230 Q90 170 190 225 T400 205 V300 H0 Z" fill="#34d399" />
      <path d="M0 262 Q120 215 240 262 T400 250 V300 H0 Z" fill="#10b981" />
      {/* cây */}
      <rect x="40" y="170" width="10" height="70" fill="#7c4a2d" />
      <circle cx="45" cy="160" r="30" fill="#22c55e" />
      <circle cx="338" cy="190" r="22" fill="#16a34a" />
      <rect x="334" y="205" width="8" height="40" fill="#7c4a2d" />
    </g>
  );
}

/**
 * Minh họa trước/sau: ảnh gốc bên trái, nền caro (đã xóa nền) bên phải,
 * ranh giới quét qua lại liên tục như demo của Canva.
 */
export function DemoCompare() {
  const { t } = useTranslation("media");
  return (
    <div
      className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-border shadow-xl"
      style={checkerStyle}
      aria-hidden="true"
    >
      {/* Đã xóa nền: chỉ còn nhân vật */}
      <svg viewBox="0 0 400 300" className="absolute inset-0 w-full h-full" preserveAspectRatio="xMidYMid slice">
        <Subject />
      </svg>

      {/* Ảnh gốc, bị cắt dần theo ranh giới quét */}
      <motion.svg
        viewBox="0 0 400 300"
        className="absolute inset-0 w-full h-full"
        preserveAspectRatio="xMidYMid slice"
        initial={{ clipPath: "inset(0 55% 0 0)" }}
        animate={{ clipPath: ["inset(0 55% 0 0)", "inset(0 8% 0 0)", "inset(0 55% 0 0)"] }}
        transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
      >
        <Scene />
        <Subject />
      </motion.svg>

      {/* Thanh ranh giới đi cùng */}
      <motion.div
        className="absolute inset-y-0 w-0.5 bg-white shadow-[0_0_10px_rgba(0,0,0,.5)]"
        initial={{ left: "45%" }}
        animate={{ left: ["45%", "92%", "45%"] }}
        transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
      >
        <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white text-zinc-800 shadow-lg flex items-center justify-center">
          <span className="material-symbols-outlined text-[20px]">code</span>
        </span>
      </motion.div>

      <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/55 text-white text-xs font-semibold backdrop-blur">
        {t("original")}
      </span>
      <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-black/55 text-white text-xs font-semibold backdrop-blur">
        {t("demoRemoved")}
      </span>
    </div>
  );
}
