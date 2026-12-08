import { errorPage } from './views.js';

const ERROR_CODES = {
  400: 'BAD_REQUEST',
  404: 'NOT_FOUND',
  405: 'METHOD_NOT_ALLOWED',
  413: 'PAYLOAD_TOO_LARGE',
  415: 'UNSUPPORTED_MEDIA_TYPE',
  500: 'INTERNAL_SERVER_ERROR',
};

// Чи відповідати HTML-сторінкою: лише на маршрутах, куди надсилають форми,
// і лише якщо клієнт (браузер) у заголовку Accept надає перевагу text/html
export function wantsHtml(req, res) {
  if (!res.locals.htmlAllowed) {
    return false;
  }
  res.vary('Accept');
  return req.accepts(['json', 'html']) === 'html';
}

// Middleware для маршрутів, що приймають дані з HTML-форм
export function allowHtml(req, res, next) {
  res.locals.htmlAllowed = true;
  next();
}

// Єдиний формат відповіді з помилкою для всіх операцій
export function sendError(res, status, message, error = ERROR_CODES[status]) {
  res.status(status);
  if (wantsHtml(res.req, res)) {
    return res.type('html').send(errorPage(status, message));
  }
  return res.json({ error, message });
}

// Обробник для існуючого шляху з непідтримуваним методом
export function methodNotAllowed(allowed) {
  return (req, res) => {
    res.set('Allow', allowed);
    sendError(res, 405, `Метод ${req.method} не підтримується для ${req.originalUrl}. Дозволено: ${allowed}.`);
  };
}

// Перевірка формату тіла запиту за заголовком Content-Type
export function requireContentType(type) {
  return (req, res, next) => {
    if (!req.is(type)) {
      return sendError(res, 415, `Тіло запиту має бути у форматі ${type}.`);
    }
    next();
  };
}
