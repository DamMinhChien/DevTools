import { useCallback, useState, type ReactNode } from "react";
import { useDropzone, type Accept, type FileRejection } from "react-dropzone";
import { AnimatePresence, motion } from "framer-motion";
import { useTranslation } from "../../i18n/react";

interface Props {
  accept: Accept;
  /** Giới hạn dung lượng mỗi file (MB) */
  maxSizeMB: number;
  /** Giới hạn tổng số file */
  maxFiles: number;
  /** Số file hiện có (để tính còn được thêm bao nhiêu) */
  count: number;
  onFiles: (files: File[]) => void;
  /** Ví dụ: "JPG, PNG, WebP" */
  formatsLabel: string;
  /** Cards, mỗi card là 1 phần tử có key */
  children?: ReactNode | ((api: { open: () => void }) => ReactNode);
  /** grid: lưới card + ô thêm ảnh. stage: tự dựng giao diện, chỉ giữ vùng thả file */
  layout?: "grid" | "stage";
  /** Tự dựng màn hình trống (hero) thay cho vùng thả mặc định */
  renderEmpty?: (api: { open: () => void; isDragActive: boolean; isDragReject: boolean }) => ReactNode;
  className?: string;
}

export function ImagePicker({ accept, maxSizeMB, maxFiles, count, onFiles, formatsLabel, children, layout = "grid", renderEmpty, className = "" }: Props) {
  const { t } = useTranslation("media");
  const [errors, setErrors] = useState<string[]>([]);

  const onDrop = useCallback(
    (accepted: File[], rejected: FileRejection[]) => {
      const msgs = rejected.map((r) => {
        const code = r.errors[0]?.code ?? "";
        const file = r.file.name;
        if (code === "file-too-large") return t("picker.tooLarge", { file, mb: maxSizeMB });
        if (code === "file-invalid-type") return t("picker.invalidType", { file });
        return `${file}: ${r.errors[0]?.message ?? t("picker.invalid")}`;
      });
      const room = Math.max(0, maxFiles - count);
      if (accepted.length > room) {
        msgs.push(t("picker.limit", { max: maxFiles, skipped: accepted.length - room }));
      }
      setErrors(msgs);
      if (room > 0 && accepted.length) onFiles(accepted.slice(0, room));
    },
    [count, maxFiles, maxSizeMB, onFiles, t],
  );

  const { getRootProps, getInputProps, isDragActive, isDragReject, open } = useDropzone({
    accept,
    maxSize: maxSizeMB * 1024 * 1024,
    multiple: true,
    noClick: true,
    noKeyboard: true,
    onDrop,
  });

  const nodes = typeof children === "function" ? children({ open }) : children;
  const active = isDragActive && !isDragReject;
  const full = count >= maxFiles;

  const limits = (
    <p className="text-xs text-muted-foreground">
      {formatsLabel} · {t("picker.limits", { mb: maxSizeMB, max: maxFiles })}
    </p>
  );

  return (
    <div {...getRootProps()} className={`relative ${className}`}>
      <input {...getInputProps()} />

      <AnimatePresence>
        {errors.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="mb-3 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
          >
            <div className="flex items-start gap-2">
              <span className="material-symbols-outlined text-[18px] mt-0.5">error</span>
              <ul className="flex-1 space-y-0.5">
                {errors.slice(0, 5).map((m) => (
                  <li key={m}>{m}</li>
                ))}
                {errors.length > 5 && <li>{t("picker.moreErrors", { count: errors.length - 5 })}</li>}
              </ul>
              <button onClick={() => setErrors([])} aria-label={t("close")} className="hover:opacity-70">
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {count === 0 ? (
        renderEmpty ? (
          renderEmpty({ open, isDragActive: active, isDragReject })
        ) : (
        /* ===== Hero dropzone ===== */
        <motion.button
          type="button"
          onClick={open}
          animate={{ scale: active ? 1.015 : 1 }}
          transition={{ type: "spring", stiffness: 300, damping: 22 }}
          className={`group relative w-full min-h-[320px] overflow-hidden rounded-2xl border-2 border-dashed flex flex-col items-center justify-center gap-3 text-center transition-colors ${
            isDragReject
              ? "border-destructive bg-destructive/5"
              : active
                ? "border-primary bg-primary/10"
                : "border-border bg-card hover:border-primary/60"
          }`}
        >
          {/* vòng sáng lan tỏa khi đang kéo file vào */}
          <AnimatePresence>
            {active && (
              <motion.span
                key="pulse"
                initial={{ opacity: 0.5, scale: 0.4 }}
                animate={{ opacity: 0, scale: 2.2 }}
                transition={{ duration: 1.2, repeat: Infinity, ease: "easeOut" }}
                className="pointer-events-none absolute w-64 h-64 rounded-full bg-primary/30"
              />
            )}
          </AnimatePresence>

          <motion.span
            animate={
              isDragReject
                ? { x: [0, -8, 8, -6, 6, 0] }
                : active
                  ? { y: -6, scale: 1.25, rotate: -6 }
                  : { y: [0, -8, 0] }
            }
            transition={
              active || isDragReject
                ? { duration: 0.4 }
                : { duration: 2.4, repeat: Infinity, ease: "easeInOut" }
            }
            className={`relative material-symbols-outlined !text-7xl ${
              isDragReject ? "text-destructive" : active ? "text-primary" : "text-muted-foreground"
            }`}
          >
            {isDragReject ? "block" : active ? "download" : "add_photo_alternate"}
          </motion.span>

          <div className="relative">
            <p className="text-lg font-bold text-foreground">
              {isDragReject ? t("picker.rejected") : active ? t("picker.dropActive") : t("picker.dropHere")}
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              {t("picker.or")} <span className="text-primary font-semibold underline underline-offset-2">{t("picker.clickToSelect")}</span>
            </p>
          </div>
          <div className="relative">{limits}</div>
        </motion.button>
        )
      ) : (
        /* ===== Lưới preview + ô thêm ảnh ===== */
        <>
          {layout === "stage" ? (
            nodes
          ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
            <AnimatePresence mode="popLayout">{nodes}</AnimatePresence>

            {!full && (
              <motion.button
                layout
                type="button"
                onClick={open}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className={`min-h-[240px] rounded-2xl border-2 border-dashed flex flex-col items-center justify-center gap-2 transition-colors ${
                  isDragReject
                    ? "border-destructive bg-destructive/5 text-destructive"
                    : active
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border text-muted-foreground hover:border-primary/60 hover:text-primary"
                }`}
              >
                <motion.span
                  animate={active ? { scale: 1.3, rotate: 90 } : { scale: 1, rotate: 0 }}
                  className="material-symbols-outlined !text-5xl"
                >
                  {isDragReject ? "block" : "add"}
                </motion.span>
                <span className="text-sm font-semibold">{active ? t("picker.dropToAdd") : t("picker.addImage")}</span>
                {limits}
              </motion.button>
            )}
          </div>
          )}

          {/* phủ mờ toàn vùng khi kéo file vào lúc đã có ảnh */}
          <AnimatePresence>
            {isDragActive && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className={`pointer-events-none absolute inset-0 rounded-2xl border-2 border-dashed backdrop-blur-[1px] ${
                  isDragReject ? "border-destructive bg-destructive/10" : "border-primary bg-primary/10"
                }`}
              />
            )}
          </AnimatePresence>
        </>
      )}
    </div>
  );
}
