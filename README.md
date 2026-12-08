# Сервіс інвентаризації (Express.js 5 + PostgreSQL + Docker)

Веб-сервіс для обліку речей (ноутбуків, проєкторів, меблів тощо). Кожна річ має унікальний
ідентифікатор, назву (обов'язково), опис і фото. Дані зберігаються в PostgreSQL, фото — файлами
в директорії, яку передають серверу аргументом командного рядка.

## Вимоги

- [Docker Desktop](https://www.docker.com/) з Docker Compose v2
- Git
- *(необов'язково)* Node.js 22+ і npm — для запуску без Docker; Postman — для колекції запитів; Google Chrome — для відлагодження

## Запуск з нуля

1. Склонуйте репозиторій:
   ```bash
   git clone https://github.com/Dan4ik27022008/lab7_web.git
   cd lab7_web
   ```
2. Створіть файл `.env` за зразком і задайте свій пароль до бази в `POSTGRES_PASSWORD`:
   ```bash
   cp .env.sample .env
   ```
3. Зберіть образ і запустіть сервер та базу однією командою:
   ```bash
   docker compose up --build
   ```
   Під час першого запуску PostgreSQL виконає `db/init.sql` і створить таблицю `items`.
4. Відкрийте в браузері:
   - форма реєстрації — <http://localhost:3000/RegisterForm.html>
   - форма пошуку — <http://localhost:3000/SearchForm.html>
   - перелік речей — <http://localhost:3000/inventory>
   - Swagger UI — <http://localhost:3000/docs>

Зупинка: `docker compose down` (дані й фото зберігаються в іменованих томах `pgdata` і `photos`).
Повне очищення разом з даними: `docker compose down --volumes`.

## Змінні середовища (`.env`)

| Змінна | Призначення | Приклад у `.env.sample` |
| :--- | :--- | :--- |
| `HOST` | адреса, яку слухає сервер (аргумент `--host`) | `0.0.0.0` |
| `PORT` | порт сервера (аргумент `--port`) і опублікований порт контейнера | `3000` |
| `PHOTOS_DIR` | директорія для фото в контейнері (аргумент `--dir`), сюди змонтовано том `photos` | `/data/photos` |
| `DEBUG_PORT` | порт інспектора Node.js на хості (лише `127.0.0.1`) | `9229` |
| `POSTGRES_HOST` | ім'я сервісу бази в мережі Compose | `db` |
| `POSTGRES_PORT` | порт PostgreSQL усередині мережі | `5432` |
| `POSTGRES_DB` | назва бази даних | `inventory` |
| `POSTGRES_USER` | користувач бази даних | `inventory_user` |
| `POSTGRES_PASSWORD` | пароль користувача бази | `change_me` |

## Аргументи командного рядка

```text
node main.js --host <address> --port <number> --dir <path>

  -h, --host <address>  адреса, на якій працює сервер
  -p, --port <number>   порт сервера
  -d, --dir <path>      шлях до директорії для файлів фото
  --help                вивести довідку
```

Усі три параметри обов'язкові. Директорію для фото сервер створює під час запуску, якщо її немає.
У контейнері значення беруться з `.env`: Compose підставляє `${HOST}`, `${PORT}`, `${PHOTOS_DIR}` у `command`.

## Середовище розробки

- **Автоматичний перезапуск.** Сервер у контейнері запускається командою `npm run dev`, тобто через
  `nodemon` (лише `devDependencies`). Код проєкту прив'язаний до контейнера томом `.:/app`, тому зміна
  файлу на диску одразу видна в контейнері. На Windows події файлової системи не доходять до контейнера,
  тому в `nodemon.json` увімкнено опитування (`legacyWatch`).
- **Відлагодження.** Node.js запускається з `--inspect=0.0.0.0:9229`; порт опубліковано лише на
  `127.0.0.1:9229`. У Chrome відкрийте `chrome://inspect` → *Open dedicated DevTools for Node*
  (або *Configure…* → `localhost:9229`), відкрийте файл у вкладці *Sources* і поставте точку зупинки.
- **Журнал контейнера:** `docker compose logs -f app`.
- Після зміни `package.json` перезберіть образ: `docker compose up --build -V`
  (`-V` створює новий анонімний том для `node_modules`).

## Тестування в Postman

Колекція — у файлі [`collection.json`](collection.json) (імпорт: *Import* → файл).
Адреса сервера задана один раз змінною колекції `baseUrl`. Файли для завантаження лежать у `test-data/`:
у Postman (*Settings → General → Working directory*) вкажіть корінь репозиторію.
Папка «Автоматичні перевірки» містить для кожної операції успішні та помилкові запити з тестами
коду стану; запускайте її цілою (*Run folder*), бо запити використовують `id`, створені на початку.
Папку «Ручна перевірка — 500» запускайте окремо після `docker compose stop db`.

Запуск без інтерфейсу Postman:

```bash
npx newman run collection.json --working-dir . --folder "Автоматичні перевірки"
```

## Структура проєкту

```text
lab7_web/
├── db/
│   └── init.sql          # створення таблиці items з обмеженнями
├── public/
│   ├── RegisterForm.html # форма реєстрації (multipart/form-data)
│   └── SearchForm.html   # форма пошуку (application/x-www-form-urlencoded)
├── src/
│   ├── app.js            # збирання Express-застосунку: форми, маршрути, Swagger, обробка помилок
│   ├── db.js             # підключення до PostgreSQL (pg-promise)
│   ├── http.js           # спільні відповіді: помилки, 405 + Allow, перевірка Content-Type
│   ├── inventory.js      # маршрути /inventory, /inventory/{id}, /inventory/{id}/photo
│   ├── photos.js         # multer, перевірка сигнатури зображення, запис і видалення файлів
│   ├── search.js         # маршрут /search
│   ├── utils.js          # перевірка id і полів, формування JSON речі
│   └── views.js          # HTML-сторінки з результатом для браузера
├── test-data/            # файли для колекції Postman
├── .dockerignore
├── .env.sample           # зразок .env з несправжніми значеннями
├── .gitattributes
├── .gitignore
├── collection.json       # колекція Postman
├── compose.yaml          # сервіси app і db, томи pgdata і photos
├── Dockerfile
├── main.js               # точка входу: commander, директорія фото, запуск сервера
├── nodemon.json          # налаштування автоматичного перезапуску
├── openapi.yaml          # специфікація OpenAPI 3.0.3 для Swagger UI
├── package.json
├── package-lock.json
└── README.md
```

## Таблиця API

Базова адреса: `http://localhost:3000` (порт задається у `.env`).

### Ресурси

| Ресурс | Шлях | Що представляє |
| :--- | :--- | :--- |
| Колекція речей | `/inventory` | усі зареєстровані речі |
| Річ | `/inventory/{id}` | одна річ: id, назва, опис, посилання на фото, дати |
| Фото речі (підресурс) | `/inventory/{id}/photo` | двійковий вміст зображення однієї речі |
| Пошук | `/search` | обробник форми пошуку речі за ідентифікатором |
| Форми | `/RegisterForm.html`, `/SearchForm.html` | HTML-форми реєстрації та пошуку |
| Документація | `/docs` | Swagger UI, побудований з `openapi.yaml` |

### Операції

| Дія | Метод і шлях | Тіло запиту (Content-Type) | Параметри та поля запиту | Успішна відповідь | Помилки |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Форма реєстрації | `GET /RegisterForm.html` | — | — | `200 OK`, `text/html` | `405` |
| Форма пошуку | `GET /SearchForm.html` | — | — | `200 OK`, `text/html` | `405` |
| Зареєструвати річ | `POST /inventory` | `multipart/form-data` | `name` — string, 1–100 символів, **обов'язкове**;<br>`description` — string, до 2000 символів, необов'язкове;<br>`photo` — файл JPEG/PNG/GIF/WebP до 5 МБ, необов'язкове | `201 Created`, заголовок `Location: /inventory/{id}`, тіло — `Item` (`application/json`; `text/html`, якщо клієнт надає перевагу HTML) | `400`, `405`, `413`, `415` |
| Перелік речей | `GET /inventory` | — | — | `200 OK`, `application/json`, масив `Item[]`, упорядкований за `id` | `405` |
| Одна річ | `GET /inventory/{id}` | — | `id` у шляху — ціле число ≥ 1, обов'язковий | `200 OK`, `application/json`, `Item` | `400`, `404`, `405` |
| Змінити назву та/або опис | `PATCH /inventory/{id}` | `application/json` | `id` у шляху;<br>`name` — string, 1–100 символів, необов'язкове;<br>`description` — string, до 2000 символів, необов'язкове;<br>потрібне хоча б одне з полів, інші поля заборонені | `200 OK`, `application/json`, оновлений `Item` | `400`, `404`, `405`, `413`, `415` |
| Видалити річ | `DELETE /inventory/{id}` | — | `id` у шляху | `204 No Content`, без тіла | `400`, `404`, `405` |
| Отримати фото | `GET /inventory/{id}/photo` | — | `id` у шляху | `200 OK`, `image/jpeg` \| `image/png` \| `image/gif` \| `image/webp`, `Content-Disposition: inline` | `400`, `404`, `405` |
| Замінити фото | `PUT /inventory/{id}/photo` | `multipart/form-data` | `id` у шляху;<br>`photo` — файл JPEG/PNG/GIF/WebP до 5 МБ, **обов'язкове** | `201 Created` + `Location: /inventory/{id}/photo`, якщо фото ще не було;<br>`204 No Content`, якщо фото замінено | `400`, `404`, `405`, `413`, `415` |
| Знайти річ за id | `POST /search` | `application/x-www-form-urlencoded` | `id` — ціле число ≥ 1, **обов'язкове**;<br>`include_photo` — прапорець: `on` (або `true`, `1`) — увімкнено, поле відсутнє — вимкнено | `200 OK`, `Item`; поле `photo_url` є лише при увімкненому прапорці (`application/json`; `text/html`, якщо клієнт надає перевагу HTML) | `400`, `404`, `405`, `415` |
| Документація | `GET /docs` | — | — | `200 OK`, `text/html` (Swagger UI) | — |

Крім перелічених, кожна операція, що звертається до бази даних, може повернути `500 Internal Server Error`.

### Дані

**Item** — представлення речі (поля формує сервер, крім `name` і `description`):

| Поле | Тип | Хто задає | Опис |
| :--- | :--- | :--- | :--- |
| `id` | integer | сервер | унікальний ідентифікатор, призначає база даних |
| `name` | string | клієнт | назва, 1–100 символів |
| `description` | string | клієнт | опис, до 2000 символів; `""`, якщо не задано |
| `photo_url` | string \| null | сервер | абсолютне посилання на `/inventory/{id}/photo` або `null`, якщо фото немає |
| `created_at` | string (date-time) | сервер | час реєстрації, ISO 8601 (UTC) |
| `updated_at` | string (date-time) | сервер | час останньої зміни назви, опису або фото |

Приклад:

```json
{
  "id": 1,
  "name": "Ноутбук Lenovo ThinkPad E14",
  "description": "Аудиторія 205, інвентарний № 1012",
  "photo_url": "http://localhost:3000/inventory/1/photo",
  "created_at": "2026-12-08T17:30:00.000Z",
  "updated_at": "2026-12-08T17:30:00.000Z"
}
```

**Error** — однакова структура для всіх помилок:

```json
{ "error": "NOT_FOUND", "message": "Річ з id 42 не знайдено." }
```

| Код стану | `error` | Коли |
| :--- | :--- | :--- |
| `400 Bad Request` | `BAD_REQUEST` | `id` не є цілим числом ≥ 1; немає або порожня назва; задовгі назва чи опис; невідомі чи службові поля в тілі; некоректний JSON чи multipart; не передано файл `photo` у `PUT` |
| `404 Not Found` | `NOT_FOUND` | речі з таким `id` немає; невідомий шлях |
| `404 Not Found` | `PHOTO_NOT_FOUND` | річ існує, але фото ще не завантажене |
| `405 Method Not Allowed` | `METHOD_NOT_ALLOWED` | існуючий шлях, непідтримуваний метод; заголовок `Allow` містить дозволені методи |
| `413 Content Too Large` | `PAYLOAD_TOO_LARGE` | файл більший за 5 МБ або JSON більший за 100 КБ |
| `415 Unsupported Media Type` | `UNSUPPORTED_MEDIA_TYPE` | тіло не в тому форматі, що вказаний для операції; файл не є зображенням JPEG/PNG/GIF/WebP |
| `500 Internal Server Error` | `INTERNAL_SERVER_ERROR` | непередбачена помилка сервера чи бази даних |

Дозволені методи (заголовок `Allow` у відповіді `405`):

| Шлях | `Allow` |
| :--- | :--- |
| `/inventory` | `GET, HEAD, POST` |
| `/inventory/{id}` | `GET, HEAD, PATCH, DELETE` |
| `/inventory/{id}/photo` | `GET, HEAD, PUT` |
| `/search` | `POST` |
| `/RegisterForm.html`, `/SearchForm.html` | `GET, HEAD` |
