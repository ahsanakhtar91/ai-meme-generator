import { File, Paths } from 'expo-file-system';
import type { ImageBuffer } from 'react-native-executorch/cv';

// Minimal PNG encoder for the raw pixel buffers react-native-executorch returns.
// Uses uncompressed ("stored") deflate blocks: no zlib dependency and fast on
// Hermes; a 512x512 RGBA image comes out at about 1 MB.

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Uint8Array, start: number, end: number): number {
  let c = 0xffffffff;
  for (let i = start; i < end; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function adler32(buf: Uint8Array): number {
  let a = 1;
  let b = 0;
  for (let i = 0; i < buf.length; i++) {
    a = (a + buf[i]) % 65521;
    b = (b + a) % 65521;
  }
  return ((b << 16) | a) >>> 0;
}

const MAX_STORED_BLOCK = 65535;

export function encodePng(image: ImageBuffer): Uint8Array {
  const { data, width, height, format } = image;
  if (format !== 'rgba' && format !== 'rgb') {
    throw new Error(`encodePng: unsupported pixel format "${format}"`);
  }
  const channels = format === 'rgba' ? 4 : 3;
  const colorType = format === 'rgba' ? 6 : 2;

  // Scanlines, each prefixed with filter type 0 (None).
  const rowBytes = width * channels;
  const raw = new Uint8Array(height * (rowBytes + 1));
  for (let y = 0; y < height; y++) {
    raw.set(data.subarray(y * rowBytes, (y + 1) * rowBytes), y * (rowBytes + 1) + 1);
  }

  const numBlocks = Math.max(1, Math.ceil(raw.length / MAX_STORED_BLOCK));
  const idatLength = 2 + raw.length + numBlocks * 5 + 4;
  const ihdrLength = 13;
  const chunkOverhead = 12; // length + type + crc
  const total = 8 + (chunkOverhead + ihdrLength) + (chunkOverhead + idatLength) + chunkOverhead;

  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  let pos = 0;

  out.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], pos);
  pos += 8;

  const beginChunk = (type: string, length: number) => {
    view.setUint32(pos, length);
    for (let i = 0; i < 4; i++) out[pos + 4 + i] = type.charCodeAt(i);
    pos += 8;
    return pos - 4; // CRC covers type + data
  };
  const endChunk = (crcStart: number) => {
    view.setUint32(pos, crc32(out, crcStart, pos));
    pos += 4;
  };

  let crcStart = beginChunk('IHDR', ihdrLength);
  view.setUint32(pos, width);
  view.setUint32(pos + 4, height);
  out.set([8, colorType, 0, 0, 0], pos + 8); // bit depth, color type, compression, filter, interlace
  pos += ihdrLength;
  endChunk(crcStart);

  crcStart = beginChunk('IDAT', idatLength);
  out[pos++] = 0x78; // zlib header: deflate, 32K window
  out[pos++] = 0x01; // no preset dictionary, fastest
  for (let offset = 0, block = 0; block < numBlocks; block++) {
    const len = Math.min(MAX_STORED_BLOCK, raw.length - offset);
    out[pos++] = block === numBlocks - 1 ? 1 : 0; // BFINAL, BTYPE=00
    view.setUint16(pos, len, true);
    view.setUint16(pos + 2, ~len & 0xffff, true);
    pos += 4;
    out.set(raw.subarray(offset, offset + len), pos);
    pos += len;
    offset += len;
  }
  view.setUint32(pos, adler32(raw));
  pos += 4;
  endChunk(crcStart);

  crcStart = beginChunk('IEND', 0);
  endChunk(crcStart);

  return out;
}

/** Encodes the image as PNG into the cache directory and returns its file:// URI. */
export async function saveImageToCache(image: ImageBuffer): Promise<string> {
  const file = new File(Paths.cache, `meme-${Date.now()}.png`);
  await file.write(encodePng(image));
  return file.uri;
}
