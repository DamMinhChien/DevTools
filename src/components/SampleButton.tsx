import { useTranslation } from "../i18n/react";

interface SampleButtonProps {
  onClick: () => void;
  /** Chỉ hiện khi ô nhập đang trống (trạng thái trống) */
  show?: boolean;
}

/** Nút "Dùng mẫu" — điền dữ liệu ví dụ để người mới thấy ngay tool làm gì. */
export function SampleButton({ onClick, show = true }: SampleButtonProps) {
  const { t } = useTranslation("shared");
  if (!show) return null;
  return (
    <button
      type="button"
      onClick={onClick}
      className="px-2.5 py-1 text-xs font-semibold text-primary bg-primary/10 hover:bg-primary/20 rounded-md transition-colors flex items-center gap-1"
    >
      <span className="material-symbols-outlined text-[16px]">auto_fix_high</span>
      {t("sample")}
    </button>
  );
}
