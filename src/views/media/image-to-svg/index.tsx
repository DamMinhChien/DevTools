import { useCallback, useEffect, useRef, useState } from "react";
import { OptionPicker } from "../../../components/OptionPicker";
import { zipSync } from "fflate";
import { ImagePicker } from "../../../components/media/ImagePicker";
import { ImageCard } from "../../../components/media/ImageCard";
import { ComparePreview } from "../../../components/media/ComparePreview";
import { useTranslation } from "../../../i18n/react";
import type { TraceRequest, TraceResponse } from "../../../lib/vtracer/worker";

type Status = "pending" | "processing" | "done" | "error";
type Preset = "poster" | "photo" | "bw";
type Mode = "spline" | "polygon" | "pixel";

interface Item {
  id: string;
  file: File;
  previewUrl: string;
  status: Status;
  svg?: string;
  resultUrl?: string;
  resultSize?: number;
  error?: string;
}

const PRESETS: Preset[] = ["poster", "photo", "bw"];

const MODES: Mode[] = ["spline", "polygon", "pixel"];
type Detail = "low" | "medium" | "high";
const DETAILS: Detail[] = ["low", "medium", "high"];
/** Độ chính xác màu và ngưỡng tách lớp màu của VTracer: càng chính xác thì càng giữ được nét nhỏ */
const DETAIL_PARAMS: Record<Detail, { colorPrecision: number; layerDifference: number }> = {
  low: { colorPrecision: 5, layerDifference: 24 },
  medium: { colorPrecision: 6, layerDifference: 16 },
  high: { colorPrecision: 8, layerDifference: 6 },
};

const MAX_SIZE_MB = 15;
const MAX_FILES = 20;
const MAX_SIDE = 2000; // Ảnh lớn hơn sẽ được thu nhỏ trước khi trace để không bị treo
const ACCEPT = {
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/webp": [".webp"],
  "image/gif": [".gif"],
  "image/bmp": [".bmp"],
};

