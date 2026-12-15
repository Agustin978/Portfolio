import { describe, expect, it } from 'vitest';
import { readImageSize } from '../../src/features/admin/images/imageSize';

const ascii = (text: string) => [...text].map((letter) => letter.charCodeAt(0));
const be16 = (value: number) => [(value >> 8) & 0xff, value & 0xff];
const be32 = (value: number) => [...be16(value >>> 16), ...be16(value & 0xffff)];
const le16 = (value: number) => [value & 0xff, (value >> 8) & 0xff];
const le24 = (value: number) => [value & 0xff, (value >> 8) & 0xff, (value >> 16) & 0xff];
const fileOf = (bytes: number[], type: string) =>
  new File([new Uint8Array(bytes)], 'imagen', { type });

const png = (width: number, height: number) =>
  fileOf(
    [
      0x89,
      ...ascii('PNG'),
      0x0d,
      0x0a,
      0x1a,
      0x0a,
      ...be32(13),
      ...ascii('IHDR'),
      ...be32(width),
      ...be32(height),
    ],
    'image/png',
  );

// EXIF and other segments can come before the one with the size.
const jpeg = (width: number, height: number) =>
  fileOf(
    [
      0xff,
      0xd8,
      // APP1 with 1000 bytes of metadata.
      0xff,
      0xe1,
      ...be16(1002),
      ...new Array(1000).fill(0),
      // DHT, which looks like a frame marker but is not one.
      0xff,
      0xc4,
      ...be16(4),
      0,
      0,
      // Padding, then SOF2 (progressive).
      0xff,
      0xff,
      0xc2,
      ...be16(11),
      8,
      ...be16(height),
      ...be16(width),
      3,
      0,
      0,
    ],
    'image/jpeg',
  );

const riff = (chunk: string, body: number[]) =>
  fileOf(
    [...ascii('RIFF'), 0, 0, 0, 0, ...ascii('WEBP'), ...ascii(chunk), 0, 0, 0, 0, ...body],
    'image/webp',
  );

describe('reading the size of an image without decoding it', () => {
  it.each([
    ['PNG', png(5000, 4000), { width: 5000, height: 4000 }],
    ['JPEG with metadata first', jpeg(6000, 4000), { width: 6000, height: 4000 }],
    // Extended WebP: 24-bit sizes, minus one.
    [
      'WebP (VP8X)',
      riff('VP8X', [0, 0, 0, 0, ...le24(4999), ...le24(3999), 0, 0]),
      { width: 5000, height: 4000 },
    ],
    // Lossy WebP: after a 3-byte frame tag and the 3-byte start code.
    [
      'WebP (VP8)',
      riff('VP8 ', [0, 0, 0, 0x9d, 0x01, 0x2a, ...le16(1600), ...le16(900)]),
      { width: 1600, height: 900 },
    ],
    // Lossless WebP: a signature byte, then 14 bits each, minus one.
    [
      'WebP (VP8L)',
      riff('VP8L', [0x2f, ...le32bits((1600 - 1) | ((900 - 1) << 14))]),
      { width: 1600, height: 900 },
    ],
  ])('%s', async (_, file, size) => {
    expect(await readImageSize(file)).toEqual(size);
  });

  it.each([
    ['an empty file', fileOf([], 'image/png')],
    ['a GIF', fileOf([...ascii('GIF89a'), 1, 0, 1, 0], 'image/gif')],
    [
      'a JPEG cut before its size',
      fileOf([0xff, 0xd8, 0xff, 0xe1, ...be16(1002), 0, 0], 'image/jpeg'),
    ],
  ])('cannot tell for %s, and leaves it to the server', async (_, file) => {
    expect(await readImageSize(file)).toBeNull();
  });
});

function le32bits(value: number) {
  return [value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, (value >>> 24) & 0xff];
}
