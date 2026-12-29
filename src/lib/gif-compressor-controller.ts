import { GIF_LIMITS } from './gif-compressor.mjs';
import { sanitizeBaseName } from './resize-image.mjs';

const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const file = get<HTMLInputElement>('gif-file');
const strip = get<HTMLInputElement>('gif-comments');
const run = get<HTMLButtonElement>('gif-run');
const cancel = get<HTMLButtonElement>('gif-cancel');
const clear = get<HTMLButtonElement>('gif-clear');
const download = get<HTMLAnchorElement>('gif-download');
const original = get<HTMLImageElement>('gif-original');
const output = get<HTMLImageElement>('gif-output');
const result = get('gif-result');
const status = get('gif-status');
const error = get('gif-error');
const previews = get('gif-previews');

let generation = 0;
let worker: Worker | null = null;
let selected: File | null = null;
let urls: string[] = [];

const size = (n: number) => n >= 1048576 ? (n / 1048576).toFixed(2) + ' MB' : n >= 1024 ? (n / 1024).toFixed(2) + ' KB' : n + ' bytes';

function cleanup() {
  generation++;
  worker?.terminate();
  worker = null;
  for (const url of urls) URL.revokeObjectURL(url);
  urls = [];
  original.removeAttribute('src');
  output.removeAttribute('src');
  previews.hidden = true;
  download.hidden = true;
  download.removeAttribute('href');
  result.textContent = '';
  cancel.disabled = true;
  run.disabled = !selected;
  strip.disabled = false;
}

function rejectSelection(message: string) {
  selected = null;
  file.value = '';
  cleanup();
  clear.disabled = true;
  error.textContent = message;
  status.textContent = 'Choose a valid GIF to begin.';
}

async function inspectHeader(source: File) {
  if (!source.size || source.size > GIF_LIMITS.bytes) {
    throw Error('Choose a non-empty GIF no larger than 12 MB.');
  }
  const head = new Uint8Array(await source.slice(0, 10).arrayBuffer());
  if (head.length < 10) throw Error('Choose a valid GIF image.');
  const magic = String.fromCharCode(...head.subarray(0, 6));
  if (magic !== 'GIF87a' && magic !== 'GIF89a') throw Error('Choose a valid GIF image.');
  const width = head[6] | (head[7] << 8);
  const height = head[8] | (head[9] << 8);
  if (!width || !height || width > GIF_LIMITS.side || height > GIF_LIMITS.side || width * height > GIF_LIMITS.screen) {
    throw Error('GIF canvas exceeds 4,096 pixels per side or 4 megapixels.');
  }
}

async function pick() {
  cleanup();
  error.textContent = '';
  const candidate = file.files?.[0] ?? null;
  selected = null;
  run.disabled = true;
  clear.disabled = !candidate;
  if (!candidate) {
    status.textContent = 'Choose a GIF to begin.';
    return;
  }
  const token = generation;
  status.textContent = 'Checking GIF file…';
  try {
    await inspectHeader(candidate);
    if (token !== generation) return;
    selected = candidate;
    run.disabled = false;
    clear.disabled = false;
    status.textContent = selected.name + ' (' + size(selected.size) + ') selected.';
  } catch (e) {
    if (token !== generation) return;
    rejectSelection(e instanceof Error ? e.message : 'Choose a valid GIF image.');
  }
}

file.addEventListener('change', pick);
clear.addEventListener('click', () => {
  selected = null;
  file.value = '';
  cleanup();
  clear.disabled = true;
  error.textContent = '';
  status.textContent = 'Choose a GIF to begin.';
});
strip.addEventListener('change', () => {
  cleanup();
  status.textContent = selected ? 'Settings changed. Compress again.' : 'Choose a GIF to begin.';
  error.textContent = '';
});
cancel.addEventListener('click', () => {
  cleanup();
  status.textContent = 'Cancelled. The original file is unchanged.';
});

run.addEventListener('click', async () => {
  if (!selected) return;
  cleanup();
  error.textContent = '';
  const job = generation;
  const source = selected;
  run.disabled = true;
  cancel.disabled = false;
  strip.disabled = true;
  status.textContent = 'Checking GIF structure...';

  function fail(message: string) {
    if (job !== generation) return;
    selected = null;
    file.value = '';
    cleanup();
    clear.disabled = true;
    error.textContent = message;
    status.textContent = 'Unable to compress this file.';
  }

  try {
    await inspectHeader(source);
    if (job !== generation) return;
    const buffer = await source.arrayBuffer();
    if (job !== generation) return;
    worker = new Worker(new URL('./gif-compressor-worker.mjs', import.meta.url), { type: 'module' });
    worker.onerror = () => fail('The compression worker did not complete. Try a smaller GIF.');
    worker.onmessage = ({ data }) => {
      if (job !== generation) return;
      if (data.error) { fail(data.error); return; }
      if (data.frame) { status.textContent = 'Checked ' + data.frame + ' frame(s)...'; return; }
      const value = data.result;
      if (!value) { fail('Compression did not return a result.'); return; }
      worker?.terminate();
      worker = null;
      run.disabled = false;
      cancel.disabled = true;
      strip.disabled = false;
      const before = URL.createObjectURL(source);
      const after = URL.createObjectURL(new Blob([value.bytes], { type: 'image/gif' }));
      urls.push(before, after);
      original.src = before;
      output.src = after;
      previews.hidden = false;
      const loop = value.loop === null ? 'No loop extension' : value.loop === 0 ? 'Infinite loop' : value.loop + ' repeats';
      const lzwSaved = Math.max(0, value.saved - (value.commentsRemoved || 0));
      const detail = value.commentsRemoved
        ? ' (LZW: ' + size(lzwSaved) + ', comments removed: ' + size(value.commentsRemoved) + ')'
        : '';
      const savings = value.saved
        ? size(value.saved) + ' saved (' + (100 * value.saved / source.size).toFixed(1) + '%)' + detail + '.'
        : 'No reduction possible with these settings; the original bytes are retained.';
      result.textContent = value.width + ' × ' + value.height + ' px · ' + value.frames.length + ' image frame(s) · ' + loop + '. ' + size(source.size) + ' → ' + size(value.bytes.length) + '. ' + savings;
      download.href = after;
      download.download = sanitizeBaseName(source.name, 100) + (value.saved ? '-compressed' : '-original') + '.gif';
      download.textContent = value.saved ? 'Download compressed GIF' : 'Download unchanged GIF';
      download.hidden = false;
      status.textContent = value.saved ? 'Compression complete.' : 'Checked successfully; no smaller lossless result.';
    };
    worker.postMessage({ buffer, stripComments: strip.checked }, [buffer]);
  } catch (e) {
    fail(e instanceof Error ? e.message : 'The GIF could not be read.');
  }
});

window.addEventListener('pagehide', () => {
  selected = null;
  file.value = '';
  cleanup();
  clear.disabled = true;
});
window.addEventListener('pageshow', event => {
  if (event.persisted) {
    error.textContent = '';
    status.textContent = 'Choose a GIF to begin.';
    clear.disabled = !selected;
    run.disabled = !selected;
  }
});
