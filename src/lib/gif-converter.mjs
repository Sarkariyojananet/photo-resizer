import { encodeLzw, GIF_LIMITS } from './gif-compressor.mjs';
import { safeOutputBase } from './resize-image.mjs';

export const GIF_CONVERTER_LIMITS = Object.freeze({ side: GIF_LIMITS.side, pixels: GIF_LIMITS.screen, alphaThreshold: 128 });
const EXACT_MEDIAN_LIMIT = 4096;

export function gifOutputName(name) {
  return safeOutputBase(name, 100, '_') + '-converted.gif';
}

export function validateGifDimensions(width, height) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width > GIF_CONVERTER_LIMITS.side || height > GIF_CONVERTER_LIMITS.side || width * height > GIF_CONVERTER_LIMITS.pixels) {
    throw Error('GIF output must be no more than 4,096 px per side and 4 megapixels.');
  }
  return { width, height };
}

const rgbKey = (r, g, b) => (r << 16) | (g << 8) | b;
const binKey = (r, g, b) => ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);

function paletteBox(points) {
  const lo = [255, 255, 255], hi = [0, 0, 0];
  let total = 0;
  for (const p of points) {
    total += p.count;
    for (let c = 0; c < 3; c++) {
      lo[c] = Math.min(lo[c], p.rgb[c]);
      hi[c] = Math.max(hi[c], p.rgb[c]);
    }
  }
  const ranges = hi.map((v, c) => v - lo[c]);
  const axis = ranges.indexOf(Math.max(...ranges));
  return { points, total, axis, score: points.length > 1 ? ranges[axis] * Math.sqrt(total) : -1 };
}

// Exact palette when possible, exact median-cut up to 4,096 opaque colors,
// otherwise a bounded 5-bit weighted median-cut palette.
export function quantizeGif(rgba, width, height) {
  validateGifDimensions(width, height);
  if (!(rgba instanceof Uint8Array || rgba instanceof Uint8ClampedArray) || rgba.length !== width * height * 4) {
    throw Error('Invalid image pixel data.');
  }
  const counts = new Uint32Array(32768);
  const sumsR = new Uint32Array(32768);
  const sumsG = new Uint32Array(32768);
  const sumsB = new Uint32Array(32768);
  const exact = new Map();
  let transparency = false;
  let partialAlpha = false;
  let overflowBins = false;

  for (let i = 0; i < rgba.length; i += 4) {
    const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2], a = rgba[i + 3];
    if (a > 0 && a < 255) partialAlpha = true;
    if (a < GIF_CONVERTER_LIMITS.alphaThreshold) { transparency = true; continue; }
    const key = rgbKey(r, g, b);
    const bin = binKey(r, g, b);
    if (!overflowBins) {
      const prev = exact.get(key);
      if (prev !== undefined) exact.set(key, prev + 1);
      else if (exact.size < EXACT_MEDIAN_LIMIT) exact.set(key, 1);
      else { overflowBins = true; exact.clear(); }
    }
    counts[bin]++; sumsR[bin] += r; sumsG[bin] += g; sumsB[bin] += b;
  }

  const reserve = transparency ? 1 : 0;
  const maximum = 256 - reserve;
  const colors = transparency ? [0, 0, 0] : [];
  const lookup = new Uint8Array(32768);
  const reduced = overflowBins || exact.size > maximum;
  const useExactMedian = reduced && !overflowBins;

  if (!reduced) {
    for (const key of exact.keys()) {
      exact.set(key, colors.length / 3);
      colors.push(key >> 16, (key >> 8) & 255, key & 255);
    }
  } else {
    const points = [];
    if (useExactMedian) {
      for (const [k, count] of exact) points.push({ key: k, count, rgb: [k >> 16, (k >> 8) & 255, k & 255] });
      exact.clear();
    } else {
      for (let k = 0; k < counts.length; k++) {
        if (counts[k]) points.push({ key: k, count: counts[k], rgb: [sumsR[k] / counts[k], sumsG[k] / counts[k], sumsB[k] / counts[k]] });
      }
    }
    const boxes = [paletteBox(points)];
    while (boxes.length < maximum) {
      let chosen = -1;
      for (let j = 0; j < boxes.length; j++) {
        if (boxes[j].score > 0 && (chosen < 0 || boxes[j].score > boxes[chosen].score)) chosen = j;
      }
      if (chosen < 0) break;
      const box = boxes[chosen];
      const sorted = box.points.slice().sort((a, b) => a.rgb[box.axis] - b.rgb[box.axis]);
      let sum = 0, mid = 0;
      while (mid < sorted.length - 1 && sum < box.total / 2) sum += sorted[mid++].count;
      mid = Math.max(1, Math.min(sorted.length - 1, mid));
      boxes.splice(chosen, 1, paletteBox(sorted.slice(0, mid)), paletteBox(sorted.slice(mid)));
    }
    for (const box of boxes) {
      const index = colors.length / 3;
      const sums = [0, 0, 0];
      for (const p of box.points) {
        if (useExactMedian) exact.set(p.key, index);
        else lookup[p.key] = index;
        for (let c = 0; c < 3; c++) sums[c] += p.rgb[c] * p.count;
      }
      colors.push(...sums.map(v => Math.round(v / box.total)));
    }
  }

  const indexes = new Uint8Array(width * height);
  for (let p = 0, i = 0; p < indexes.length; p++, i += 4) {
    if (rgba[i + 3] < GIF_CONVERTER_LIMITS.alphaThreshold) indexes[p] = 0;
    else indexes[p] = overflowBins ? lookup[binKey(rgba[i], rgba[i + 1], rgba[i + 2])] : exact.get(rgbKey(rgba[i], rgba[i + 1], rgba[i + 2]));
  }
  const colorCount = colors.length / 3;
  const entries = Math.max(2, 2 ** Math.ceil(Math.log2(colorCount)));
  const palette = new Uint8Array(entries * 3);
  palette.set(colors);
  return { indexes, palette, colorCount, transparency, partialAlpha, reduced };
}

