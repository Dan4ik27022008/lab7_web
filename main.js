import 'dotenv/config';
import fs from 'fs/promises';
import path from 'path';
import { Command, InvalidArgumentError } from 'commander';
import createApp from './src/app.js';
import db from './src/db.js';

// Перевірка, що порт — ціле число в допустимому діапазоні
function parsePort(value) {
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new InvalidArgumentError('порт має бути цілим числом від 1 до 65535.');
  }
  return port;
}

const program = new Command();

program
  .name('inventory-service')
  .description('Сервіс інвентаризації на Express.js')
  .helpOption('--help', 'вивести довідку')
  .requiredOption('-h, --host <address>', 'адреса, на якій працює сервер')
  .requiredOption('-p, --port <number>', 'порт сервера', parsePort)
  .requiredOption('-d, --dir <path>', 'шлях до директорії для файлів фото');

program.parse();
const options = program.opts();

// Директорію для фото створюємо під час запуску, якщо її ще немає
const photosDir = path.resolve(options.dir);
await fs.mkdir(photosDir, { recursive: true });

// Перевіряємо з'єднання з базою даних ще до запуску сервера
try {
  const { server_version: version } = await db.one('SHOW server_version');
  console.log(`Connected to PostgreSQL ${version} at ${process.env.POSTGRES_HOST}`);
} catch (err) {
  console.error(`Не вдалося підключитися до бази даних: ${err.message}`);
  process.exit(1);
}

const app = createApp({ photosDir });

app.listen(options.port, options.host, (err) => {
  // В Express 5 помилка запуску (наприклад, зайнятий порт) приходить у колбек
  if (err) {
    console.error(`Не вдалося запустити сервер: ${err.message}`);
    process.exit(1);
  }
  console.log(`Server is running on http://${options.host}:${options.port}`);
  console.log(`Photos directory: ${photosDir}`);
});
