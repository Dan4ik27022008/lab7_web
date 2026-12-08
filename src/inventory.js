import path from 'path';
import express from 'express';
import db from './db.js';
import { allowHtml, methodNotAllowed, requireContentType, sendError, wantsHtml } from './http.js';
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
  })
  .all(methodNotAllowed('GET, HEAD, POST'));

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
  })
  .all(methodNotAllowed('GET, HEAD, PATCH, DELETE'));

router.route('/:id/photo')
  // Саме фото: правильний Content-Type та inline, щоб браузер показав зображення
  .get(async (req, res) => {
    const row = await db.oneOrNone('SELECT photo_filename, photo_mime FROM items WHERE id = $1', [req.itemId]);
    if (!row) {
      return sendNotFound(res, req.itemId);
    }
    if (!row.photo_filename) {
      return sendError(res, 404, `Фото для речі з id ${req.itemId} ще не завантажене.`, 'PHOTO_NOT_FOUND');
    }

    res.type(row.photo_mime);
    res.set('Content-Disposition', `inline; filename="item-${req.itemId}${path.extname(row.photo_filename)}"`);
    res.sendFile(row.photo_filename, { root: req.app.locals.photosDir }, (err) => {
      if (err && !res.headersSent) {
        sendError(res, 404, `Файл фото для речі з id ${req.itemId} відсутній на диску.`, 'PHOTO_NOT_FOUND');
      }
    });
  })
  // Заміна (або перше завантаження) фото
  .put(requireContentType('multipart/form-data'), uploadPhoto, async (req, res) => {
    const { photosDir } = req.app.locals;

    const unknown = findUnknownFields(req.body ?? {}, []);
    if (unknown.length > 0) {
      return sendError(res, 400, `Невідомі поля: ${unknown.join(', ')}. Передайте лише файл у полі "photo".`);
    }
    if (!req.file) {
      return sendError(res, 400, 'Файл фото обов\'язковий: передайте його в полі "photo".');
    }
    const type = detectImageType(req.file.buffer);
    if (!type) {
      return sendError(res, 415, 'Файл не є зображенням JPEG, PNG, GIF або WebP.');
    }

    // Спочатку записуємо новий файл, потім у транзакції замінюємо посилання на нього в базі
    const filename = await savePhoto(photosDir, req.file.buffer, type.ext);
    let previous;
    try {
      previous = await db.tx(async (t) => {
        const current = await t.oneOrNone('SELECT photo_filename FROM items WHERE id = $1 FOR UPDATE', [req.itemId]);
        if (!current) {
          return null;
        }
        await t.none(
          `UPDATE items
           SET photo_filename = $2, photo_mime = $3, updated_at = NOW()
           WHERE id = $1`,
          [req.itemId, filename, type.mime]
        );
        return current;
      });
    } catch (err) {
      await removePhoto(photosDir, filename);
      throw err;
    }

    if (!previous) {
      await removePhoto(photosDir, filename);
      return sendNotFound(res, req.itemId);
    }

    // Старе фото більше ніде не використовується — видаляємо його з диска
    if (previous.photo_filename) {
      await removePhoto(photosDir, previous.photo_filename);
      return res.status(204).end();
    }
    res.status(201).location(`/inventory/${req.itemId}/photo`).end();
  })
  .all(methodNotAllowed('GET, HEAD, PUT'));

export default router;
