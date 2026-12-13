import { useRef, useEffect } from "react";
import { SampleButton } from "./SampleButton";
import { useTranslation } from "../i18n/react";

interface TextareaWithStatsProps {
  value: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  readOnly?: boolean;
  label: string;
  labelIcon?: string;
  onClear?: () => void;
  onSample?: () => void;
  onCopy?: () => void;
  isCopied?: boolean;
  autoFocus?: boolean;
  error?: string | null;
  autoResize?: boolean;
  minRows?: number;
}

/**
 * TextareaWithStats - Shared textarea component with character/byte count footer.
 * Used across URL Encoder, Base64, and other single-input tools.
 */
export function TextareaWithStats({
  value,
  onChange,
  placeholder,
  readOnly = false,
  label,
  labelIcon,
  onClear,
  onSample,
  onCopy,
  isCopied = false,
  autoFocus = false,
  error = null,
  autoResize = false,
  minRows = 6,
}: TextareaWithStatsProps) {
  const { t } = useTranslation("shared");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-resize logic
  useEffect(() => {
    if (!autoResize || !textareaRef.current) return;
    const el = textareaRef.current;
    el.style.height = "auto";
    const lineHeight = parseInt(getComputedStyle(el).lineHeight || "20");
    const minHeight = lineHeight * minRows;
    el.style.height = `${Math.max(el.scrollHeight, minHeight)}px`;
  }, [value, autoResize, minRows]);

  const byteSize = new Blob([value]).size;

  return (
    <div
      className={`bg-card border rounded-xl flex flex-col shadow-sm transition-colors ${
        error
          ? "border-destructive/50"
          : "border-border focus-within:border-primary/50"
      }`}
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-border flex items-center justify-between bg-muted/30 shrink-0 rounded-t-xl">
        <div className="flex items-center gap-2 text-foreground">
          {labelIcon && (
            <span className="material-symbols-outlined text-muted-foreground text-sm">
              {labelIcon}
            </span>
          )}
          <span className="font-semibold text-sm">{label}</span>
        </div>
        <div className="flex items-center gap-1">
          {onSample && !readOnly && <SampleButton show={!value} onClick={onSample} />}
          {onClear && !readOnly && (
            <button
              onClick={onClear}
              className="px-2 py-1 text-xs font-medium text-muted-foreground hover:text-destructive transition-colors flex items-center gap-1"
              title={t("clearContent")}
            >
              <span className="material-symbols-outlined text-[16px]">
                delete_sweep
              </span>
              {t("clear")}
            </button>
          )}
          {onCopy && readOnly && (
            <button
              onClick={onCopy}
              disabled={!value}
              className="px-2 py-1 text-xs font-medium text-muted-foreground hover:text-primary transition-colors flex items-center gap-1 disabled:opacity-40"
            >
              <span className="material-symbols-outlined text-[16px]">
                {isCopied ? "check" : "content_copy"}
              </span>
              {isCopied ? t("copied") : t("copy")}
            </button>
          )}
        </div>
      </div>

      {/* Textarea or Error */}
      {error ? (
        <div className="flex-1 flex items-center justify-center p-6 text-center min-h-[120px]">
          <div className="flex flex-col items-center gap-2 text-destructive">
            <span className="material-symbols-outlined text-4xl">error</span>
            <p className="font-medium">{error}</p>
          </div>
        </div>
      ) : (
        <textarea
          ref={textareaRef}
          className="w-full p-4 font-mono text-base bg-transparent border-none focus:ring-0 resize-none text-foreground outline-none selection:bg-primary/20"
          style={autoResize ? { overflow: "hidden" } : { flex: 1 }}
          placeholder={placeholder}
          value={value}
          onChange={onChange ? (e) => onChange(e.target.value) : undefined}
          readOnly={readOnly}
          autoFocus={autoFocus}
          rows={autoResize ? minRows : undefined}
        />
      )}

      {/* Footer Stats */}
      <div className="px-4 py-2 border-t border-border bg-muted/10 flex justify-between items-center shrink-0 rounded-b-xl">
        <div className="flex gap-4 text-xs text-muted-foreground">
          <span>{t("chars", { count: value.length })}</span>
          <span>{byteSize} bytes</span>
        </div>
        {readOnly && value && !error && (
          <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
        )}
      </div>
    </div>
  );
}
