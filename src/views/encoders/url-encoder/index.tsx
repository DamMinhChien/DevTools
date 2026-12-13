import { useState, useEffect } from "react";
import { OptionPicker } from "../../../components/OptionPicker";
import { usePersistentState } from "../../../hooks/usePersistentState";
import { TextareaWithStats } from "@/components/TextareaWithStats";
import "@aejkatappaja/phantom-ui";
import { useTranslation } from "../../../i18n/react";

export default function UrlEncoder() {
  const { t } = useTranslation("url-encoder");
  const [isLoading] = useState(false);
  const [mode, setMode] = usePersistentState<"encode" | "decode">("url.mode", "encode");
  const [input, setInput] = usePersistentState("url.input", "");
  const [output, setOutput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isCopied, setIsCopied] = useState(false);

  useEffect(() => {
    try {
      setError(null);
      if (!input) {
        setOutput("");
        return;
      }
      if (mode === "encode") {
        setOutput(encodeURIComponent(input));
      } else {
        setOutput(decodeURIComponent(input));
      }
    } catch (e) {
      setOutput("");
      setError(t("invalid"));
    }
  }, [input, mode, t]);

  const handleCopy = () => {
    if (!output) return;
    navigator.clipboard.writeText(output);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  return (
    <phantom-ui loading={isLoading}>
      <div className="max-w-7xl mx-auto h-full flex flex-col space-y-4">
        {/* Page Header */}
        <header className="flex items-end justify-between border-b border-border/50 pb-2 shrink-0">
          <div>
            <div className="flex items-center gap-1.5 text-secondary-foreground font-semibold mb-1">
              <span className="material-symbols-outlined text-sm">link</span>
              <span className="text-xs uppercase tracking-widest text-muted-foreground">
                {t("category")}
              </span>
            </div>
            <h2 className="text-2xl font-bold text-primary">{t("title")}</h2>
          </div>
          <OptionPicker value={mode} onChange={setMode} options={[{ value: "encode", label: "Encode" }, { value: "decode", label: "Decode" }]} />
        </header>

        {/* Layout 2 Cột */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 flex-1 min-h-0">
          <TextareaWithStats
            label={t(mode === "encode" ? "inputPlain" : "inputEncoded")}
            labelIcon="input"
            value={input}
            onChange={setInput}
            onClear={() => setInput("")}
            onSample={() =>
              setInput(
                mode === "encode"
                  ? t("sample")
                  : encodeURIComponent(t("sample"))
              )
            }
            placeholder={
              mode === "encode"
                ? t("placeholderEncode")
                : t("placeholderDecode")
            }
            autoFocus
          />

          <TextareaWithStats
            label={t("result")}
            value={output}
            readOnly
            onCopy={handleCopy}
            isCopied={isCopied}
            placeholder={t("resultPlaceholder")}
            error={error}
          />
        </div>
      </div>
    </phantom-ui>
  );
}
