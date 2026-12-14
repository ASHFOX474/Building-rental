import { randomUUID } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import multer from 'multer';

const maxFileSize = 250 * 1024 * 1024;

function invalidMedia() {
  return Object.assign(new Error('Unsupported photo or video format.'), { status: 415 });
}

const formats = new Map([
  ['.jpg', ['image/jpeg', 'jpeg']], ['.jpeg', ['image/jpeg', 'jpeg']],
  ['.png', ['image/png', 'png']], ['.gif', ['image/gif', 'gif']],
  ['.webp', ['image/webp', 'webp']], ['.avif', ['image/avif', 'iso']],
  ['.heic', ['image/heic', 'iso']], ['.heif', ['image/heif', 'iso']],
  ['.mp4', ['video/mp4', 'iso']], ['.m4v', ['video/mp4', 'iso']],
  ['.mov', ['video/quicktime', 'iso']], ['.webm', ['video/webm', 'webm']],
]);

const requestBytes = new WeakMap();

const storage = {
  _handleFile(req, file, callback) {
    const filePath = path.join(os.tmpdir(), `moni-lodge-${randomUUID()}`);
    let size = 0;
    const limitBatch = new Transform({
      transform(chunk, _encoding, done) {
        size += chunk.length;
        const total = (requestBytes.get(req) || 0) + chunk.length;
        requestBytes.set(req, total);
        if (total > maxFileSize) return done(new multer.MulterError('LIMIT_FILE_SIZE', file.fieldname));
        done(null, chunk);
      },
    });

    pipeline(file.stream, limitBatch, createWriteStream(filePath, { mode: 0o600, flags: 'wx' }))
      .then(() => callback(null, { path: filePath, size }))
      .catch(async (error) => {
        await fs.unlink(filePath).catch(() => {});
        callback(error);
      });
  },
  _removeFile(_req, file, callback) {
    fs.unlink(file.path).then(() => callback(), callback);
  },
};

export const uploadMiddleware = multer({
  storage,
  limits: { fileSize: maxFileSize, files: 20, fields: 5, fieldSize: 512, parts: 26 },
  fileFilter(_req, file, callback) {
    const format = formats.get(path.extname(file.originalname).toLowerCase());
    callback(format ? null : invalidMedia(), Boolean(format));
  },
});

const brandFamilies = {
  'image/avif': new Set(['avif', 'avis']),
  'image/heic': new Set(['heic', 'heix', 'hevc', 'hevx', 'mif1']),
  'image/heif': new Set(['heic', 'heix', 'hevc', 'hevx', 'mif1', 'msf1']),
  'video/mp4': new Set(['isom', 'iso2', 'mp41', 'mp42', 'avc1', 'M4V ', 'MSNV']),
  'video/quicktime': new Set(['qt  ']),
};

function hasMediaSignature(bytes, mimeType, format) {
  switch (format) {
    case 'jpeg': return bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
    case 'png': return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    case 'gif': return /^(GIF87a|GIF89a)$/.test(bytes.toString('ascii', 0, 6));
    case 'webp': return bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
    case 'webm': return bytes.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])) && bytes.includes('webm');
    case 'iso': {
      if (bytes.length < 16 || bytes.toString('ascii', 4, 8) !== 'ftyp') return false;
      const end = Math.min(bytes.length, bytes.readUInt32BE(0));
      const brands = brandFamilies[mimeType];
      if (brands.has(bytes.toString('ascii', 8, 12))) return true;
      for (let offset = 16; offset + 4 <= end; offset += 4) {
        if (brands.has(bytes.toString('ascii', offset, offset + 4))) return true;
      }
      return false;
    }
    default: return false;
  }
}

export async function validateUploadedMedia(files, mainVideo) {
  for (const file of files) {
    const [mimeType, format] = formats.get(path.extname(file.originalname).toLowerCase());
    const handle = await fs.open(file.path, 'r');
    try {
      const { bytesRead, buffer } = await handle.read(Buffer.alloc(1024), 0, 1024, 0);
      if ((mainVideo && !mimeType.startsWith('video/')) ||
          !hasMediaSignature(buffer.subarray(0, bytesRead), mimeType, format)) {
        throw invalidMedia();
      }
    } finally {
      await handle.close();
    }
    file.mimetype = mimeType;
  }
}

export async function cleanupTempFiles(files) {
  await Promise.allSettled(files.map((file) => fs.unlink(file.path)));
}
