import { useState } from "react";

type Op = "encrypt" | "decrypt" | "sign" | "verify";
type SignAlgo = "RSASSA-PKCS1-v1_5" | "RSA-PSS";

const OPS: { id: Op; label: string }[] = [
  { id: "encrypt", label: "Encrypt (public key)" },
  { id: "decrypt", label: "Decrypt (private key)" },
  { id: "sign", label: "Sign (private key)" },
  { id: "verify", label: "Verify (public key)" },
];

const toB64 = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b)));
const fromB64 = (s: string) => Uint8Array.from(atob(s.replace(/\s+/g, "")), (c) => c.charCodeAt(0));

const toPem = (buf: ArrayBuffer, label: string) =>
  `-----BEGIN ${label}-----\n${toB64(buf).match(/.{1,64}/g)?.join("\n")}\n-----END ${label}-----`;

const fromPem = (pem: string) =>
  fromB64(pem.replace(/-----(BEGIN|END)[^-]+-----/g, "").replace(/\s+/g, ""));

const field =
  "w-full bg-background border border-border rounded-lg px-3 py-2 text-xs font-mono outline-none focus:border-primary/50";

export default function RsaTool() {
  const [bits, setBits] = useState(2048);
  const [publicPem, setPublicPem] = useState("");
  const [privatePem, setPrivatePem] = useState("");
  const [generating, setGenerating] = useState(false);

  const [op, setOp] = useState<Op>("encrypt");
  const [signAlgo, setSignAlgo] = useState<SignAlgo>("RSA-PSS");
  const [input, setInput] = useState("");
  const [signature, setSignature] = useState("");
  const [output, setOutput] = useState("");
  const [status, setStatus] = useState<"ok" | "fail" | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState<string | null>(null);

  const copy = (id: string, text: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  };

  const generate = async () => {
    setGenerating(true);
    setError("");
    try {
      await new Promise((r) => setTimeout(r, 20));
      const pair = await crypto.subtle.generateKey(
        {
          name: "RSA-OAEP",
          modulusLength: bits,
          publicExponent: new Uint8Array([1, 0, 1]),
          hash: "SHA-256",
        },
        true,
        ["encrypt", "decrypt"]
      );
      setPublicPem(toPem(await crypto.subtle.exportKey("spki", pair.publicKey), "PUBLIC KEY"));
      setPrivatePem(toPem(await crypto.subtle.exportKey("pkcs8", pair.privateKey), "PRIVATE KEY"));
    } catch (e) {
      setError(String(e));
    } finally {
      setGenerating(false);
    }
  };

  const run = async () => {
    setError("");
    setOutput("");
    setStatus(null);
    try {
      const enc = new TextEncoder();
      const signParams =
        signAlgo === "RSA-PSS" ? { name: "RSA-PSS", saltLength: 32 } : { name: "RSASSA-PKCS1-v1_5" };
      const imp = (pem: string, fmt: "spki" | "pkcs8", name: string, usage: KeyUsage[]) => {
        if (!pem.trim()) throw new Error("Chưa có key — hãy tạo hoặc dán PEM vào ô key");
        return crypto.subtle.importKey(fmt, fromPem(pem), { name, hash: "SHA-256" }, false, usage);
      };

      if (op === "encrypt") {
        const k = await imp(publicPem, "spki", "RSA-OAEP", ["encrypt"]);
        setOutput(toB64(await crypto.subtle.encrypt({ name: "RSA-OAEP" }, k, enc.encode(input))));
      } else if (op === "decrypt") {
        const k = await imp(privatePem, "pkcs8", "RSA-OAEP", ["decrypt"]);
        const buf = await crypto.subtle.decrypt({ name: "RSA-OAEP" }, k, fromB64(input));
        setOutput(new TextDecoder().decode(buf));
      } else if (op === "sign") {
        const k = await imp(privatePem, "pkcs8", signAlgo, ["sign"]);
        setOutput(toB64(await crypto.subtle.sign(signParams, k, enc.encode(input))));
      } else {
        const k = await imp(publicPem, "spki", signAlgo, ["verify"]);
        const ok = await crypto.subtle.verify(signParams, k, fromB64(signature), enc.encode(input));
        setStatus(ok ? "ok" : "fail");
      }
    } catch (e) {
      setError(
        e instanceof DOMException
          ? "Thao tác thất bại: key không hợp lệ, dữ liệu sai hoặc quá dài (RSA-OAEP 2048 bit tối đa ~190 byte)"
          : e instanceof Error
            ? e.message
            : String(e)
      );
    }
  };

  const keyBox = (id: string, label: string, value: string, set: (v: string) => void) => (
    <div className="bg-card border border-border rounded-xl shadow-sm flex flex-col">
      <div className="px-4 py-2 border-b border-border bg-muted/30 flex items-center justify-between rounded-t-xl">
        <span className="text-sm font-semibold">{label}</span>
        <button
          onClick={() => copy(id, value)}
          disabled={!value}
          className="text-xs text-muted-foreground hover:text-primary disabled:opacity-40"
        >
          {copied === id ? "Đã copy!" : "Copy"}
        </button>
      </div>
      <textarea
        className={`${field} border-none rounded-t-none resize-y min-h-[150px]`}
        value={value}
        onChange={(e) => set(e.target.value)}
        placeholder="-----BEGIN ... KEY-----"
        spellCheck={false}
      />
    </div>
  );

  const isSign = op === "sign" || op === "verify";

  return (
    <div className="max-w-7xl mx-auto h-full flex flex-col space-y-4">
      <header className="border-b border-border/50 pb-2 shrink-0">
        <div className="flex items-center gap-1.5 font-semibold mb-1">
          <span className="material-symbols-outlined text-sm">key</span>
          <span className="text-xs uppercase tracking-widest text-muted-foreground">
            Encode & Crypto
          </span>
        </div>
        <h2 className="text-2xl font-bold text-primary">RSA Key Pair</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Generate RSA key pair (PEM), encrypt/decrypt (OAEP SHA-256), sign và verify signature. Chạy hoàn toàn
          trên trình duyệt.
        </p>
      </header>

      <div className="bg-card border border-border rounded-xl shadow-sm p-4 flex items-center gap-3 flex-wrap">
        <label className="text-xs text-muted-foreground flex items-center gap-2">
          Độ dài key
          <select
            className={`${field} w-28`}
            value={bits}
            onChange={(e) => setBits(Number(e.target.value))}
          >
            {[2048, 3072, 4096].map((b) => (
              <option key={b} value={b}>
                {b} bit
              </option>
            ))}
          </select>
        </label>
        <button
          onClick={generate}
          disabled={generating}
          className="px-3 py-1.5 text-xs font-medium rounded-lg bg-primary text-primary-foreground disabled:opacity-40"
        >
          {generating ? "Đang tạo..." : "Generate key pair"}
        </button>
        <span className="text-xs text-muted-foreground">
          Hoặc dán PEM của bạn vào (public: SPKI, private: PKCS#8).
        </span>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {keyBox("pub", "Public key", publicPem, setPublicPem)}
        {keyBox("priv", "Private key", privatePem, setPrivatePem)}
      </div>

      <div className="bg-card border border-border rounded-xl shadow-sm">
        <div className="flex items-center gap-1 px-4 border-b border-border bg-muted/30 rounded-t-xl flex-wrap">
          {OPS.map((o) => (
            <button
              key={o.id}
              onClick={() => {
                setOp(o.id);
                setOutput("");
                setStatus(null);
                setError("");
              }}
              className={`py-3 px-2 text-sm font-semibold border-b-2 transition-colors ${
                op === o.id
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>

        <div className="p-4 space-y-3">
          {isSign && (
            <label className="text-xs text-muted-foreground flex items-center gap-2">
              Signing algorithm
              <select
                className={`${field} w-56`}
                value={signAlgo}
                onChange={(e) => setSignAlgo(e.target.value as SignAlgo)}
              >
                <option value="RSA-PSS">RSA-PSS (SHA-256)</option>
                <option value="RSASSA-PKCS1-v1_5">RSASSA-PKCS1-v1_5 (SHA-256)</option>
              </select>
            </label>
          )}

          <textarea
            className={`${field} min-h-[100px] resize-y`}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={op === "decrypt" ? "Ciphertext (Base64)..." : "Văn bản / thông điệp..."}
          />
          {op === "verify" && (
            <textarea
              className={`${field} min-h-[70px] resize-y`}
              value={signature}
              onChange={(e) => setSignature(e.target.value)}
              placeholder="Signature (Base64)..."
            />
          )}

          <div className="flex items-center gap-3">
            <button
              onClick={run}
              className="px-4 py-1.5 text-xs font-medium rounded-lg bg-primary text-primary-foreground"
            >
              {OPS.find((o) => o.id === op)?.label.split(" (")[0]}
            </button>
            {status && (
              <span
                className={`text-sm font-semibold ${status === "ok" ? "text-emerald-500" : "text-destructive"}`}
              >
                {status === "ok" ? "✓ Signature hợp lệ" : "✗ Signature KHÔNG hợp lệ"}
              </span>
            )}
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          {op !== "verify" && (
            <div className="border border-border rounded-lg">
              <div className="px-3 py-1.5 border-b border-border bg-muted/30 flex items-center justify-between rounded-t-lg">
                <span className="text-xs font-semibold">Kết quả</span>
                <button
                  onClick={() => copy("out", output)}
                  disabled={!output}
                  className="text-xs text-muted-foreground hover:text-primary disabled:opacity-40"
                >
                  {copied === "out" ? "Đã copy!" : "Copy"}
                </button>
              </div>
              <pre className="p-3 font-mono text-xs whitespace-pre-wrap break-all min-h-[60px]">
                {output || <span className="opacity-30">---</span>}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
