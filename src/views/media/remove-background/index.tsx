import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { zipSync } from "fflate";
import { ImagePicker } from "../../../components/media/ImagePicker";
import { ImageCard } from "../../../components/media/ImageCard";
import { ProcessingModal } from "../../../components/media/ProcessingModal";
import { DemoCompare } from "../../../components/media/DemoCompare";
import { ComparePreview } from "../../../components/media/ComparePreview";
import { installModelCache } from "../../../lib/model-cache";
import { GradientText, RingSpinner, SweepImage, checkerStyle } from "../../../components/media/SweepImage";

type Model = "isnet_quint8" | "isnet_fp16" | "isnet";
type Status = "pending" | "processing" | "done" | "error";
type Bg = "transparent" | "white" | "black" | "custom";

const MODELS: { id: Model; label: string; hint: string }[] = [
  { id: "isnet_quint8", label: "Nhanh", hint: "Model nhỏ nhất (~40MB), hợp ảnh đơn giản" },
  { id: "isnet_fp16", label: "Cân bằng", hint: "~80MB, chất lượng tốt (khuyên dùng)" },
  { id: "isnet", label: "Chất lượng cao", hint: "~160MB, chi tiết tóc/viền tốt nhất, chậm hơn" },
];

interface Item {
  id: string;
  file: File;
  previewUrl: string;
  status: Status;
  cutoutBlob?: Blob; // PNG trong suốt, giữ lại để đổi nền không cần chạy lại AI
  resultUrl?: string;
  resultBlob?: Blob;
  error?: string;
}

const MIN_SPINNER_MS = 1100;
const HOLD_RESULT_MS = 900;
const MAX_SIZE_MB = 15;
const MAX_FILES = 20;
const ACCEPT = {
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/webp": [".webp"],
};

