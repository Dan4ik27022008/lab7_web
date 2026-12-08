# Сервіс інвентаризації (Express.js 5 + PostgreSQL + Docker)

Веб-сервіс для обліку речей (ноутбуків, проєкторів, меблів тощо). Кожна річ має унікальний
ідентифікатор, назву (обов'язково), опис і фото. Дані зберігаються в PostgreSQL, фото — файлами
в директорії, яку передають серверу аргументом командного рядка.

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