export function encodeStillGif(rgba, width, height, onProgress = () => {}) {
  onProgress('Building GIF color palette.');
  const q = quantizeGif(rgba, width, height);
  const bits = Math.log2(q.palette.length / 3);
  const min = Math.max(2, bits);
  onProgress('Encoding single GIF frame.');
  const data = encodeLzw(q.indexes, min);
  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  header.set([71, 73, 70, 56, 57, 97]);
  view.setUint16(6, width, true);
  view.setUint16(8, height, true);
  header[10] = 0x80 | 0x70 | (bits - 1);
  const control = Uint8Array.from([0x21, 0xf9, 4, 0x04 | (q.transparency ? 1 : 0), 0, 0, 0, 0]);
  const descriptor = new Uint8Array(10);
  const descView = new DataView(descriptor.buffer);
  descriptor[0] = 0x2c;
  descView.setUint16(5, width, true);
  descView.setUint16(7, height, true);
  const bytes = new Uint8Array(header.length + q.palette.length + control.length + descriptor.length + 1 + data.length + Math.ceil(data.length / 255) + 2);
  let pos = 0;
  for (const p of [header, q.palette, control, descriptor]) { bytes.set(p, pos); pos += p.length; }
  bytes[pos++] = min;
  for (let i = 0; i < data.length; i += 255) {
    const sub = data.subarray(i, i + 255);
    bytes[pos++] = sub.length;
    bytes.set(sub, pos);
    pos += sub.length;
  }
  bytes[pos++] = 0;
  bytes[pos] = 0x3b;
  return { bytes, width, height, colorCount: q.colorCount, transparency: q.transparency, partialAlpha: q.partialAlpha, reduced: q.reduced };
}
