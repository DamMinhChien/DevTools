import { useCallback, useEffect, useRef, useState } from "react";
import { ImagePicker } from "../../../components/media/ImagePicker";
import { ImageCard } from "../../../components/media/ImageCard";
import { ProcessingModal } from "../../../components/media/ProcessingModal";
import { ComparePreview } from "../../../components/media/ComparePreview";
import { GradientText, RingSpinner, SweepImage, checkerStyle } from "../../../components/media/SweepImage";
import { zipSync } from "fflate";

type Format = "png" | "jpeg" | "webp" | "bmp" | "ico";

const FORMATS: { id: Format; label: string; mime: string; ext: string; lossy: boolean }[] = [
  { id: "png", label: "PNG", mime: "image/png", ext: "png", lossy: false },
  { id: "jpeg", label: "JPG", mime: "image/jpeg", ext: "jpg", lossy: true },
  { id: "webp", label: "WebP", mime: "image/webp", ext: "webp", lossy: true },
  { id: "bmp", label: "BMP", mime: "image/bmp", ext: "bmp", lossy: false },
  { id: "ico", label: "ICO", mime: "image/x-icon", ext: "ico", lossy: false },
];

type Status = "pending" | "processing" | "done" | "error";

interface Item {
  id: string;
  file: File;
  previewUrl: string;
  status: Status;
  resultBlob?: Blob;
  resultUrl?: string;
  resultName?: string;
  error?: string;
  width?: number;
  height?: number;
}

const MIN_SPINNER_MS = 1100;
const HOLD_RESULT_MS = 900;
const MAX_SIZE_MB = 25;
const MAX_FILES = 30;
const ACCEPT = {
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/webp": [".webp"],
  "image/gif": [".gif"],
  "image/bmp": [".bmp"],
  "image/svg+xml": [".svg"],
  "image/avif": [".avif"],
  "image/x-icon": [".ico"],
  "image/vnd.microsoft.icon": [".ico"],
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const formatSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
};

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Không đọc được ảnh (định dạng không được hỗ trợ?)"));
    img.src = url;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b && b.type === mime ? resolve(b) : reject(new Error(`Trình duyệt không hỗ trợ xuất ${mime}`))),
      mime,
      quality,
    );
  });
}

// BMP 32-bit (BGRA, bottom-up) thuần JS
function encodeBmp(canvas: HTMLCanvasElement): Blob {
  const { width, height } = canvas;
  const data = canvas.getContext("2d")!.getImageData(0, 0, width, height).data;
  const pixelBytes = width * height * 4;
  const buf = new ArrayBuffer(54 + pixelBytes);
  const v = new DataView(buf);
  v.setUint8(0, 0x42);
  v.setUint8(1, 0x4d);
  v.setUint32(2, 54 + pixelBytes, true);
  v.setUint32(10, 54, true);
  v.setUint32(14, 40, true);
  v.setInt32(18, width, true);
  v.setInt32(22, height, true);
  v.setUint16(26, 1, true);
  v.setUint16(28, 32, true);
  v.setUint32(34, pixelBytes, true);
  const out = new Uint8Array(buf, 54);
  for (let y = 0; y < height; y++) {
    const src = (height - 1 - y) * width * 4;
    const dst = y * width * 4;
    for (let x = 0; x < width; x++) {
      const s = src + x * 4;
      const d = dst + x * 4;
      out[d] = data[s + 2];
      out[d + 1] = data[s + 1];
      out[d + 2] = data[s];
      out[d + 3] = data[s + 3];
    }
  }
  return new Blob([buf], { type: "image/bmp" });
}

