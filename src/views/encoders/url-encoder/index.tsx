import { useState, useEffect } from "react";
import { usePersistentState } from "../../../hooks/usePersistentState";
import { TextareaWithStats } from "@/components/TextareaWithStats";
import "@aejkatappaja/phantom-ui";

export default function UrlEncoder() {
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
      setError("Dữ liệu đầu vào không hợp lệ!");
    }
  }, [input, mode]);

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
                Encode &amp; Crypto
              </span>
            </div>
            <h2 className="text-2xl font-bold text-primary">URL Encoder / Decoder</h2>
          </div>
          <div className="flex bg-muted rounded-lg p-1">
            <button
              onClick={() => setMode("encode")}
              className={`px-4 py-1.5 text-sm font-semibold rounded-md transition-all ${
                mode === "encode"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Encode
            </button>
            <button
              onClick={() => setMode("decode")}
              className={`px-4 py-1.5 text-sm font-semibold rounded-md transition-all ${
                mode === "decode"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Decode
            </button>
          </div>
        </header>

        {/* Layout 2 Cột */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 flex-1 min-h-0">
          <TextareaWithStats
            label={`Đầu vào (${mode === "encode" ? "Text thường" : "URL Encoded"})`}
            labelIcon="input"
            value={input}
            onChange={setInput}
            onClear={() => setInput("")}
            onSample={() =>
              setInput(
                mode === "encode"
                  ? "https://example.com/tìm kiếm?q=xin chào&lang=vi"
                  : encodeURIComponent("https://example.com/tìm kiếm?q=xin chào&lang=vi")
              )
            }
            placeholder={
              mode === "encode"
                ? "Nhập text cần mã hóa thành URL an toàn..."
                : "Nhập URL (hoặc text đã encode) cần decode..."
            }
            autoFocus
          />

          <TextareaWithStats
            label="Kết quả"
            value={output}
            readOnly
            onCopy={handleCopy}
            isCopied={isCopied}
            placeholder="Kết quả sẽ hiển thị ở đây..."
            error={error}
          />
        </div>
      </div>
    </phantom-ui>
  );
}
