import { LIMITS, scaledDimensions, validateDimensions } from './resize-image.mjs';

// These bounds cover one batch, while LIMITS still controls each decoded image.
export const BULK_LIMITS = Object.freeze({
  files: 12, inputBytes: 60 * 1024 * 1024, outputBytes: 64 * 1024 * 1024,
  fileOutputBytes: LIMITS.bytes,
});
const EXTENSIONS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export function validateBatch(files) {
  if (!files.length) throw Error('Choose at least one image.');
  if (files.length > BULK_LIMITS.files) throw Error('Choose at most 12 images in one batch.');
  const bytes = files.reduce((sum, file) => sum + file.size, 0);
  if (!Number.isSafeInteger(bytes) || bytes > BULK_LIMITS.inputBytes) throw Error('The selected files exceed the 60 MB batch limit. Choose fewer files.');
  return bytes;
}

export function validateSettings(settings) {
  if (!settings || !['pixels', 'percent'].includes(settings.mode)) throw Error('Choose pixels or percentage.');
  if (!['same', ...Object.keys(EXTENSIONS)].includes(settings.format)) throw Error('Choose a supported output format.');
  if (!Number.isInteger(settings.quality) || settings.quality < 10 || settings.quality > 100) throw Error('Choose a quality from 10 to 100.');
  if (settings.mode === 'percent') {
    if (!Number.isFinite(settings.percent) || settings.percent < 1 || settings.percent > 400) throw Error('Enter a percentage from 1 to 400.');
  } else {
    const { width, height } = settings;
    if (![width, height].every(n => Number.isInteger(n) && n >= 1 && n <= LIMITS.side)) throw Error('Enter whole pixel dimensions from 1 to 8,192.');
    if (settings.stretch) validateDimensions(width, height);
  }
  return settings;
}

export function planResize(sourceWidth, sourceHeight, settings) {
  validateDimensions(sourceWidth, sourceHeight);
  validateSettings(settings);
  if (settings.mode === 'percent') return scaledDimensions(sourceWidth, sourceHeight, settings.percent);
  if (settings.stretch) return validateDimensions(settings.width, settings.height);
  const scale = Math.min(settings.width / sourceWidth, settings.height / sourceHeight, settings.upscale ? Infinity : 1);
  // Clamp rounding to each bounding dimension and preserve at least one pixel.
  return validateDimensions(
    Math.max(1, Math.min(settings.width, Math.round(sourceWidth * scale))),
    Math.max(1, Math.min(settings.height, Math.round(sourceHeight * scale))),
  );
}

export function resolveFormat(inputType, format) {
  const type = format === 'same' ? inputType : format;
  if (!Object.hasOwn(EXTENSIONS, type)) throw Error('Choose a supported image format.');
  return type;
}

// Never use a user filename as a path; isolate output names and avoid collisions
// in both case-sensitive and case-insensitive extractors.
export function reserveOutputName(original, type, used) {
  if (!Object.hasOwn(EXTENSIONS, type)) throw Error('Unknown output file format.');
  const clean = String(original).normalize('NFC').replace(/\.[^.]*$/, '')
    .replace(/[<>:"/\\|?*\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '_')
    .replace(/^[-. ]+|[. ]+$/g, '');
  const base = Array.from(clean).slice(0, 80).map(char => char.length === 1 && char.charCodeAt(0) >= 0xd800 && char.charCodeAt(0) <= 0xdfff ? '_' : char).join('') || 'image';
  let n = 1, name;
  do { name = base + '-resized' + (n === 1 ? '' : '-' + n) + '.' + EXTENSIONS[type]; n++; }
  while (used.has(name.toLocaleLowerCase('en-US')));
  used.add(name.toLocaleLowerCase('en-US'));
  return name;
}

const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let x = i;
  for (let bit = 0; bit < 8; bit++) x = (x >>> 1) ^ ((x & 1) ? 0xedb88320 : 0);
  CRC_TABLE[i] = x >>> 0;
}
export function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ byte) & 0xff];
  return (crc ^ 0xffffffff) >>> 0;
}
function zipHeader(length, signature) {
  const bytes = new Uint8Array(length), view = new DataView(bytes.buffer);
  view.setUint32(0, signature, true);
  return { bytes, view, u16: (at, value) => view.setUint16(at, value, true), u32: (at, value) => view.setUint32(at, value, true) };
}
function dosTimestamp() {
  const date = new Date(), year = Math.max(1980, Math.min(2107, date.getFullYear()));
  return { time: (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1),
    date: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate() };
}

// A ZIP32 store-only archive. Already-encoded images do not benefit much from
// another compression pass. Blob parts avoid a second aggregate byte buffer.
export async function createStoredZip(entries, isCurrent = () => true) {
  if (!entries.length || entries.length > BULK_LIMITS.files) throw Error('No valid images to archive.');
  const total = entries.reduce((sum, entry) => sum + (entry.blob instanceof Blob ? entry.blob.size : Infinity), 0);
  if (total > BULK_LIMITS.outputBytes) throw Error('The image archive exceeds the 64 MB output limit.');
  const parts = [], directory = [], used = new Set(), encoder = new TextEncoder();
  const { time, date } = dosTimestamp();
  let offset = 0, directorySize = 0;
  const ensure = () => { if (!isCurrent()) throw Error('Archive cancelled.'); };
  for (const { name, blob } of entries) {
    ensure();
    if (typeof name !== 'string' || !name || /[<>:"/\\|?*\u0000-\u001f\u007f]/.test(name) || /^[. ]|[. ]$/.test(name) || used.has(name.toLocaleLowerCase('en-US'))) throw Error('Invalid or duplicate output filename.');
    used.add(name.toLocaleLowerCase('en-US'));
    if (!(blob instanceof Blob) || blob.size < 1 || blob.size > BULK_LIMITS.fileOutputBytes) throw Error('One output exceeds the archive file limit.');
    const filename = encoder.encode(name);
    if (filename.length > 65535) throw Error('Output filename is too long.');
    const checksum = crc32(new Uint8Array(await blob.arrayBuffer()));
    ensure();
    // Method 0 (store), UTF-8 names, matching CRC and size in both records.
    const local = zipHeader(30, 0x04034b50);
    local.u16(4, 20); local.u16(6, 0x0800); local.u16(10, time); local.u16(12, date);
    local.u32(14, checksum); local.u32(18, blob.size); local.u32(22, blob.size); local.u16(26, filename.length);
    const central = zipHeader(46, 0x02014b50);
    central.u16(4, 20); central.u16(6, 20); central.u16(8, 0x0800); central.u16(12, time); central.u16(14, date);
    central.u32(16, checksum); central.u32(20, blob.size); central.u32(24, blob.size); central.u16(28, filename.length); central.u32(42, offset);
    parts.push(local.bytes, filename, blob);
    directory.push(central.bytes, filename);
    offset += local.bytes.length + filename.length + blob.size;
    directorySize += central.bytes.length + filename.length;
  }
  ensure();
  const end = zipHeader(22, 0x06054b50);
  end.u16(8, entries.length); end.u16(10, entries.length);
  end.u32(12, directorySize); end.u32(16, offset);
  return new Blob([...parts, ...directory, end.bytes], { type: 'application/zip' });
}
