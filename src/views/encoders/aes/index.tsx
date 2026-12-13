import { useState } from "react";
import { SampleButton } from "../../../components/SampleButton";
import { usePersistentState } from "../../../hooks/usePersistentState";
import { useTranslation } from "../../../i18n/react";

type Mode = "AES-GCM" | "AES-CBC" | "AES-CTR";
type Fmt = "base64" | "hex";

const IV_BYTES: Record<Mode, number> = { "AES-GCM": 12, "AES-CBC": 16, "AES-CTR": 16 };

const toHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
const fromHex = (h: string, invalidMsg = "Invalid hex") => {
  const c = h.replace(/\s+/g, "");
  if (!/^[0-9a-fA-F]*$/.test(c) || c.length % 2) throw new Error(invalidMsg);
  return new Uint8Array(c.match(/../g)?.map((x) => parseInt(x, 16)) ?? []);
};
const toB64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const fromB64 = (s: string) => Uint8Array.from(atob(s.replace(/\s+/g, "")), (c) => c.charCodeAt(0));

const field =
  "w-full bg-background border border-border rounded-lg px-3 py-2 text-sm font-mono outline-none focus:border-primary/50";
const btn =
  "px-3 py-1.5 text-xs font-medium rounded-lg border border-border hover:bg-muted transition-colors";

