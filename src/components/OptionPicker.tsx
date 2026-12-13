import type { ReactNode } from "react";

export interface PickerOption<T extends string> {
  value: T;
  label: ReactNode;
  /** Tên Material Symbol, chỉ hiện ở variant "card" */
  icon?: string;
  /** Mô tả ngắn dạng badge, chỉ hiện ở variant "card" */
  hint?: ReactNode;
  /** Tooltip gốc của trình duyệt */
  title?: string;
  disabled?: boolean;
}

interface Props<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: PickerOption<T>[];
  /** segmented: nhóm nút liền nhau gọn nhẹ. card: thẻ có icon + badge mô tả */
  variant?: "segmented" | "card";
  size?: "sm" | "md";
  disabled?: boolean;
  /** Nhãn đứng trước nhóm lựa chọn, ví dụ "Chuyển sang" */
  label?: ReactNode;
  ariaLabel?: string;
  className?: string;
}

/** Chọn một trong nhiều lựa chọn. Dùng chung cho mọi tool để giao diện đồng nhất. */
export function OptionPicker<T extends string>({
  value,
  onChange,
  options,
  variant = "segmented",
  size = "md",
  disabled,
  label,
  ariaLabel,
  className = "",
}: Props<T>) {
  const group =
    variant === "segmented" ? (
      <div
        role="radiogroup"
        aria-label={ariaLabel}
        className={`flex bg-muted rounded-lg ${size === "sm" ? "p-0.5" : "p-1"}`}
      >
        {options.map((o) => {
          const on = o.value === value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={on}
              title={o.title}
              disabled={disabled || o.disabled}
              onClick={() => onChange(o.value)}
              className={`font-semibold rounded-md transition-all disabled:opacity-60 ${
                size === "sm" ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-sm"
              } ${on ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    ) : (
      <div role="radiogroup" aria-label={ariaLabel} className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = o.value === value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={on}
              title={o.title}
              disabled={disabled || o.disabled}
              onClick={() => onChange(o.value)}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition-all disabled:opacity-60 ${
                on
                  ? "border-primary bg-primary/5 text-foreground shadow-sm ring-2 ring-primary/20"
                  : "border-border bg-card text-foreground/80 hover:border-primary/40 hover:bg-muted/50"
              }`}
            >
              {o.icon && (
                <span className={`material-symbols-outlined text-[20px] ${on ? "text-primary" : "text-muted-foreground"}`}>
                  {o.icon}
                </span>
              )}
              {o.label}
              {o.hint && (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    on ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
                  }`}
                >
                  {o.hint}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );

  if (!label) return <div className={className}>{group}</div>;
  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      <span className="text-sm font-semibold">{label}</span>
      {group}
    </div>
  );
}
