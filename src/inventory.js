import express from 'express';
import db from './db.js';
import { allowHtml, requireContentType, sendError, wantsHtml } from './http.js';
import { detectImageType, removePhoto, savePhoto, uploadPhoto } from './photos.js';
import {
  ITEM_COLUMNS,
  findUnknownFields,
  formatItem,
  parseId,
  validateDescription,
  validateName,
} from './utils.js';
import { itemPage } from './views.js';

const router = express.Router();

// Перевірка ідентифікатора в шляху для всіх маршрутів з :id
router.param('id', (req, res, next, raw) => {
  const id = parseId(raw);
  if (id === null) {
    return sendError(res, 400, `Ідентифікатор "${raw}" некоректний: очікується ціле число від 1.`);
  }
  req.itemId = id;
  next();
});

function sendNotFound(res, id) {
  return sendError(res, 404, `Річ з id ${id} не знайдено.`);
}

router.route('/')
  // Перелік усіх речей
  .get(async (req, res) => {
    const rows = await db.any(`SELECT ${ITEM_COLUMNS} FROM items ORDER BY id`);
    res.json(rows.map((row) => formatItem(row, req)));
  })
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

router.route('/:id')
  // Інформація про одну річ
  .get(async (req, res) => {
    const row = await db.oneOrNone(`SELECT ${ITEM_COLUMNS} FROM items WHERE id = $1`, [req.itemId]);
    if (!row) {
      return sendNotFound(res, req.itemId);
    }
    res.json(formatItem(row, req));
  })
  // Зміна назви та/або опису (часткове оновлення в JSON)
  .patch(requireContentType('application/json'), express.json(), async (req, res) => {
    const body = req.body;
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
      return sendError(res, 400, 'Тіло запиту має бути JSON-об\'єктом.');
    }

    const unknown = findUnknownFields(body, ['name', 'description']);
    if (unknown.length > 0) {
      return sendError(res, 400, `Ці поля не можна змінити: ${unknown.join(', ')}. Дозволено лише name і description.`);
    }
    if (body.name === undefined && body.description === undefined) {
      return sendError(res, 400, 'Передайте хоча б одне з полів: name або description.');
    }
    if (body.name !== undefined) {
      const nameError = validateName(body.name);
      if (nameError) {
        return sendError(res, 400, nameError);
      }
    }
    if (body.description !== undefined) {
      const descriptionError = validateDescription(body.description);
      if (descriptionError) {
        return sendError(res, 400, descriptionError);
      }
    }

    // COALESCE залишає старе значення, якщо поле не передали (параметр = NULL)
    const row = await db.oneOrNone(
      `UPDATE items
       SET name = COALESCE($2, name),
           description = COALESCE($3, description),
           updated_at = NOW()
       WHERE id = $1
       RETURNING ${ITEM_COLUMNS}`,
      [req.itemId, body.name?.trim() ?? null, body.description?.trim() ?? null]
    );
    if (!row) {
      return sendNotFound(res, req.itemId);
    }
    res.json(formatItem(row, req));
  })
  // Видалення речі разом з її фото
  .delete(async (req, res) => {
    const row = await db.oneOrNone('DELETE FROM items WHERE id = $1 RETURNING photo_filename', [req.itemId]);
    if (!row) {
      return sendNotFound(res, req.itemId);
    }
    await removePhoto(req.app.locals.photosDir, row.photo_filename);
    res.status(204).end();
  });

export default router;
