import express from 'express';

export default function createApp({ photosDir }) {
  const app = express();

  app.locals.photosDir = photosDir;

  // Будь-який невідомий шлях
  app.use((req, res) => {
    res.status(404).json({ error: 'NOT_FOUND', message: 'Шлях не знайдено.' });
  });

  return app;
}
