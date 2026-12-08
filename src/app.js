import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import swaggerUi from 'swagger-ui-express';
import YAML from 'yaml';
import inventoryRouter from './inventory.js';
import searchRouter from './search.js';
import { methodNotAllowed, sendError } from './http.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, '..', 'public');
const openapiDocument = YAML.parse(fs.readFileSync(path.join(__dirname, '..', 'openapi.yaml'), 'utf8'));

export default function createApp({ photosDir }) {
  const app = express();

  app.disable('x-powered-by');
  app.locals.photosDir = photosDir;

  // HTML-форми віддаються як окремі файли
  for (const form of ['RegisterForm.html', 'SearchForm.html']) {
    app.route(`/${form}`)
      .get((req, res) => res.sendFile(form, { root: publicDir }))
      .all(methodNotAllowed('GET, HEAD'));
  }

  app.use('/inventory', inventoryRouter);
  app.use('/search', searchRouter);

  // Інтерактивна документація, побудована з того самого файлу openapi.yaml
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapiDocument));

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
