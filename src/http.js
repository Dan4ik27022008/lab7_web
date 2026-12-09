const ERROR_CODES = {
  400: 'BAD_REQUEST',
  404: 'NOT_FOUND',
  405: 'METHOD_NOT_ALLOWED',
  413: 'PAYLOAD_TOO_LARGE',
  415: 'UNSUPPORTED_MEDIA_TYPE',
  500: 'INTERNAL_SERVER_ERROR',
};

// Єдиний формат відповіді з помилкою для всіх операцій
export function sendError(res, status, message, error = ERROR_CODES[status]) {
  return res.status(status).json({ error, message });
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
