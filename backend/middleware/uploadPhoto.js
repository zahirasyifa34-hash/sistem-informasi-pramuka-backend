import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import { AppError } from '../utils/appError.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const ACTIVITY_PHOTOS_DIR = path.resolve(__dirname, '..', 'storage', 'activity-photos');
export const MAX_PHOTO_SIZE_BYTES = 5 * 1024 * 1024;
export const MAX_ACTIVITY_PHOTOS = 5;

const ALLOWED_MIME_EXTENSIONS = new Map([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
]);

const storage = multer.diskStorage({
  destination(req, file, cb) {
    fs.mkdir(ACTIVITY_PHOTOS_DIR, { recursive: true })
      .then(() => cb(null, ACTIVITY_PHOTOS_DIR))
      .catch((err) => cb(err));
  },
  filename(req, file, cb) {
    const ext = ALLOWED_MIME_EXTENSIONS.get(file.mimetype);
    if (!ext) {
      return cb(
        new AppError('Format file harus berupa gambar JPG atau PNG.', 422, 'UNSUPPORTED_MEDIA_TYPE')
      );
    }
    return cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

function fileFilter(req, file, cb) {
  if (!ALLOWED_MIME_EXTENSIONS.has(file.mimetype)) {
    return cb(
      new AppError('Format file harus berupa gambar JPG atau PNG.', 422, 'UNSUPPORTED_MEDIA_TYPE')
    );
  }
  return cb(null, true);
}

const uploader = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_PHOTO_SIZE_BYTES,
    files: MAX_ACTIVITY_PHOTOS,
  },
});

export const uploadMultipleActivityPhotos = uploader.array('photos', MAX_ACTIVITY_PHOTOS);
export const uploadSingleActivityPhoto = uploader.single('photo');

export function resolveSafePhotoPath(storedFilename) {
  const safeBase = path.basename(String(storedFilename || ''));
  const resolved = path.resolve(ACTIVITY_PHOTOS_DIR, safeBase);
  if (!resolved.startsWith(ACTIVITY_PHOTOS_DIR + path.sep)) {
    throw new AppError('Path file foto tidak valid.', 400, 'BAD_REQUEST');
  }
  return resolved;
}

export async function safeDeleteStoredFile(storedFilename) {
  if (!storedFilename) return;
  try {
    const targetPath = resolveSafePhotoPath(storedFilename);
    await fs.unlink(targetPath);
  } catch (err) {
    if (err?.code !== 'ENOENT') {
      // Ignore unlink failure on missing file
    }
  }
}

export async function cleanupUploadedFiles(files) {
  if (!Array.isArray(files)) return;
  await Promise.all(files.map((f) => safeDeleteStoredFile(f?.filename)));
}

export async function validateUploadedImageMagicBytes(file) {
  const filePath = resolveSafePhotoPath(file.filename);
  const handle = await fs.open(filePath, 'r');
  try {
    const buffer = Buffer.alloc(8);
    const { bytesRead } = await handle.read(buffer, 0, 8, 0);
    if (bytesRead < 4) {
      throw new AppError('File gambar rusak atau kosong.', 422, 'VALIDATION_ERROR');
    }

    const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    const isPng =
      bytesRead >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a;

    if (file.mimetype === 'image/jpeg' && !isJpeg) {
      throw new AppError('Isi file tidak cocok dengan format JPEG.', 422, 'VALIDATION_ERROR');
    }
    if (file.mimetype === 'image/png' && !isPng) {
      throw new AppError('Isi file tidak cocok dengan format PNG.', 422, 'VALIDATION_ERROR');
    }
  } finally {
    await handle.close();
  }
}

export function sanitizeOriginalFilename(originalName) {
  const base = path.basename(String(originalName || 'photo')).replace(/[^\w.\- ]+/g, '_');
  return base.slice(0, 255) || 'photo';
}
