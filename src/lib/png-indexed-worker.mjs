import { compressIndexedPng } from './png-indexed.mjs';

self.onmessage = async ({ data }) => {
  try {
    const rgba = new Uint8ClampedArray(data.buffer);
    const result = await compressIndexedPng(rgba, data.width, data.height, data.target);
    self.postMessage({ result });
  } catch (e) {
    self.postMessage({ error: e instanceof Error ? e.message : 'Could not optimize PNG colors.' });
  }
};
