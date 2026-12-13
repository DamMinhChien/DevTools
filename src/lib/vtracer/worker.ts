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

self.onmessage = async (e: MessageEvent<TraceRequest>) => {
  const { id, rgba, width, height, options } = e.data;
  try {
    await initVtracer(wasmUrl);
    const svg = vectorize_rgba(new Uint8Array(rgba.buffer), width, height, options) as string;
    (self as unknown as Worker).postMessage({ id, svg } satisfies TraceResponse);
  } catch (err) {
    (self as unknown as Worker).postMessage({
      id,
      error: err instanceof Error ? err.message : String(err),
    } satisfies TraceResponse);
  }
};
