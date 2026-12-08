import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import multer from 'multer';
import { sendError } from './http.js';

export const MAX_PHOTO_SIZE = 5 * 1024 * 1024; // 5 МБ

// Файл тримаємо в пам'яті, щоб перевірити вміст ще до запису на диск
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PHOTO_SIZE, files: 1 },
});

// Розбір multipart/form-data з одним необов'язковим файлом у полі "photo"
export function uploadPhoto(req, res, next) {
  upload.single('photo')(req, res, (err) => {
    if (!err) {
      return next();
    }
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
      return sendError(res, 413, 'Розмір фото не може перевищувати 5 МБ.');
    }
    if (err instanceof multer.MulterError && err.code === 'LIMIT_UNEXPECTED_FILE') {
      return sendError(res, 400, `Неочікуване файлове поле "${err.field}". Фото передається в полі "photo".`);
    }
    return sendError(res, 400, `Некоректне тіло multipart/form-data: ${err.message}.`);
  });
}

// Тип зображення визначаємо за першими байтами файлу (сигнатурою),
// а не за типом чи розширенням, які повідомив клієнт
export function detectImageType(buffer) {
  const startsWith = (bytes, offset = 0) =>
    buffer.length >= offset + bytes.length && bytes.every((b, i) => buffer[offset + i] === b);

  if (startsWith([0xff, 0xd8, 0xff])) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  if (startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { mime: 'image/png', ext: 'png' };
  }
  if (startsWith([0x47, 0x49, 0x46, 0x38])) {
    return { mime: 'image/gif', ext: 'gif' };
  }
  if (startsWith([0x52, 0x49, 0x46, 0x46]) && startsWith([0x57, 0x45, 0x42, 0x50], 8)) {
    return { mime: 'image/webp', ext: 'webp' };
  }
  return null;
}

// Запис фото на диск під новим випадковим ім'ям
export async function savePhoto(photosDir, buffer, ext) {
  const filename = `${crypto.randomUUID()}.${ext}`;
  await fs.writeFile(path.join(photosDir, filename), buffer);
  return filename;
}

// Видалення файлу фото; відсутність файлу не вважається помилкою
export async function removePhoto(photosDir, filename) {
  if (!filename) {
    return;
  }
  try {
    await fs.unlink(path.join(photosDir, filename));
  } catch (err) {
    if (err.code !== 'ENOENT') {
      console.error(`Не вдалося видалити файл ${filename}: ${err.message}`);
    }
  }
}
