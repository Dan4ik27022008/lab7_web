import express from 'express';
import db from './db.js';
import { allowHtml, methodNotAllowed, requireContentType, sendError, wantsHtml } from './http.js';
import { ITEM_COLUMNS, formatItem, parseId } from './utils.js';
import { itemPage } from './views.js';

const router = express.Router();

// Значення, які вважаються увімкненим прапорцем; браузер для вимкненого не надсилає поле взагалі
const CHECKED_VALUES = ['on', 'true', '1'];

router.route('/')
  // Пошук речі за ідентифікатором (форма пошуку)
  .post(
    allowHtml,
    requireContentType('application/x-www-form-urlencoded'),
    express.urlencoded({ extended: false }),
    async (req, res) => {
      const rawId = typeof req.body.id === 'string' ? req.body.id.trim() : '';
      if (rawId === '') {
        return sendError(res, 400, 'Поле "id" є обов\'язковим.');
      }
      const id = parseId(rawId);
      if (id === null) {
        return sendError(res, 400, `Ідентифікатор "${rawId}" некоректний: очікується ціле число від 1.`);
      }
      const includePhoto = CHECKED_VALUES.includes(req.body.include_photo);

      const row = await db.oneOrNone(`SELECT ${ITEM_COLUMNS} FROM items WHERE id = $1`, [id]);
      if (!row) {
        return sendError(res, 404, `Річ з id ${id} не знайдено.`);
      }

      const item = formatItem(row, req, { withPhoto: includePhoto });
      if (wantsHtml(req, res)) {
        return res.type('html').send(itemPage('Результат пошуку', item));
      }
      res.json(item);
    }
  )
  .all(methodNotAllowed('POST'));

export default router;
