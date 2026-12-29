import { compressIndexedPng } from './png-indexed.mjs';

export type IndexedPngResult = {
  blob: Blob;
  width: number;
  height: number;
  kind: 'indexed';
  colors: number;
};

export function runIndexedPng(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  target: number,
  cancelled: () => boolean,
  setActiveWorker: (worker: Worker | null) => void,
): Promise<IndexedPngResult | null> {
  if (cancelled()) return Promise.resolve(null);
  if (typeof Worker === 'undefined') {
    return compressIndexedPng(rgba, width, height, target, cancelled) as Promise<IndexedPngResult | null>;
  }
  return new Promise((resolve, reject) => {
    let settled = false;
    const worker = new Worker(new URL('./png-indexed-worker.mjs', import.meta.url), { type: 'module' });
    setActiveWorker(worker);
    const finish = (cb: () => void) => {
      if (settled) return;
      settled = true;
      worker.terminate();
      setActiveWorker(null);
      cb();
    };
    const timer = setInterval(() => {
      if (cancelled()) {
        clearInterval(timer);
        finish(() => resolve(null));
      }
    }, 50);
    worker.onerror = () => {
      clearInterval(timer);
      finish(() => reject(new Error('Color optimization worker failed. Try a smaller PNG or enable pixel reduction.')));
    };
    worker.onmessage = ({ data }) => {
      clearInterval(timer);
      if (cancelled()) {
        finish(() => resolve(null));
        return;
      }
      if (data?.error) {
        finish(() => reject(new Error(data.error)));
        return;
      }
      finish(() => resolve(data?.result ?? null));
    };
    // Transfer a fresh backing buffer so detached memory cannot surprise callers.
    const payload = rgba.byteOffset === 0 && rgba.byteLength === rgba.buffer.byteLength
      ? rgba.buffer
      : rgba.slice().buffer;
    worker.postMessage({ buffer: payload, width, height, target }, [payload]);
  });
}