// ICO chứa 1 ảnh PNG (tối đa 256x256)
async function encodeIco(img: HTMLImageElement): Promise<Blob> {
  const scale = Math.min(1, 256 / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  c.getContext("2d")!.drawImage(img, 0, 0, w, h);
  const png = new Uint8Array(await (await canvasToBlob(c, "image/png")).arrayBuffer());
  const header = new ArrayBuffer(22);
  const v = new DataView(header);
  v.setUint16(2, 1, true);
  v.setUint16(4, 1, true);
  v.setUint8(6, w >= 256 ? 0 : w);
  v.setUint8(7, h >= 256 ? 0 : h);
  v.setUint16(10, 1, true);
  v.setUint16(12, 32, true);
  v.setUint32(14, png.length, true);
  v.setUint32(18, 22, true);
  return new Blob([header, png], { type: "image/x-icon" });
}

async function convertFile(file: File, format: Format, quality: number, bg: string) {
  const fmt = FORMATS.find((f) => f.id === format)!;
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    // SVG không có kích thước tự nhiên → fallback
    const width = img.naturalWidth || 1024;
    const height = img.naturalHeight || 1024;
    let blob: Blob;
    if (format === "ico") {
      blob = await encodeIco(img);
    } else {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d")!;
      // JPG không có alpha → tô nền
      if (format === "jpeg") {
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);
      }
      ctx.drawImage(img, 0, 0, width, height);
      blob =
        format === "bmp"
          ? encodeBmp(canvas)
          : await canvasToBlob(canvas, fmt.mime, fmt.lossy ? quality : undefined);
    }
    const base = file.name.replace(/\.[^.]+$/, "");
    return { blob, name: `${base}.${fmt.ext}`, width, height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function Spinner() {
  return (
    <span className="inline-block w-4 h-4 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
  );
}

export default function ImageConverter() {
  const [items, setItems] = useState<Item[]>([]);
  const [format, setFormat] = useState<Format>("png");
  const [quality, setQuality] = useState(0.92);
  const [bg, setBg] = useState("#ffffff");
  const [busy, setBusy] = useState(false);
  const [zipping, setZipping] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalId, setModalId] = useState<string | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [progress, setProgress] = useState({ index: 0, total: 0 });
  const itemsRef = useRef<Item[]>([]);
  itemsRef.current = items;

  const fmt = FORMATS.find((f) => f.id === format)!;

  // Dọn object URL khi rời trang
  useEffect(
    () => () => {
      for (const it of itemsRef.current) {
        URL.revokeObjectURL(it.previewUrl);
        if (it.resultUrl) URL.revokeObjectURL(it.resultUrl);
      }
    },
    [],
  );

  const patch = (id: string, p: Partial<Item>) =>
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...p } : i)));

  const addFiles = useCallback((files: FileList | File[]) => {
    const imgs = Array.from(files).filter((f) => f.type.startsWith("image/"));
    if (!imgs.length) return;
    setItems((prev) => [
      ...prev,
      ...imgs.map((file) => ({
        id: `${file.name}-${file.size}-${crypto.randomUUID()}`,
        file,
        previewUrl: URL.createObjectURL(file),
        status: "pending" as Status,
      })),
    ]);
  }, []);

  const runConvert = async () => {
    setBusy(true);
    setModalOpen(true);
    const queue = [...itemsRef.current];
    for (const [idx, it] of queue.entries()) {
      patch(it.id, { status: "processing", error: undefined });
      setModalId(it.id);
      setProgress({ index: idx + 1, total: queue.length });
      const started = Date.now();
      try {
        const r = await convertFile(it.file, format, quality, bg);
        const wait = MIN_SPINNER_MS - (Date.now() - started);
        if (wait > 0) await sleep(wait);
        if (it.resultUrl) URL.revokeObjectURL(it.resultUrl);
        patch(it.id, {
          status: "done",
          resultBlob: r.blob,
          resultUrl: URL.createObjectURL(r.blob),
          resultName: r.name,
          width: r.width,
          height: r.height,
        });
      } catch (e) {
        const wait = MIN_SPINNER_MS - (Date.now() - started);
        if (wait > 0) await sleep(wait);
        patch(it.id, { status: "error", error: e instanceof Error ? e.message : "Lỗi không xác định" });
      }
      // Dừng một chút để người dùng kịp thấy ảnh kết quả trước khi sang ảnh kế
      if (idx < queue.length - 1) await sleep(HOLD_RESULT_MS);
    }
    setBusy(false);
  };

  const download = (it: Item) => {
    if (!it.resultUrl || !it.resultName) return;
    const a = document.createElement("a");
    a.href = it.resultUrl;
    a.download = it.resultName;
    a.click();
  };

  const downloadAll = async () => {
    setZipping(true);
    try {
      const files: Record<string, Uint8Array> = {};
      for (const it of items) {
        if (it.status !== "done" || !it.resultBlob || !it.resultName) continue;
        let name = it.resultName;
        for (let n = 2; name in files; n++) name = it.resultName.replace(/(\.[^.]+)$/, `-${n}$1`);
        files[name] = new Uint8Array(await it.resultBlob.arrayBuffer());
      }
      // Ảnh đã nén sẵn nên chỉ đóng gói (level 0) cho nhanh
      const zipped = zipSync(files, { level: 0 });
      await sleep(350);
      const url = URL.createObjectURL(new Blob([zipped as BlobPart], { type: "application/zip" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `images-${fmt.ext}.zip`;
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
  };

  const doneCount = items.filter((i) => i.status === "done").length;
  const modalItem = items.find((i) => i.id === modalId) ?? items[0];
  const previewItem = items.find((i) => i.id === previewId);

  return (
    <div className="max-w-7xl mx-auto h-full flex flex-col space-y-4">
      <header className="flex items-end justify-between border-b border-border/50 pb-2 shrink-0">
        <div>
          <div className="flex items-center gap-1.5 font-semibold mb-1">
            <span className="material-symbols-outlined text-sm">image</span>
            <span className="text-xs uppercase tracking-widest text-muted-foreground">Media</span>
          </div>
          <h2 className="text-2xl font-bold text-primary">Image Converter</h2>
        </div>
        <p className="text-xs text-muted-foreground hidden sm:block">
          Xử lý 100% trên trình duyệt, ảnh không được upload đi đâu.
        </p>
      </header>

      {/* Options */}
      <div className="bg-card border border-border rounded-xl p-4 shadow-sm flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold">Chuyển sang</span>
          <div className="flex bg-muted rounded-lg p-1">
            {FORMATS.map((f) => (
              <button
                key={f.id}
                onClick={() => setFormat(f.id)}
                className={`px-3 py-1.5 text-sm font-semibold rounded-md transition-all ${
                  format === f.id
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {fmt.lossy && (
          <label className="flex items-center gap-2 text-sm">
            <span className="font-semibold">Chất lượng</span>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.01}
              value={quality}
              onChange={(e) => setQuality(Number(e.target.value))}
              className="w-32 accent-primary"
            />
            <span className="w-10 text-muted-foreground tabular-nums">{Math.round(quality * 100)}%</span>
          </label>
        )}

        {format === "jpeg" && (
          <label className="flex items-center gap-2 text-sm">
            <span className="font-semibold">Màu nền (cho ảnh trong suốt)</span>
            <input
              type="color"
              value={bg}
              onChange={(e) => setBg(e.target.value)}
              className="w-8 h-8 rounded cursor-pointer bg-transparent border border-border"
            />
          </label>
        )}

        {format === "ico" && (
          <span className="text-xs text-muted-foreground">ICO tự thu nhỏ về tối đa 256×256.</span>
        )}
      </div>

      {/* Actions */}
      {items.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            onClick={runConvert}
            disabled={busy}
            className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-semibold flex items-center gap-2 disabled:opacity-60 hover:opacity-90 transition-opacity"
          >
            {busy ? (
              <span className="inline-block w-4 h-4 border-2 border-primary-foreground/40 border-t-primary-foreground rounded-full animate-spin" />
            ) : (
              <span className="material-symbols-outlined text-[18px]">autorenew</span>
            )}
            {busy ? "Đang chuyển đổi..." : `Chuyển ${items.length} ảnh sang ${fmt.label}`}
          </button>
          {doneCount > 1 && (
            <button
              onClick={downloadAll}
              disabled={zipping || busy}
              className="px-4 py-2 rounded-lg border border-border text-sm font-semibold flex items-center gap-2 hover:bg-muted transition-colors disabled:opacity-60"
            >
              {zipping ? <Spinner /> : <span className="material-symbols-outlined text-[18px]">folder_zip</span>}
              {zipping ? "Đang nén zip..." : `Tải tất cả (.zip, ${doneCount} ảnh)`}
            </button>
          )}
          <button
            onClick={clearAll}
            disabled={busy}
            className="ml-auto px-2 py-1 text-xs font-medium text-muted-foreground hover:text-destructive transition-colors flex items-center gap-1 disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[16px]">delete_sweep</span>
            Xóa tất cả
          </button>
        </div>
      )}

      <ImagePicker
        className="flex-1 min-h-0 overflow-y-auto no-scrollbar pb-2"
        accept={ACCEPT}
        maxSizeMB={MAX_SIZE_MB}
        maxFiles={MAX_FILES}
        count={items.length}
        onFiles={addFiles}
        formatsLabel="JPG, PNG, WebP, GIF, BMP, SVG, AVIF, ICO"
      >
        {items.map((it) => (
          <ImageCard
            key={it.id}
            name={it.file.name}
            originalUrl={it.previewUrl}
            resultUrl={it.resultUrl}
            status={it.status}
            processingLabel={`Đang chuyển sang ${fmt.label}...`}
            info={
              it.status === "done" && it.resultBlob ? (
                <>
                  {formatSize(it.file.size)} → <b>{formatSize(it.resultBlob.size)}</b>
                  {it.width && ` · ${it.width}×${it.height}`}
                </>
              ) : (
                formatSize(it.file.size)
              )
            }
            error={it.error}
            downloadLabel={it.resultName?.split(".").pop()?.toUpperCase() ?? "Tải"}
            onDownload={() => download(it)}
            onRemove={() => remove(it.id)}
            removeDisabled={it.status === "processing"}
            onPreview={() => setPreviewId(it.id)}
          />
        ))}
      </ImagePicker>

      <ProcessingModal
        open={modalOpen && !!modalItem}
        title={`Chuyển sang ${fmt.label}`}
        onClose={() => setModalOpen(false)}
        footer={
          !modalItem ? null : busy ? (
            <div className="flex items-center gap-3">
              <RingSpinner />
              <GradientText>
                Đang chuyển sang {fmt.label}... ({progress.index}/{progress.total})
              </GradientText>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-2">
              {modalItem.status === "error" ? (
                <span className="text-sm text-destructive font-medium flex items-center gap-1">
                  <span className="material-symbols-outlined text-[18px]">error</span>
                  {modalItem.error}
                </span>
              ) : (
                <button
                  onClick={() => download(modalItem)}
                  className="px-6 py-2.5 rounded-xl text-white text-sm font-semibold flex items-center gap-1.5 shadow-lg shadow-violet-500/30 bg-gradient-to-r from-violet-500 to-indigo-500 hover:opacity-95"
                >
                  <span className="material-symbols-outlined text-[18px]">download</span>
                  Tải xuống {modalItem.resultName?.split(".").pop()?.toUpperCase()}
                </button>
              )}
              {doneCount > 1 && (
                <button
                  onClick={downloadAll}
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
              {modalItem.status === "done" && modalItem.resultBlob && (
                <>
                  {" → "}
                  {formatSize(modalItem.resultBlob.size)}
                  {modalItem.width && ` · ${modalItem.width}×${modalItem.height}`}
                </>
              )}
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
        downloadLabel={`Tải xuống ${previewItem?.resultName?.split(".").pop()?.toUpperCase() ?? ""}`}
      />
    </div>
  );
}