export default function AesTool() {
  const { t } = useTranslation("aes");
  const [mode, setMode] = usePersistentState<Mode>("aes.mode", "AES-GCM");
  const [keyBits, setKeyBits] = useState(256);
  const [keyHex, setKeyHex] = useState("");
  const [ivHex, setIvHex] = useState("");
  const [fmt, setFmt] = useState<Fmt>("base64");
  const [input, setInput] = usePersistentState("aes.input", "");
  const [output, setOutput] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const randHex = (n: number) => toHex(crypto.getRandomValues(new Uint8Array(n)));

  const changeMode = (m: Mode) => {
    setMode(m);
    setIvHex("");
  };

  const run = async (encrypt: boolean) => {
    setError("");
    setOutput("");
    try {
      const invalidHex = t("errors.invalidHex");
      const keyBytes = fromHex(keyHex, invalidHex);
      if (keyBytes.length * 8 !== keyBits)
        throw new Error(t("errors.keyLength", { chars: keyBits / 4, bits: keyBits }));
      const iv = fromHex(ivHex, invalidHex);
      if (iv.length !== IV_BYTES[mode])
        throw new Error(t("errors.ivLength", { chars: IV_BYTES[mode] * 2, bytes: IV_BYTES[mode] }));

      const key = await crypto.subtle.importKey("raw", keyBytes, { name: mode }, false, [
        "encrypt",
        "decrypt",
      ]);
      const params =
        mode === "AES-CTR" ? { name: mode, counter: iv, length: 64 } : { name: mode, iv };

      if (encrypt) {
        const buf = new Uint8Array(
          await crypto.subtle.encrypt(params, key, new TextEncoder().encode(input))
        );
        setOutput(fmt === "base64" ? toB64(buf) : toHex(buf));
      } else {
        const data = fmt === "base64" ? fromB64(input) : fromHex(input, invalidHex);
        const buf = await crypto.subtle.decrypt(params, key, data);
        setOutput(new TextDecoder().decode(buf));
      }
    } catch (e) {
      setError(
        e instanceof DOMException
          ? t("errors.decryptFailed")
          : e instanceof Error
            ? e.message
            : String(e)
      );
    }
  };

  const copy = () => {
    if (!output) return;
    navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="max-w-7xl mx-auto h-full flex flex-col space-y-4">
      <header className="border-b border-border/50 pb-2 shrink-0">
        <div className="flex items-center gap-1.5 font-semibold mb-1">
          <span className="material-symbols-outlined text-sm">lock</span>
          <span className="text-xs uppercase tracking-widest text-muted-foreground">
            {t("category")}
          </span>
        </div>
        <h2 className="text-2xl font-bold text-primary">{t("title")}</h2>
        <p className="text-sm text-muted-foreground mt-1">
          {t("description")}
        </p>
      </header>

      <div className="bg-card border border-border rounded-xl shadow-sm p-4 grid gap-4 md:grid-cols-2">
        <label className="text-xs text-muted-foreground flex flex-col gap-1">
          {t("mode")}
          <select className={field} value={mode} onChange={(e) => changeMode(e.target.value as Mode)}>
            <option value="AES-GCM">{t("gcmRecommended")}</option>
            <option value="AES-CBC">AES-CBC</option>
            <option value="AES-CTR">AES-CTR</option>
          </select>
        </label>
        <label className="text-xs text-muted-foreground flex flex-col gap-1">
          {t("keyLength")}
          <select
            className={field}
            value={keyBits}
            onChange={(e) => {
              setKeyBits(Number(e.target.value));
              setKeyHex("");
            }}
          >
            {[128, 192, 256].map((b) => (
              <option key={b} value={b}>
                {t("bit", { count: b })}
              </option>
            ))}
          </select>
        </label>

        <div className="text-xs text-muted-foreground flex flex-col gap-1">
          <div className="flex items-center justify-between">
            {t("keyHex")}
            <button className={btn} onClick={() => setKeyHex(randHex(keyBits / 8))}>
              {t("random")}
            </button>
          </div>
          <input className={field} value={keyHex} onChange={(e) => setKeyHex(e.target.value)} />
        </div>
        <div className="text-xs text-muted-foreground flex flex-col gap-1">
          <div className="flex items-center justify-between">
            {mode === "AES-CTR" ? t("counterIv") : t("iv")}
            <button className={btn} onClick={() => setIvHex(randHex(IV_BYTES[mode]))}>
              {t("random")}
            </button>
          </div>
          <input className={field} value={ivHex} onChange={(e) => setIvHex(e.target.value)} />
        </div>

        <label className="text-xs text-muted-foreground flex flex-col gap-1 md:col-span-2">
          {t("ciphertextFormat")}
          <select className={field} value={fmt} onChange={(e) => setFmt(e.target.value as Fmt)}>
            <option value="base64">Base64</option>
            <option value="hex">Hex</option>
          </select>
        </label>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="bg-card border border-border rounded-xl shadow-sm flex flex-col">
          <div className="px-4 py-2 border-b border-border bg-muted/30 text-sm font-semibold rounded-t-xl">
            {t("input")}
          </div>
          <textarea
            className="w-full p-4 font-mono text-sm bg-transparent outline-none resize-y min-h-[160px]"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t("placeholder")}
          />
          <div className="px-4 py-2 border-t border-border flex gap-2">
            <SampleButton show={!input} onClick={() => setInput(t("sample"))} />
            <button
              onClick={() => run(true)}
              className="px-3 py-1.5 text-xs font-medium rounded-lg bg-primary text-primary-foreground"
            >
              Encrypt
            </button>
            <button onClick={() => run(false)} className={btn}>
              Decrypt
            </button>
            <button
              onClick={() => {
                setInput("");
                setOutput("");
                setError("");
              }}
              className={`${btn} ml-auto`}
            >
              {t("clear")}
            </button>
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl shadow-sm flex flex-col">
          <div className="px-4 py-2 border-b border-border bg-muted/30 flex items-center justify-between rounded-t-xl">
            <span className="text-sm font-semibold">{t("result")}</span>
            <button
              onClick={copy}
              disabled={!output}
              className="text-xs text-muted-foreground hover:text-primary disabled:opacity-40"
            >
              {copied ? t("copied") : t("copy")}
            </button>
          </div>
          {error ? (
            <p className="p-4 text-sm text-destructive">{error}</p>
          ) : (
            <pre className="p-4 font-mono text-sm whitespace-pre-wrap break-all min-h-[160px]">
              {output || <span className="opacity-30">---</span>}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}