const formatSize = (b: number) =>
  b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(2)} MB`;

async function toPixels(file: File) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * scale));
  const h = Math.max(1, Math.round(bmp.height * scale));
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  return { rgba: ctx.getImageData(0, 0, w, h).data, width: w, height: h };
}

export default function ImageToSvg() {
  const { t } = useTranslation("image-to-svg");
  const [items, setItems] = useState<Item[]>([]);
  const [preset, setPreset] = useState<Preset>("poster");
  const [mode, setMode] = useState<Mode>("spline");
  const [detail, setDetail] = useState<Detail>("high");
  const [speckle, setSpeckle] = useState(2);
  const [colors, setColors] = useState(16);
  const [simplify, setSimplify] = useState(0);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const itemsRef = useRef<Item[]>([]);
  itemsRef.current = items;
  const workerRef = useRef<Worker | null>(null);
  const runningRef = useRef(false);

  const patch = (id: string, p: Partial<Item>) => setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...p } : i)));

  const getWorker = () => {
    workerRef.current ??= new Worker(new URL("../../../lib/vtracer/worker.ts", import.meta.url), { type: "module" });
    return workerRef.current;
  };

  useEffect(
    () => () => {
      workerRef.current?.terminate();
      for (const it of itemsRef.current) {
        URL.revokeObjectURL(it.previewUrl);
        if (it.resultUrl) URL.revokeObjectURL(it.resultUrl);
      }
    },
    [],
  );

  const addFiles = useCallback((files: File[]) => {
    setItems((prev) => [
      ...prev,
      ...files.map((file) => ({
        id: crypto.randomUUID(),
        file,
        previewUrl: URL.createObjectURL(file),
        status: "pending" as Status,
      })),
    ]);
  }, []);

  const trace = useCallback(
    (it: Item) =>
      new Promise<string>(async (resolve, reject) => {
        const { rgba, width, height } = await toPixels(it.file);
        const options: Record<string, unknown> = { preset, mode, filterSpeckle: speckle, ...DETAIL_PARAMS[detail] };
        // Chi tiết cao giữ nguyên màu gốc, chỉ giới hạn số màu ở mức thấp/vừa
        if (preset !== "bw" && detail !== "high") options.maxColors = colors;
        if (simplify > 0) options.simplify = simplify;
        const worker = getWorker();
        const onMsg = (e: MessageEvent<TraceResponse>) => {
          if (e.data.id !== it.id) return;
          worker.removeEventListener("message", onMsg);
          "svg" in e.data ? resolve(e.data.svg) : reject(new Error(e.data.error));
        };
        worker.addEventListener("message", onMsg);
        const req: TraceRequest = { id: it.id, rgba, width, height, options };
        worker.postMessage(req, [rgba.buffer]);
      }),
    [preset, mode, detail, speckle, colors, simplify],
  );

  // Xử lý lần lượt các ảnh đang chờ
  useEffect(() => {
    if (runningRef.current) return;
    if (!items.some((i) => i.status === "pending")) return;
    runningRef.current = true;
    setBusy(true);
    (async () => {
      for (;;) {
        const it = itemsRef.current.find((i) => i.status === "pending");
        if (!it) break;
        patch(it.id, { status: "processing", error: undefined });
        try {
          const svg = await trace(it);
          const blob = new Blob([svg], { type: "image/svg+xml" });
          if (it.resultUrl) URL.revokeObjectURL(it.resultUrl);
          patch(it.id, { status: "done", svg, resultUrl: URL.createObjectURL(blob), resultSize: blob.size });
        } catch (e) {
          patch(it.id, { status: "error", error: e instanceof Error ? e.message : t("errors.failed") });
        }
      }
      runningRef.current = false;
      setBusy(false);
    })();
  }, [items, trace]);

  // Đổi tuỳ chọn → trace lại các ảnh đã xong (debounce)
  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    const timer = setTimeout(() => {
      setItems((prev) => prev.map((i) => (i.status === "done" || i.status === "error" ? { ...i, status: "pending" } : i)));
    }, 450);
    return () => clearTimeout(timer);
  }, [preset, mode, detail, speckle, colors, simplify]);

  const outName = (it: Item) => `${it.file.name.replace(/\.[^.]+$/, "")}.svg`;

  const download = (it: Item) => {
    if (!it.resultUrl) return;
    const a = document.createElement("a");
    a.href = it.resultUrl;
    a.download = outName(it);
    a.click();
  };

  const doneItems = items.filter((i) => i.status === "done" && i.svg);

  const downloadZip = () => {
    const files: Record<string, Uint8Array> = {};
    const enc = new TextEncoder();
    for (const it of doneItems) {
      let name = outName(it);
      for (let n = 2; name in files; n++) name = outName(it).replace(/\.svg$/, `-${n}.svg`);
      files[name] = enc.encode(it.svg!);
    }
    const url = URL.createObjectURL(new Blob([zipSync(files) as BlobPart], { type: "application/zip" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "svg-images.zip";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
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

  const previewItem = items.find((i) => i.id === previewId);

  return (
    <div className="max-w-7xl mx-auto h-full flex flex-col space-y-4">
      <header className="flex items-end justify-between border-b border-border/50 pb-2 shrink-0">
        <div>
          <div className="flex items-center gap-1.5 font-semibold mb-1">
            <span className="material-symbols-outlined text-sm">polyline</span>
            <span className="text-xs uppercase tracking-widest text-muted-foreground">Media</span>
          </div>
          <h2 className="text-2xl font-bold text-primary">Image to SVG</h2>
        </div>
        <p className="text-xs text-muted-foreground hidden sm:block">
          {t("privacy")}
        </p>
      </header>

      <div className="bg-card border border-border rounded-xl px-4 py-3 shadow-sm flex flex-wrap items-center gap-x-6 gap-y-3 shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold">{t("imageType")}</span>
          <OptionPicker value={preset} onChange={setPreset} options={PRESETS.map((p) => ({ value: p, label: t(`presets.${p}.label`), title: t(`presets.${p}.hint`) }))} />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold">{t("curveMode")}</span>
          <OptionPicker value={mode} onChange={setMode} options={MODES.map((m) => ({ value: m, label: t(`modes.${m}`) }))} />
        </div>
        <OptionPicker
          label={t("detail")}
          value={detail}
          onChange={setDetail}
          ariaLabel={t("detailHint")}
          options={DETAILS.map((d) => ({ value: d, label: t(`levels.${d}`) }))}
        />
        <label className="flex items-center gap-2 text-sm" title={t("speckleHint")}>
          <span className="font-semibold">{t("speckle")}</span>
          <input type="range" min={0} max={20} value={speckle} onChange={(e) => setSpeckle(+e.target.value)} className="w-24" />
          <span className="w-6 tabular-nums text-muted-foreground">{speckle}</span>
        </label>
        {preset !== "bw" && detail !== "high" && (
          <label className="flex items-center gap-2 text-sm" title={t("colorsHint")}>
            <span className="font-semibold">{t("colors")}</span>
            <input type="range" min={2} max={64} value={colors} onChange={(e) => setColors(+e.target.value)} className="w-24" />
            <span className="w-6 tabular-nums text-muted-foreground">{colors}</span>
          </label>
        )}
        <label className="flex items-center gap-2 text-sm" title={t("simplifyHint")}>
          <span className="font-semibold">{t("simplify")}</span>
          <input type="range" min={0} max={3} step={0.5} value={simplify} onChange={(e) => setSimplify(+e.target.value)} className="w-24" />
          <span className="w-6 tabular-nums text-muted-foreground">{simplify}</span>
        </label>
        {items.length > 0 && (
          <div className="ml-auto flex items-center gap-2">
            {doneItems.length > 1 && (
              <button
                onClick={downloadZip}
                disabled={busy}
                className="px-3 py-1.5 rounded-lg border border-border text-sm font-semibold flex items-center gap-1.5 hover:bg-muted disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-[18px]">folder_zip</span>
                {t("downloadAll", { count: doneItems.length })}
              </button>
            )}
            <button
              onClick={clearAll}
              disabled={busy}
              className="px-2 py-1 text-xs font-medium text-muted-foreground hover:text-destructive flex items-center gap-1 disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[16px]">delete_sweep</span>
              {t("clearAll")}
            </button>
          </div>
        )}
      </div>

      <ImagePicker
        className="flex-1 min-h-0 overflow-y-auto no-scrollbar pb-2"
        accept={ACCEPT}
        maxSizeMB={MAX_SIZE_MB}
        maxFiles={MAX_FILES}
        count={items.length}
        onFiles={addFiles}
        formatsLabel="JPG, PNG, WebP, GIF, BMP"
      >
        {items.map((it) => (
          <ImageCard
            key={it.id}
            name={it.file.name}
            originalUrl={it.previewUrl}
            resultUrl={it.resultUrl}
            status={it.status}
            processingLabel={t("vectorizing")}
            info={
              it.status === "done" && it.resultSize != null ? (
                <>
                  {formatSize(it.file.size)} → <b>{formatSize(it.resultSize)}</b> SVG
                </>
              ) : (
                formatSize(it.file.size)
              )
            }
            error={it.error}
            downloadLabel="SVG"
            onDownload={() => download(it)}
            onRemove={() => remove(it.id)}
            removeDisabled={it.status === "processing"}
            onPreview={() => setPreviewId(it.id)}
          />
        ))}
      </ImagePicker>

      <ComparePreview
        open={!!previewItem && previewItem.status === "done"}
        onClose={() => setPreviewId(null)}
        originalUrl={previewItem?.previewUrl}
        resultUrl={previewItem?.resultUrl}
        name={previewItem?.file.name}
        onDownload={previewItem ? () => download(previewItem) : undefined}
        downloadLabel={t("downloadSvg")}
      />
    </div>
  );
}