const readyKey = (m: Model) => `rmbg.ready.${m}`;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const formatSize = (b: number) =>
  b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(2)} MB`;

async function applyBackground(cutout: Blob, color: string | null): Promise<Blob> {
  if (!color) return cutout;
  const bmp = await createImageBitmap(cutout);
  const c = document.createElement("canvas");
  c.width = bmp.width;
  c.height = bmp.height;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(bmp, 0, 0);
  bmp.close();
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Không xuất được ảnh"))), "image/png"));
}

export default function RemoveBackground() {
  const [items, setItems] = useState<Item[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalId, setModalId] = useState<string | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [model, setModel] = useState<Model>("isnet_fp16");
  const [bg, setBg] = useState<Bg>("transparent");
  const [customColor, setCustomColor] = useState("#3b82f6");
  const [busy, setBusy] = useState(false);
  const [zipping, setZipping] = useState(false);
  const [phase, setPhase] = useState<"idle" | "download" | "compute">("idle");
  const [dlProgress, setDlProgress] = useState(0);
  // Model đã từng tải về máy này → lần sau chỉ đọc từ cache, không báo "đang tải"
  const [warm, setWarm] = useState(false);
  const itemsRef = useRef<Item[]>([]);
  itemsRef.current = items;
  const runningRef = useRef(false);
  const fetchState = useRef<Record<string, { c: number; t: number }>>({});

  const bgColor = bg === "transparent" ? null : bg === "white" ? "#ffffff" : bg === "black" ? "#000000" : customColor;
  const modalItem = items.find((i) => i.id === modalId) ?? items[0];
  const previewItem = items.find((i) => i.id === previewId);
  const doneCount = items.filter((i) => i.status === "done").length;
  const finishedCount = items.filter((i) => i.status === "done" || i.status === "error").length;

  useEffect(
    () => () => {
      for (const it of itemsRef.current) {
        URL.revokeObjectURL(it.previewUrl);
        if (it.resultUrl) URL.revokeObjectURL(it.resultUrl);
      }
    },
    [],
  );

  const patch = (id: string, p: Partial<Item>) => setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...p } : i)));

  const addFiles = useCallback((files: File[]) => {
    const added = files.map((file) => ({
      id: crypto.randomUUID(),
      file,
      previewUrl: URL.createObjectURL(file),
      status: "pending" as Status,
    }));
    if (!added.length) return;
    setItems((prev) => [...prev, ...added]);
  }, []);

  // Đổi màu nền → ghép lại từ cutout đã có, không cần chạy lại AI
  useEffect(() => {
    let cancelled = false;
    (async () => {
      for (const it of itemsRef.current) {
        if (it.status !== "done" || !it.cutoutBlob) continue;
        const blob = await applyBackground(it.cutoutBlob, bgColor);
        if (cancelled) return;
        if (it.resultUrl) URL.revokeObjectURL(it.resultUrl);
        patch(it.id, { resultBlob: blob, resultUrl: URL.createObjectURL(blob) });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [bgColor]);

  const run = useCallback(async () => {
    if (runningRef.current) return;
    runningRef.current = true;
    setBusy(true);
    setModalOpen(true); // vừa import xong là mở modal xử lý
    fetchState.current = {};
    setDlProgress(0);
    setWarm(localStorage.getItem(readyKey(model)) === "1");
    setPhase("download");
    let removeBackground: typeof import("@imgly/background-removal").removeBackground;
    try {
      installModelCache(); // model được lưu bền vững trong Cache Storage, lần sau không phải tải lại
      ({ removeBackground } = await import("@imgly/background-removal"));
    } catch {
      for (const it of itemsRef.current)
        if (it.status === "pending") patch(it.id, { status: "error", error: "Không tải được thư viện AI" });
      runningRef.current = false;
      setBusy(false);
      setPhase("idle");
      return;
    }

    for (;;) {
      const it = itemsRef.current.find((i) => i.status === "pending");
      if (!it) break;
      patch(it.id, { status: "processing", error: undefined });
      setModalId(it.id); // modal luôn hiển thị ảnh đang xử lý
      const started = Date.now();
      try {
        const cutout = await removeBackground(it.file, {
          model,
          output: { format: "image/png" },
          progress: (key, current, total) => {
            if (key.startsWith("fetch")) {
              fetchState.current[key] = { c: current, t: total };
              const all = Object.values(fetchState.current);
              const t = all.reduce((s, x) => s + x.t, 0);
              const c = all.reduce((s, x) => s + x.c, 0);
              setPhase("download");
              setDlProgress(t ? Math.min(100, Math.round((c / t) * 100)) : 0);
            } else {
              setPhase("compute");
            }
          },
        });
        localStorage.setItem(readyKey(model), "1");
        setWarm(true);
        const wait = MIN_SPINNER_MS - (Date.now() - started);
        if (wait > 0) await sleep(wait);
        const result = await applyBackground(cutout, bgColor);
        patch(it.id, {
          status: "done",
          cutoutBlob: cutout,
          resultBlob: result,
          resultUrl: URL.createObjectURL(result),
        });
      } catch (e) {
        patch(it.id, {
          status: "error",
          error: e instanceof Error ? e.message : "Xử lý thất bại (kiểm tra kết nối để tải model)",
        });
      }
      // Dừng một chút để kịp thấy kết quả trước khi sang ảnh kế
      if (itemsRef.current.some((i) => i.status === "pending")) await sleep(HOLD_RESULT_MS);
    }
    runningRef.current = false;
    setPhase("idle");
    setBusy(false);
  }, [model, bgColor]);

  // Tự chạy ngay khi có ảnh mới, không cần bấm nút
  useEffect(() => {
    if (!busy && items.some((i) => i.status === "pending")) void run();
  }, [items, busy, run]);

  const outName = (it: Item) => `${it.file.name.replace(/\.[^.]+$/, "")}-nobg.png`;

  const download = (it: Item) => {
    if (!it.resultUrl) return;
    const a = document.createElement("a");
    a.href = it.resultUrl;
    a.download = outName(it);
    a.click();
  };

  const downloadZip = async () => {
    setZipping(true);
    try {
      const files: Record<string, Uint8Array> = {};
      for (const it of items) {
        if (it.status !== "done" || !it.resultBlob) continue;
        let name = outName(it);
        for (let n = 2; name in files; n++) name = outName(it).replace(/(\.[^.]+)$/, `-${n}$1`);
        files[name] = new Uint8Array(await it.resultBlob.arrayBuffer());
      }
      const zipped = zipSync(files, { level: 0 });
      await sleep(350);
      const url = URL.createObjectURL(new Blob([zipped as BlobPart], { type: "application/zip" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "removed-background.zip";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } finally {
      setZipping(false);
    }
  };

  const remove = (id: string) => {
    const it = items.find((i) => i.id === id);
    if (it) {
      URL.revokeObjectURL(it.previewUrl);
      if (it.resultUrl) URL.revokeObjectURL(it.resultUrl);
    }
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  const clearAll = () => {
    for (const it of items) {
      URL.revokeObjectURL(it.previewUrl);
      if (it.resultUrl) URL.revokeObjectURL(it.resultUrl);
    }
    setItems([]);
    setModalOpen(false);
  };

  const retry = (id: string) => patch(id, { status: "pending", error: undefined });

  return (
    <div className="max-w-7xl mx-auto h-full flex flex-col space-y-4">
      {items.length > 0 && (
      <header className="flex items-end justify-between border-b border-border/50 pb-2 shrink-0">
        <div>
          <div className="flex items-center gap-1.5 font-semibold mb-1">
            <span className="material-symbols-outlined text-sm">auto_fix_high</span>
            <span className="text-xs uppercase tracking-widest text-muted-foreground">Media</span>
          </div>
          <h2 className="text-2xl font-bold text-primary">Remove Background</h2>
        </div>
        <p className="text-xs text-muted-foreground hidden sm:block">
          AI chạy ngay trên trình duyệt, ảnh không được upload đi đâu.
        </p>
      </header>
      )}

      {items.length > 0 && (
      <div className="bg-card border border-border rounded-xl px-4 py-3 shadow-sm flex flex-wrap items-center gap-x-6 gap-y-2 shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold">Model</span>
          <div className="flex bg-muted rounded-lg p-1">
            {MODELS.map((m) => (
              <button
                key={m.id}
                title={m.hint}
                disabled={busy}
                onClick={() => setModel(m.id)}
                className={`px-3 py-1.5 text-sm font-semibold rounded-md transition-all disabled:opacity-60 ${
                  model === m.id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
        {items.length > 0 && (
          <div className="ml-auto flex items-center gap-2">
            {doneCount > 1 && (
              <button
                onClick={downloadZip}
                disabled={zipping || busy}
                className="px-3 py-1.5 rounded-lg border border-border text-sm font-semibold flex items-center gap-1.5 hover:bg-muted disabled:opacity-60"
              >
                {zipping ? <RingSpinner size={16} /> : <span className="material-symbols-outlined text-[18px]">folder_zip</span>}
                {zipping ? "Đang nén zip..." : `Tải tất cả (.zip, ${doneCount})`}
              </button>
            )}
            <button
              onClick={clearAll}
              disabled={busy}
              className="px-2 py-1 text-xs font-medium text-muted-foreground hover:text-destructive transition-colors flex items-center gap-1 disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[16px]">delete_sweep</span>
              Xóa tất cả
            </button>
          </div>
        )}
      </div>
      )}

      <ImagePicker
        className="flex-1 min-h-0 overflow-y-auto no-scrollbar pb-2"
        accept={ACCEPT}
        maxSizeMB={MAX_SIZE_MB}
        maxFiles={MAX_FILES}
        count={items.length}
        onFiles={addFiles}
        formatsLabel="JPG, PNG, WebP"
        renderEmpty={({ open, isDragActive, isDragReject }) => (
          <div className="rounded-3xl bg-gradient-to-b from-violet-500/15 via-sky-500/5 to-transparent px-4 py-10 sm:py-14">
            <div className="text-center max-w-3xl mx-auto">
              <h2 className="text-4xl sm:text-5xl font-bold tracking-tight text-foreground">
                Xóa nền ảnh{" "}
                <span className="bg-gradient-to-r from-violet-500 to-cyan-500 bg-clip-text text-transparent">
                  trong vài giây
                </span>
              </h2>
              <p className="mt-4 text-base sm:text-lg text-muted-foreground">
                AI tách chủ thể khỏi nền ngay trên trình duyệt. Ảnh không được upload đi đâu, dùng miễn phí, không cần đăng nhập.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-5xl mx-auto">
              <DemoCompare />

              <motion.div
                animate={{ scale: isDragActive ? 1.02 : 1 }}
                className={`relative aspect-[4/3] rounded-2xl border-2 border-dashed bg-card/80 backdrop-blur flex flex-col items-center justify-center gap-4 p-6 text-center transition-colors ${
                  isDragReject
                    ? "border-destructive bg-destructive/5"
                    : isDragActive
                      ? "border-violet-500 bg-violet-500/10"
                      : "border-border"
                }`}
              >
                <p className="text-base text-foreground">
                  {isDragReject ? "File này không được hỗ trợ" : isDragActive ? "Thả ảnh vào đây" : "Kéo thả ảnh vào đây hoặc"}
                </p>
                <motion.button
                  type="button"
                  onClick={open}
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.97 }}
                  className="px-6 py-3 rounded-xl text-white font-semibold flex items-center gap-2 shadow-lg shadow-violet-500/30 bg-gradient-to-r from-violet-500 to-indigo-500"
                >
                  <span className="material-symbols-outlined text-[20px]">cloud_upload</span>
                  Tải ảnh lên
                </motion.button>
                <p className="text-xs text-muted-foreground">
                  JPG, PNG, WebP · tối đa {MAX_SIZE_MB}MB/ảnh · tối đa {MAX_FILES} ảnh
                </p>
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-muted-foreground">Chất lượng</span>
                  <div className="flex bg-muted rounded-lg p-0.5">
                    {MODELS.map((m) => (
                      <button
                        key={m.id}
                        title={m.hint}
                        onClick={() => setModel(m.id)}
                        className={`px-2.5 py-1 font-semibold rounded-md transition-all ${
                          model === m.id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        )}
      >
        {items.map((it) => (
          <ImageCard
            key={it.id}
            name={it.file.name}
            originalUrl={it.previewUrl}
            resultUrl={it.resultUrl}
            status={it.status}
            processingLabel={phase === "download" ? (warm ? "Đang khởi động AI..." : "Đang tải model AI...") : "AI đang tách nền..."}
            info={
              it.status === "done" && it.resultBlob ? (
                <>
                  {formatSize(it.file.size)} → <b>{formatSize(it.resultBlob.size)}</b> PNG
                </>
              ) : (
                formatSize(it.file.size)
              )
            }
            error={it.error}
            downloadLabel="PNG"
            onDownload={() => download(it)}
            onRemove={() => remove(it.id)}
            removeDisabled={it.status === "processing"}
            onPreview={() => setPreviewId(it.id)}
          />
        ))}
      </ImagePicker>

      <ProcessingModal
        open={modalOpen && !!modalItem}
        title="Xóa nền"
        onClose={() => setModalOpen(false)}
        footer={
          !modalItem ? null : busy ? (
            <div className="flex flex-col items-center gap-2">
              <div className="flex items-center gap-3">
                <RingSpinner />
                <GradientText>
                  {phase === "download"
                    ? warm
                      ? "Đang khởi động AI..."
                      : `Đang tải model AI (chỉ lần đầu)${dlProgress ? ` ${dlProgress}%` : ""}...`
                    : `Đang xóa nền... (${Math.min(finishedCount + 1, items.length)}/${items.length})`}
                </GradientText>
              </div>
              {phase === "download" && !warm && dlProgress > 0 && (
                <div className="w-56 h-1 rounded bg-muted overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-violet-500 to-cyan-500 transition-all"
                    style={{ width: `${dlProgress}%` }}
                  />
                </div>
              )}
            </div>
          ) : modalItem.status === "error" ? (
            <div className="flex flex-col items-center gap-2">
              <span className="text-sm text-destructive font-medium flex items-center gap-1">
                <span className="material-symbols-outlined text-[18px]">error</span>
                {modalItem.error}
              </span>
              <div className="flex gap-2">
                <button
                  onClick={() => retry(modalItem.id)}
                  className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-semibold"
                >
                  Thử lại
                </button>
                <button
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-border bg-card text-sm font-semibold hover:bg-muted"
                >
                  Đóng
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3">
              <div className="flex items-center gap-3">
                <span className="text-sm font-semibold text-muted-foreground">Thêm nền</span>
                <div className="flex items-center gap-2">
                  {(
                    [
                      ["transparent", "Trong suốt"],
                      ["white", "Trắng"],
                      ["black", "Đen"],
                    ] as [Bg, string][]
                  ).map(([id, label]) => (
                    <motion.button
                      key={id}
                      whileHover={{ scale: 1.12 }}
                      whileTap={{ scale: 0.92 }}
                      title={label}
                      onClick={() => setBg(id)}
                      className={`w-8 h-8 rounded-full border-2 ${
                        bg === id ? "border-primary ring-2 ring-primary/30" : "border-border"
                      }`}
                      style={id === "transparent" ? checkerStyle : { background: id === "white" ? "#fff" : "#000" }}
                    />
                  ))}
                  <label
                    title="Chọn màu"
                    className={`relative w-8 h-8 rounded-full border-2 cursor-pointer overflow-hidden ${
                      bg === "custom" ? "border-primary ring-2 ring-primary/30" : "border-border"
                    }`}
                    style={{ background: "conic-gradient(red, yellow, lime, aqua, blue, magenta, red)" }}
                  >
                    <input
                      type="color"
                      value={customColor}
                      onChange={(e) => {
                        setCustomColor(e.target.value);
                        setBg("custom");
                      }}
                      className="absolute inset-0 opacity-0 cursor-pointer"
                    />
                  </label>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <motion.button
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => download(modalItem)}
                  className="px-6 py-2.5 rounded-xl text-white text-sm font-semibold flex items-center gap-1.5 shadow-lg shadow-violet-500/30 bg-gradient-to-r from-violet-500 to-indigo-500"
                >
                  <span className="material-symbols-outlined text-[18px]">download</span>
                  Tải xuống PNG
                </motion.button>
                {doneCount > 1 && (
                  <button
                    onClick={downloadZip}
                    disabled={zipping}
                    className="px-4 py-2.5 rounded-xl border border-border bg-card text-sm font-semibold flex items-center gap-1.5 hover:bg-muted disabled:opacity-60"
                  >
                    {zipping ? <RingSpinner size={18} /> : <span className="material-symbols-outlined text-[18px]">folder_zip</span>}
                    {zipping ? "Đang nén zip..." : `Tải tất cả (.zip, ${doneCount})`}
                  </button>
                )}
                <button
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-border bg-card text-sm font-semibold hover:bg-muted"
                >
                  Đóng
                </button>
              </div>
            </div>
          )
        }
      >
        {modalItem && (
          <>
            <SweepImage
              key={modalItem.id}
              originalUrl={modalItem.previewUrl}
              resultUrl={modalItem.resultUrl}
              alt={modalItem.file.name}
              processing={modalItem.status === "processing"}
              done={modalItem.status === "done"}
              onClick={() => setPreviewId(modalItem.id)}
            />
            <p className="text-xs text-muted-foreground truncate max-w-full">
              {modalItem.file.name} · {formatSize(modalItem.file.size)}
              {modalItem.status === "done" && modalItem.resultBlob && <> → {formatSize(modalItem.resultBlob.size)} PNG</>}
            </p>
            {items.length > 1 && (
              <div className="flex items-center gap-2 flex-wrap justify-center">
                {items.map((it) => (
                  <button
                    key={it.id}
                    onClick={() => setModalId(it.id)}
                    className={`relative w-14 h-14 rounded-xl overflow-hidden border-2 transition-all ${
                      it.id === modalItem.id ? "border-primary" : "border-border opacity-70 hover:opacity-100"
                    }`}
                    style={checkerStyle}
                  >
                    <img
                      src={it.status === "done" && it.resultUrl ? it.resultUrl : it.previewUrl}
                      alt=""
                      draggable={false}
                      className="w-full h-full object-cover"
                    />
                    {it.status === "processing" && (
                      <span className="absolute inset-0 flex items-center justify-center bg-background/60">
                        <RingSpinner size={20} />
                      </span>
                    )}
                    {it.status === "error" && (
                      <span className="absolute inset-0 flex items-center justify-center bg-destructive/40 text-white">
                        <span className="material-symbols-outlined text-[18px]">error</span>
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </ProcessingModal>

      <ComparePreview
        open={!!previewItem && previewItem.status === "done"}
        onClose={() => setPreviewId(null)}
        originalUrl={previewItem?.previewUrl}
        resultUrl={previewItem?.resultUrl}
        name={previewItem?.file.name}
        onDownload={previewItem ? () => download(previewItem) : undefined}
        downloadLabel="Tải xuống PNG"
      />
    </div>
  );
}
