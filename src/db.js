import pgPromise from 'pg-promise';

const pgp = pgPromise();

// Усі параметри підключення беруться зі змінних середовища (файл .env)
const db = pgp({
  host: process.env.POSTGRES_HOST,
  port: Number(process.env.POSTGRES_PORT) || 5432,
  database: process.env.POSTGRES_DB,
  user: process.env.POSTGRES_USER,
  password: process.env.POSTGRES_PASSWORD,
});

export default db;
