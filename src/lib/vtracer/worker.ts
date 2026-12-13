import { initVtracer, vectorize_rgba } from "./vtracer.js";
import wasmUrl from "./vtracer_bg.wasm?url";

export interface TraceRequest {
  id: string;
  rgba: Uint8ClampedArray;
  width: number;
  height: number;
  options: Record<string, unknown>;
}

export type TraceResponse = { id: string; svg: string } | { id: string; error: string };

const OPAQUE = 128;

/** Ảnh có vùng trong suốt đáng kể (logo/PNG đã xóa nền) */
function hasTransparency(rgba: Uint8ClampedArray) {
  let n = 0;
  for (let i = 3; i < rgba.length; i += 4) if (rgba[i] < OPAQUE) n++;
  return n / (rgba.length / 4) > 0.001;
}

/**
 * VTracer bỏ qua kênh alpha và coi pixel trong suốt là màu RGB của nó (thường là đen), nên viền
 * ảnh bị dính một đường đen. Ta lan màu của pixel đặc ra vùng trong suốt rồi bỏ alpha, hình dạng
 * thật sẽ được cắt lại bằng clipPath ở bước sau.
 */
function bleedColors(src: Uint8ClampedArray, w: number, h: number) {
  const out = new Uint8ClampedArray(src);
  const n = w * h;
  const seen = new Uint8Array(n);
  const queue = new Int32Array(n);
  let head = 0;
  let tail = 0;
  for (let i = 0; i < n; i++) {
    if (src[i * 4 + 3] >= OPAQUE) {
      seen[i] = 1;
      queue[tail++] = i;
    }
  }
  while (head < tail) {
    const i = queue[head++];
    const x = i % w;
    const y = (i / w) | 0;
    const push = (j: number) => {
      if (seen[j]) return;
      seen[j] = 1;
      out[j * 4] = out[i * 4];
      out[j * 4 + 1] = out[i * 4 + 1];
      out[j * 4 + 2] = out[i * 4 + 2];
      queue[tail++] = j;
    };
    if (x > 0) push(i - 1);
    if (x < w - 1) push(i + 1);
    if (y > 0) push(i - w);
    if (y < h - 1) push(i + w);
  }
  for (let i = 3; i < out.length; i += 4) out[i] = 255;
  return out;
}

/** Ảnh đen (vùng đặc) trên nền trắng (vùng trong suốt), dùng để dò hình dạng */
function silhouette(src: Uint8ClampedArray) {
  const out = new Uint8ClampedArray(src.length);
  for (let i = 0; i < src.length; i += 4) {
    const v = src[i + 3] >= OPAQUE ? 0 : 255;
    out[i] = out[i + 1] = out[i + 2] = v;
    out[i + 3] = 255;
  }
  return out;
}

const trace = (rgba: Uint8ClampedArray, w: number, h: number, options: Record<string, unknown>) =>
  vectorize_rgba(new Uint8Array(rgba.buffer, rgba.byteOffset, rgba.byteLength), w, h, options);

function traceWithAlpha(rgba: Uint8ClampedArray, w: number, h: number, options: Record<string, unknown>) {
  const mask = trace(silhouette(rgba), w, h, { preset: "bw", mode: options.mode === "pixel" ? "pixel" : "spline", filterSpeckle: 2 });
  const color = trace(bleedColors(rgba, w, h), w, h, options);

  // Lấy các path của hình dạng (vùng đen) làm clipPath
  const clipPaths = (mask.match(/<path\b[^>]*>/g) ?? []).filter((p) => !/fill="#(?:fff|ffffff)"/i.test(p));
  if (!clipPaths.length) return color;
  const clip = clipPaths.map((p) => p.replace(/\sfill="[^"]*"/, "").replace(/<path/, '<path clip-rule="evenodd"')).join("\n");

  const open = color.match(/<svg\b[^>]*>/)![0];
  const inner = color.slice(color.indexOf(open) + open.length, color.lastIndexOf("</svg>"));
  return `<?xml version="1.0" encoding="UTF-8"?>\n${open}\n<defs><clipPath id="shape">\n${clip}\n</clipPath></defs>\n<g clip-path="url(#shape)">${inner}</g>\n</svg>\n`;
}

self.onmessage = async (e: MessageEvent<TraceRequest>) => {
  const { id, rgba, width, height, options } = e.data;
  try {
    await initVtracer(wasmUrl);
    const svg = hasTransparency(rgba) ? traceWithAlpha(rgba, width, height, options) : trace(rgba, width, height, options);
    (self as unknown as Worker).postMessage({ id, svg } satisfies TraceResponse);
  } catch (err) {
    (self as unknown as Worker).postMessage({
      id,
      error: err instanceof Error ? err.message : String(err),
    } satisfies TraceResponse);
  }
};
