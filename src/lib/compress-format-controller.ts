import { LIMITS, inspectImage, hasJpegEoi, validateDimensions, outputName } from './resize-image.mjs';
import { targetBytes, findCompressed, TARGET_SCALES } from './compress-image.mjs';
import { pngParts, optimizePng, pickSmaller } from './compress-format.mjs';
import { runIndexedPng } from './png-worker-client';

export function mountFormatCompressor(root: HTMLElement) {
  const e = (id: string) => root.querySelector('#fc-' + id) as HTMLElement;
  const i = (id: string) => e(id) as HTMLInputElement;
  const b = (id: string) => e(id) as HTMLButtonElement;
  const img = (id: string) => e(id) as HTMLImageElement;
  const s = (id: string) => e(id) as HTMLSelectElement;
  const retry = root.querySelector<HTMLButtonElement>('#fc-retry');
  const type = root.dataset.type!;
  const jpeg = type === 'image/jpeg';
  const label = jpeg ? 'JPG' : 'PNG';
  const settings = e('settings') as HTMLFieldSetElement;
  const quality = i('quality');

  let bitmap: ImageBitmap | null = null;
  let sourceBlob: Blob | null = null;
  let sourceBuffer: ArrayBuffer | null = null;
  let sourceName = '';
  let originalUrl = '';
  let resultUrl = '';
  let resultName = '';
  let version = 0;
  let selection = 0;
  let busy = false;
  let cancelRequested = false;
  let activeWorker: Worker | null = null;

  const status = (v = '') => { e('status').textContent = v; };
  const error = (v = '') => { e('error').textContent = v; };
  const size = (n: number) => (n / 1024).toFixed(2) + ' KB (' + n.toLocaleString('en-US') + ' bytes)';
  const mode = () => (root.querySelector('input[name=fc-mode]:checked') as HTMLInputElement).value;

  function setWorker(worker: Worker | null) { activeWorker = worker; }
  function refresh() { b('run').disabled = !bitmap || busy; b('cancel').disabled = !busy; }
  function stopActiveWorker() {
    if (activeWorker) {
      activeWorker.terminate();
      activeWorker = null;
    }
  }
  function clearResult() {
    version++;
    stopActiveWorker();
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    resultUrl = '';
    resultName = '';
    img('result').removeAttribute('src');
    img('result').hidden = true;
    e('result-empty').hidden = false;
    e('result-heading').textContent = 'Result';
    e('result-stats').textContent = '';
    e('comparison').textContent = '';
    b('download').disabled = true;
    b('download').textContent = 'Download result';
    if (retry) retry.hidden = true;
    refresh();
  }
  function clearOriginal() {
    bitmap?.close();
    bitmap = null;
    sourceBlob = null;
    sourceBuffer = null;
    clearResult();
    if (originalUrl) URL.revokeObjectURL(originalUrl);
    originalUrl = '';
    img('original').removeAttribute('src');
    img('original').hidden = true;
    e('original-empty').hidden = false;
    e('original-stats').textContent = '';
    e('file-info').textContent = '';
    settings.disabled = true;
    b('clear').disabled = true;
  }
  function sync() {
    e('target-controls').hidden = mode() !== 'target';
    e('custom-control').hidden = s('target').value !== 'custom';
    if (quality) e('quality-value').textContent = quality.value + '%';
  }

  i('file').addEventListener('change', async () => {
    const token = ++selection;
    clearOriginal();
    error();
    status();
    const f = i('file').files?.[0];
    if (!f) return;
    b('clear').disabled = false;
    status('Reading image.');
    let decoded: ImageBitmap | null = null;
    try {
      if (f.size > LIMITS.bytes) throw Error('Choose a file no larger than 20 MB.');
      const bytes = await f.arrayBuffer();
      if (token !== selection) return;
      const meta = inspectImage(bytes);
      if (meta.type !== type) throw Error('Choose a genuine ' + label + ' image. Renaming a file does not convert it.');
      if (jpeg) {
        if (!hasJpegEoi(bytes)) throw Error('This JPEG is incomplete or damaged.');
      } else {
        pngParts(bytes);
      }
      const file = new Blob([bytes], { type });
      decoded = await createImageBitmap(file);
      if (token !== selection) { decoded.close(); return; }
      validateDimensions(decoded.width, decoded.height);
      bitmap = decoded;
      decoded = null;
      sourceBlob = file;
      sourceBuffer = jpeg ? null : bytes;
      sourceName = f.name;
      originalUrl = URL.createObjectURL(file);
      img('original').src = originalUrl;
      img('original').hidden = false;
      e('original-empty').hidden = true;
      e('file-info').textContent = f.name;
      e('original-stats').textContent = bitmap.width + ' × ' + bitmap.height + ' px · ' + size(file.size);
      settings.disabled = false;
      b('clear').disabled = false;
      sync();
      refresh();
      status('Image ready.');
    } catch (ex) {
      decoded?.close();
      if (token !== selection) return;
      clearOriginal();
      i('file').value = '';
      status();
      error(ex instanceof Error ? ex.message : 'Could not read this image.');
    }
  });

  b('clear').addEventListener('click', () => {
    selection++;
    cancelRequested = false;
    i('file').value = '';
    clearOriginal();
    error();
    status('Image cleared.');
  });

  b('cancel').addEventListener('click', () => {
    if (!busy) return;
    cancelRequested = true;
    clearResult();
    error();
    status('Cancelling…');
  });

  root.querySelectorAll('#fc-settings input, #fc-settings select').forEach(control => {
    const eventName = control instanceof HTMLSelectElement || (control instanceof HTMLInputElement && ['radio', 'checkbox'].includes(control.type))
      ? 'change'
      : 'input';
    control.addEventListener(eventName, () => {
      clearResult();
      error();
      status();
      sync();
    });
  });

  b('run').addEventListener('click', async () => {
    if (!bitmap || !sourceBlob || (!jpeg && !sourceBuffer) || busy) return;
    clearResult();
    error();
    status();
    const token = version;
    const source = bitmap;
    const blob = sourceBlob;
    const buffer = sourceBuffer;
    const name = sourceName;
    const cancelled = () => token !== version;
    let canvas: HTMLCanvasElement | null = null;
    cancelRequested = false;

    const releaseCanvas = () => {
      if (canvas) {
        canvas.width = 0;
        canvas.height = 0;
        canvas = null;
      }
    };
    const drawToCanvas = (width: number, height: number) => {
      canvas ??= document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw Error('Canvas is unavailable.');
      if (jpeg) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, width, height); }
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(source, 0, 0, width, height);
      return ctx;
    };
    const encode = async (width: number, height: number, q: number) => {
      if (cancelled()) throw Error('Cancelled.');
      drawToCanvas(width, height);
      const encoded = await new Promise<Blob | null>(r => canvas!.toBlob(r, type, jpeg ? q : undefined));
      if (!encoded || encoded.type !== type) throw Error('This browser cannot encode ' + label + '.');
      return encoded;
    };

    try {
      const target = mode() === 'target'
        ? targetBytes(s('target').value === 'custom' ? i('custom-target').valueAsNumber : Number(s('target').value))
        : null;
      const allowResize = target !== null && i('allow-smaller').checked;
      busy = true;
      refresh();
      status('Compressing.');
      const original = { blob, width: source.width, height: source.height, kind: 'original', colors: undefined as number | undefined };
      let candidate: { blob: Blob; width: number; height: number; kind: string; colors?: number } | null = null;
      let unsupported = false;

      if (target !== null && blob.size <= target) {
        candidate = null;
      } else if (jpeg) {
        const r = await findCompressed({ encode, width: source.width, height: source.height, target, quality: quality.valueAsNumber / 100, allowResize, lossless: false, cancelled });
        if (cancelled() || !r) return;
        candidate = { ...r, kind: 'reencoded' };
      } else {
        const lossless = await optimizePng(blob, buffer!, cancelled);
        if (cancelled() || !lossless) return;
        unsupported = lossless.unsupported;
        candidate = { blob: lossless.blob, width: source.width, height: source.height, kind: 'lossless' };

        if (target !== null && candidate.blob.size > target && !unsupported) {
          status('Optimizing PNG colors without changing dimensions…');
          const ctx = drawToCanvas(source.width, source.height);
          const pixels = ctx.getImageData(0, 0, source.width, source.height).data;
          releaseCanvas();
          const indexed = await runIndexedPng(pixels, source.width, source.height, target, cancelled, setWorker);
          if (cancelled()) return;
          if (indexed && indexed.blob.size < candidate.blob.size) candidate = indexed;
        }

        if (allowResize && target !== null && candidate.blob.size > target) {
          const seenDims = new Set<string>([source.width + 'x' + source.height]);
          for (const scale of TARGET_SCALES.slice(1)) {
            if (cancelled()) return;
            const w = Math.max(1, Math.round(source.width * scale));
            const h = Math.max(1, Math.round(source.height * scale));
            const key = w + 'x' + h;
            if (seenDims.has(key)) continue;
            seenDims.add(key);
            status('Trying smaller dimensions (' + w + ' × ' + h + ' px)…');
            const ctx = drawToCanvas(w, h);
            const encoded = await new Promise<Blob | null>(r => canvas!.toBlob(r, 'image/png'));
            if (cancelled()) return;
            if (!encoded || encoded.type !== 'image/png') throw Error('This browser cannot encode PNG.');
            let bestAtScale: { blob: Blob; width: number; height: number; kind: string; colors?: number } = { blob: encoded, width: w, height: h, kind: 'reencoded' };
            if (!unsupported && bestAtScale.blob.size > target) {
              const pixels = ctx.getImageData(0, 0, w, h).data;
              releaseCanvas();
              const indexed = await runIndexedPng(pixels, w, h, target, cancelled, setWorker);
              if (cancelled()) return;
              if (indexed && indexed.blob.size < bestAtScale.blob.size) bestAtScale = indexed;
            }
            releaseCanvas();
            if (bestAtScale.blob.size < candidate.blob.size) candidate = bestAtScale;
            if (bestAtScale.blob.size <= target) break;
          }
        }
      }

      if (cancelled()) return;
      const result = pickSmaller(original, candidate, target);
      const { width, height, unchanged, metTarget } = result;
      const resized = width !== source.width || height !== source.height;
      resultUrl = URL.createObjectURL(result.blob);
      resultName = outputName(name, type, unchanged ? 'unchanged' : 'compressed');
      img('result').src = resultUrl;
      img('result').hidden = false;
      e('result-empty').hidden = true;
      e('result-heading').textContent = unchanged ? 'Original retained' : 'Compressed result';
      e('result-stats').textContent = width + ' × ' + height + ' px · ' + size(result.blob.size) + ' · ' + label;

      const difference = 100 * (blob.size - result.blob.size) / blob.size;
      const canRetry = jpeg && unchanged && target === null && quality.valueAsNumber > 10;
      if (retry) {
        retry.hidden = !canRetry;
        retry.textContent = 'Try ' + Math.max(10, quality.valueAsNumber - 15) + '% quality';
      }
      const compared = unchanged
        ? (target !== null && blob.size <= target
          ? 'Already within your target; the original is retained.'
          : jpeg && target === null
            ? 'This JPEG is already smaller than the result at ' + quality.value + '% quality. Try a lower quality or choose Target KB. The original is retained.'
            : 'No size reduction; the original file is retained.')
        : difference.toFixed(1) + '% smaller than original.';
      const targetNote = target !== null
        ? (metTarget ? ' Target met (at or below ' + size(target) + ').' : ' Target not met; the smallest available result is shown.')
        : '';
      const detail = unchanged
        ? ''
        : resized && result.kind === 'indexed'
          ? ' Pixel dimensions reduced with your permission and palette reduced to ' + result.colors + ' colors; original pixel detail and metadata are not preserved.'
          : resized
            ? ' Pixel dimensions reduced with your permission; original pixel detail is not preserved.'
            : jpeg
              ? ' Same dimensions; JPEG encoding may reduce detail.'
              : result.kind === 'indexed'
                ? ' Same dimensions; indexed PNG with ' + result.colors + ' colors. Color detail and metadata may change. Zoom in before using the result.'
                : ' Lossless PNG data optimization; existing pixel data and metadata retained.';
      e('comparison').textContent = compared + targetNote + detail + (unsupported ? ' This browser does not support native PNG stream recompression.' : '');
      b('download').disabled = false;
      b('download').textContent = unchanged ? 'Download unchanged original' : 'Download compressed ' + label;
      status('Output ready to review.');
    } catch (ex) {
      if (!cancelled()) {
        error(ex instanceof Error ? ex.message : 'Compression failed.');
        status();
      }
    } finally {
      releaseCanvas();
      stopActiveWorker();
      busy = false;
      if (cancelRequested) {
        cancelRequested = false;
        status('Compression cancelled.');
      }
      refresh();
    }
  });

  retry?.addEventListener('click', () => {
    if (busy || !bitmap || mode() !== 'optimize') return;
    quality.value = String(Math.max(10, quality.valueAsNumber - 15));
    quality.dispatchEvent(new Event('input', { bubbles: true }));
    b('run').click();
  });

  b('download').addEventListener('click', () => {
    if (!resultUrl) return;
    const a = document.createElement('a');
    a.href = resultUrl;
    a.download = resultName;
    document.body.appendChild(a);
    a.click();
    a.remove();
  });

  window.addEventListener('pagehide', () => {
    selection++;
    clearOriginal();
    i('file').value = '';
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) {
      error();
      status('');
      refresh();
    }
  });
}
