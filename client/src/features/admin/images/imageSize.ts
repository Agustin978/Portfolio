export interface ImageSize {
  width: number;
  height: number;
}

// Enough for the headers of PNG and WebP, and for the metadata a JPEG may carry before its size.
const HEADER_BYTES = 512 * 1024;

// The size written in the file's header, without decoding the picture: decoding one of 50
// megapixels would take a lot of memory just to say it is too big. null when it cannot tell, and
// then the server decides.
export async function readImageSize(file: File): Promise<ImageSize | null> {
  try {
    const bytes = new DataView(await file.slice(0, HEADER_BYTES).arrayBuffer());
    return pngSize(bytes) ?? jpegSize(bytes) ?? webpSize(bytes);
  } catch {
    return null;
  }
}

const ascii = (bytes: DataView, offset: number, length: number) =>
  String.fromCharCode(...Array.from({ length }, (_, index) => bytes.getUint8(offset + index)));

function pngSize(bytes: DataView): ImageSize | null {
  if (
    bytes.byteLength < 24 ||
    bytes.getUint32(0) !== 0x89504e47 ||
    ascii(bytes, 12, 4) !== 'IHDR'
  ) {
    return null;
  }
  return { width: bytes.getUint32(16), height: bytes.getUint32(20) };
}

// The size is in the "start of frame" segment, after any number of others (EXIF, ICC...).
function jpegSize(bytes: DataView): ImageSize | null {
  if (bytes.byteLength < 4 || bytes.getUint16(0) !== 0xffd8) return null;
  let offset = 2;
  while (offset + 9 <= bytes.byteLength) {
    if (bytes.getUint8(offset) !== 0xff) return null;
    const marker = bytes.getUint8(offset + 1);
    // Padding between segments.
    if (marker === 0xff) {
      offset += 1;
      continue;
    }
    // SOF0 to SOF15, except DHT (C4), JPG (C8) and DAC (CC), which are not frames.
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { height: bytes.getUint16(offset + 5), width: bytes.getUint16(offset + 7) };
    }
    offset += 2 + bytes.getUint16(offset + 2);
  }
  return null;
}

function webpSize(bytes: DataView): ImageSize | null {
  // Each kind needs a different length. A file too short to have its size throws, and then the
  // server decides.
  if (bytes.byteLength < 16 || ascii(bytes, 0, 4) !== 'RIFF' || ascii(bytes, 8, 4) !== 'WEBP') {
    return null;
  }
  const chunk = ascii(bytes, 12, 4);
  const uint24 = (offset: number) =>
    bytes.getUint8(offset) | (bytes.getUint8(offset + 1) << 8) | (bytes.getUint8(offset + 2) << 16);
  if (chunk === 'VP8X') return { width: uint24(24) + 1, height: uint24(27) + 1 };
  if (chunk === 'VP8 ') {
    return {
      width: bytes.getUint16(26, true) & 0x3fff,
      height: bytes.getUint16(28, true) & 0x3fff,
    };
  }
  if (chunk === 'VP8L') {
    const bits = bytes.getUint32(21, true);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  return null;
}
