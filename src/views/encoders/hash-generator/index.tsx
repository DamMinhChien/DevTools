import { useState } from "react";
import { SampleButton } from "../../../components/SampleButton";
import CryptoJS from "crypto-js";
import bcrypt from "bcryptjs";
import { argon2id } from "hash-wasm";
import "@aejkatappaja/phantom-ui";

const SHA_VARIANTS: Record<string, (s: string) => string> = {
  "SHA-1": (s) => CryptoJS.SHA1(s).toString(),
  "SHA-256": (s) => CryptoJS.SHA256(s).toString(),
  "SHA-512": (s) => CryptoJS.SHA512(s).toString(),
};

const HMACS: Record<string, (m: string, k: string) => CryptoJS.lib.WordArray> = {
  "HMAC-MD5": CryptoJS.HmacMD5,
  "HMAC-SHA1": CryptoJS.HmacSHA1,
  "HMAC-SHA256": CryptoJS.HmacSHA256,
  "HMAC-SHA512": CryptoJS.HmacSHA512,
};

const inputCls =
  "bg-background border border-border rounded-lg px-3 py-1.5 text-sm font-mono outline-none focus:border-primary/50";

export default function HashGenerator() {
  const [input, setInput] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // HMAC
  const [hmacKey, setHmacKey] = useState("");
  const [hmacAlgo, setHmacAlgo] = useState("HMAC-SHA256");

  // Password hashing
  const [bcryptCost, setBcryptCost] = useState(11);
  const [argonIter, setArgonIter] = useState(3);
  const [argonMem, setArgonMem] = useState(64); // MB
  const [argonPar, setArgonPar] = useState(1);
  const [pwResults, setPwResults] = useState<Record<string, string>>({});
  const [pwBusy, setPwBusy] = useState<string | null>(null);
  const [pwError, setPwError] = useState("");

  const handleCopy = (key: string, text: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const [shaAlgo, setShaAlgo] = useState("SHA-256");
  const results = [
    { key: "MD5", value: input ? CryptoJS.MD5(input).toString() : "", picker: false },
    { key: shaAlgo, value: input ? SHA_VARIANTS[shaAlgo](input) : "", picker: true },
  ];

  const hmacValue = input && hmacKey ? HMACS[hmacAlgo](input, hmacKey).toString() : "";

  const runBcrypt = async () => {
    setPwBusy("bcrypt");
    setPwError("");
    try {
      // Cho UI kịp hiển thị trạng thái loading trước khi tính toán nặng
      await new Promise((r) => setTimeout(r, 20));
      const h = await bcrypt.hash(input, bcryptCost);
      setPwResults((p) => ({ ...p, bcrypt: h }));
    } catch (e) {
      setPwError(String(e));
    } finally {
      setPwBusy(null);
    }
  };

  const runArgon = async () => {
    setPwBusy("argon2");
    setPwError("");
    try {
      await new Promise((r) => setTimeout(r, 20));
      const h = await argon2id({
        password: input,
        salt: crypto.getRandomValues(new Uint8Array(16)),
        parallelism: argonPar,
        iterations: argonIter,
        memorySize: argonMem * 1024,
        hashLength: 32,
        outputType: "encoded",
      });
      setPwResults((p) => ({ ...p, argon2: h }));
    } catch (e) {
      setPwError(String(e));
    } finally {
      setPwBusy(null);
    }
  };

  const CopyRow = ({
    id,
    label,
    value,
    className = "",
  }: {
    id: string;
    label?: string;
    value: string;
    className?: string;
  }) => (
    <div
      onClick={() => handleCopy(id, value)}
      className={`flex items-center justify-between gap-3 px-4 py-2.5 cursor-pointer hover:bg-muted/40 transition-colors ${className}`}
    >
      <div className="flex items-center gap-2 min-w-0">
        {label && (
          <span className="text-xs font-bold text-primary/80 shrink-0 w-7">
            {label}
          </span>
        )}
        <p className="font-mono text-sm text-foreground break-all">
          {value || <span className="text-muted-foreground/70 italic font-sans">Nhập văn bản để xem kết quả</span>}
        </p>
      </div>
      <span
        className={`material-symbols-outlined text-sm shrink-0 transition-all ${
          copiedKey === id ? "text-primary" : "text-muted-foreground opacity-60 group-hover:opacity-100"
        }`}
      >
        {copiedKey === id ? "check" : "content_copy"}
      </span>
    </div>
  );

  const CardHeader = ({ title, children }: { title: string; children?: React.ReactNode }) => (
    <div className="px-4 py-2 border-b border-border bg-muted/30 flex items-center justify-between gap-2 flex-wrap">
      <h3 className="font-mono text-sm text-foreground uppercase tracking-widest font-bold">
        {title}
      </h3>
      {children}
    </div>
  );

  const cardCls =
    "bg-card border border-border rounded-xl shadow-sm hover:border-primary/50 transition-all group relative flex flex-col overflow-hidden";

  return (
    <phantom-ui loading={false}>
      <div className="max-w-7xl mx-auto h-full flex flex-col space-y-4">
        <header className="flex items-end justify-between border-b border-border/50 pb-2 shrink-0">
          <div>
            <div className="flex items-center gap-1.5 text-secondary-foreground font-semibold mb-1">
              <span className="material-symbols-outlined text-sm">tag</span>
              <span className="text-xs uppercase tracking-widest text-muted-foreground">
                Encode & Crypto
              </span>
            </div>
            <h2 className="text-2xl font-bold text-primary">Hash Generator</h2>
          </div>
          <p className="text-sm text-muted-foreground hidden md:block max-w-md text-right">
            Tạo hash từ văn bản: MD5, SHA, HMAC, bcrypt và Argon2.
          </p>
        </header>

        <div className="flex flex-col gap-4">
          {/* Input (sticky khi cuộn) */}
          <div className="sticky top-0 z-10 bg-card border border-border rounded-xl flex flex-col shadow-md focus-within:border-primary/50 transition-colors">
            <div className="px-4 py-3 border-b border-border flex items-center justify-between bg-muted/30 shrink-0">
              <div className="flex items-center gap-2 text-foreground">
                <span className="material-symbols-outlined text-muted-foreground text-sm">keyboard</span>
                <span className="font-semibold text-sm">Văn bản đầu vào</span>
              </div>
              <div className="flex items-center gap-1">
              <SampleButton show={!input} onClick={() => setInput("Hello, DevTools!")} />
              <button
                onClick={() => setInput("")}
                className="px-2 py-1 text-xs font-medium text-muted-foreground hover:text-destructive transition-colors flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-[16px]">delete_sweep</span>
                Xóa
              </button>
              </div>
            </div>
            <textarea
              className="w-full p-4 font-mono text-base bg-transparent border-none focus:ring-0 resize-none text-foreground outline-none min-h-[120px]"
              placeholder="Gõ văn bản cần hash vào đây..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              autoFocus
              rows={4}
            />
            <div className="px-4 py-2 border-t border-border bg-muted/10 flex items-center shrink-0">
              <span className="text-xs text-muted-foreground">{input.length} ký tự</span>
            </div>
          </div>

          {/* Basic hashes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {results.map((res) => (
              <div key={res.key} className={cardCls}>
                <CardHeader title={res.picker ? "SHA" : res.key}>
                  {res.picker && (
                    <div className="flex gap-1">
                      {Object.keys(SHA_VARIANTS).map((k) => (
                        <button
                          key={k}
                          onClick={() => setShaAlgo(k)}
                          className={`px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold transition-colors ${
                            shaAlgo === k
                              ? "bg-primary text-primary-foreground"
                              : "text-muted-foreground hover:bg-muted"
                          }`}
                        >
                          {k.replace("SHA-", "")}
                        </button>
                      ))}
                    </div>
                  )}
                </CardHeader>
                <CopyRow
                  id={`${res.key}-lower`}
                  label="abc"
                  value={res.value}
                  className="border-b border-border/50"
                />
                <CopyRow id={`${res.key}-upper`} label="ABC" value={res.value.toUpperCase()} />
              </div>
            ))}
          </div>

          {/* HMAC */}
          <div className={cardCls}>
            <CardHeader title="HMAC">
              <select
                value={hmacAlgo}
                onChange={(e) => setHmacAlgo(e.target.value)}
                className={inputCls}
              >
                {Object.keys(HMACS).map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </CardHeader>
            <div className="px-4 py-3 border-b border-border/50">
              <input
                value={hmacKey}
                onChange={(e) => setHmacKey(e.target.value)}
                placeholder="Secret key..."
                className={`${inputCls} w-full`}
              />
            </div>
            <CopyRow
              id="hmac-lower"
              label="abc"
              value={hmacValue}
              className="border-b border-border/50"
            />
            <CopyRow id="hmac-upper" label="ABC" value={hmacValue.toUpperCase()} />
          </div>

          {/* Password hashing */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* bcrypt */}
            <div className={cardCls}>
              <CardHeader title="bcrypt" />
              <div className="px-4 py-3 border-b border-border/50 flex items-center gap-3 flex-wrap">
                <label className="text-xs text-muted-foreground flex items-center gap-2">
                  Rounds (cost)
                  <select
                    value={bcryptCost}
                    onChange={(e) => setBcryptCost(Number(e.target.value))}
                    className={inputCls}
                  >
                    {Array.from({ length: 11 }, (_, i) => i + 4).map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  onClick={runBcrypt}
                  disabled={!input || pwBusy !== null}
                  className="ml-auto px-3 py-1.5 text-xs font-medium rounded-lg bg-primary text-primary-foreground disabled:opacity-40"
                >
                  {pwBusy === "bcrypt" ? "Đang tính..." : "Tạo hash"}
                </button>
              </div>
              <CopyRow id="bcrypt" value={pwResults.bcrypt ?? ""} />
            </div>

            {/* Argon2 */}
            <div className={cardCls}>
              <CardHeader title="Argon2id" />
              <div className="px-4 py-3 border-b border-border/50 flex items-center gap-3 flex-wrap">
                <label className="text-xs text-muted-foreground flex items-center gap-2">
                  Iterations
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={argonIter}
                    onChange={(e) => setArgonIter(Math.max(1, Number(e.target.value)))}
                    className={`${inputCls} w-16`}
                  />
                </label>
                <label className="text-xs text-muted-foreground flex items-center gap-2">
                  Memory
                  <select
                    value={argonMem}
                    onChange={(e) => setArgonMem(Number(e.target.value))}
                    className={inputCls}
                  >
                    {[16, 32, 64, 128, 256].map((m) => (
                      <option key={m} value={m}>
                        {m} MB
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs text-muted-foreground flex items-center gap-2">
                  Parallelism
                  <input
                    type="number"
                    min={1}
                    max={8}
                    value={argonPar}
                    onChange={(e) => setArgonPar(Math.max(1, Number(e.target.value)))}
                    className={`${inputCls} w-16`}
                  />
                </label>
                <button
                  onClick={runArgon}
                  disabled={!input || pwBusy !== null}
                  className="ml-auto px-3 py-1.5 text-xs font-medium rounded-lg bg-primary text-primary-foreground disabled:opacity-40"
                >
                  {pwBusy === "argon2" ? "Đang tính..." : "Tạo hash"}
                </button>
              </div>
              <CopyRow id="argon2" value={pwResults.argon2 ?? ""} />
            </div>
          </div>

          {pwError && <p className="text-xs text-destructive">{pwError}</p>}
          <p className="text-xs text-muted-foreground">
            bcrypt và Argon2 tự sinh salt ngẫu nhiên nên mỗi lần bấm sẽ ra kết quả khác nhau. Cost/memory
            càng cao thì càng chậm.
          </p>
        </div>
      </div>
    </phantom-ui>
  );
}
