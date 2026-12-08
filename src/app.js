import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import inventoryRouter from './inventory.js';
import searchRouter from './search.js';
import { sendError } from './http.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, '..', 'public');

export default function createApp({ photosDir }) {
  const app = express();

  app.disable('x-powered-by');
  app.locals.photosDir = photosDir;

  // HTML-форми віддаються як окремі файли
  app.get('/RegisterForm.html', (req, res) => {
    res.sendFile('RegisterForm.html', { root: publicDir });
  });
  app.get('/SearchForm.html', (req, res) => {
    res.sendFile('SearchForm.html', { root: publicDir });
  });

  app.use('/inventory', inventoryRouter);
  app.use('/search', searchRouter);

  // Будь-який невідомий шлях
  app.use((req, res) => {
    sendError(res, 404, `Шлях ${req.method} ${req.originalUrl} не знайдено.`);
  });

  // Централізована обробка помилок (Express 5 передає сюди і помилки async-обробників)
  app.use((err, req, res, next) => {
    if (res.headersSent) {
      return next(err);
    }
    if (err.type === 'entity.parse.failed') {
      return sendError(res, 400, 'Некоректний синтаксис JSON у тілі запиту.');
    }
    if (err.type === 'entity.too.large') {
      return sendError(res, 413, 'Тіло запиту завелике (максимум 100 КБ).');
    }
    console.error(err);
    sendError(res, 500, 'Внутрішня помилка сервера.');
  });

  return app;
}
