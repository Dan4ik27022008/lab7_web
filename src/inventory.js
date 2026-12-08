import express from 'express';
import db from './db.js';
import { allowHtml, requireContentType, sendError, wantsHtml } from './http.js';
import { detectImageType, removePhoto, savePhoto, uploadPhoto } from './photos.js';
import { ITEM_COLUMNS, findUnknownFields, formatItem, validateDescription, validateName } from './utils.js';
import { itemPage } from './views.js';

const router = express.Router();

router.route('/')
  // Реєстрація нової речі (форма реєстрації або будь-який інший клієнт)
  .post(allowHtml, requireContentType('multipart/form-data'), uploadPhoto, async (req, res) => {
    const { photosDir } = req.app.locals;
    const body = req.body ?? {};

    const unknown = findUnknownFields(body, ['name', 'description']);
    if (unknown.length > 0) {
      return sendError(res, 400, `Невідомі або службові поля: ${unknown.join(', ')}. Передайте лише name, description і photo.`);
    }
    const nameError = validateName(body.name);
    if (nameError) {
      return sendError(res, 400, nameError);
    }
    const description = body.description ?? '';
    const descriptionError = validateDescription(description);
    if (descriptionError) {
      return sendError(res, 400, descriptionError);
    }

    // Фото необов'язкове; якщо його передали, це має бути справжнє зображення
    let photo = null;
    if (req.file) {
      const type = detectImageType(req.file.buffer);
      if (!type) {
        return sendError(res, 415, 'Файл не є зображенням JPEG, PNG, GIF або WebP.');
      }
      photo = { filename: await savePhoto(photosDir, req.file.buffer, type.ext), mime: type.mime };
    }

    let row;
    try {
      row = await db.one(
        `INSERT INTO items (name, description, photo_filename, photo_mime)
         VALUES ($1, $2, $3, $4)
         RETURNING ${ITEM_COLUMNS}`,
        [body.name.trim(), description.trim(), photo?.filename ?? null, photo?.mime ?? null]
      );
    } catch (err) {
      // Файл без запису в базі не залишаємо
      await removePhoto(photosDir, photo?.filename);
      throw err;
    }

    const item = formatItem(row, req);
    res.status(201).location(`/inventory/${row.id}`);
    if (wantsHtml(req, res)) {
      return res.type('html').send(itemPage('Річ зареєстровано', item));
    }
    res.json(item);
  });

export default router;
