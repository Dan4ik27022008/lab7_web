export const NAME_MAX_LENGTH = 100;
export const DESCRIPTION_MAX_LENGTH = 2000;

// Стовпці, які потрібні для побудови відповіді про річ
export const ITEM_COLUMNS = 'id, name, description, photo_filename, photo_mime, created_at, updated_at';

// Ідентифікатор — ціле число від 1 до максимуму типу INTEGER у PostgreSQL
export function parseId(raw) {
  if (typeof raw !== 'string' || !/^[1-9]\d{0,9}$/.test(raw)) {
    return null;
  }
  const id = Number(raw);
  return id <= 2147483647 ? id : null;
}

// Перевірка назви; повертає текст помилки або null
export function validateName(name) {
  if (typeof name !== 'string' || name.trim() === '') {
    return 'Поле "name" є обов\'язковим і не може бути порожнім.';
  }
  if (name.trim().length > NAME_MAX_LENGTH) {
    return `Поле "name" може містити не більше ${NAME_MAX_LENGTH} символів.`;
  }
  return null;
}

// Перевірка опису; повертає текст помилки або null
export function validateDescription(description) {
  if (typeof description !== 'string') {
    return 'Поле "description" має бути рядком.';
  }
  if (description.length > DESCRIPTION_MAX_LENGTH) {
    return `Поле "description" може містити не більше ${DESCRIPTION_MAX_LENGTH} символів.`;
  }
  return null;
}

// Поля, яких немає серед дозволених (службові або невідомі)
export function findUnknownFields(body, allowed) {
  return Object.keys(body).filter((key) => !allowed.includes(key));
}

// Абсолютна адреса сервера, з якою звернувся клієнт
function baseUrl(req) {
  return `${req.protocol}://${req.get('host')}`;
}

// Перетворення рядка таблиці items на JSON-представлення речі
export function formatItem(row, req, { withPhoto = true } = {}) {
  const item = {
    id: row.id,
    name: row.name,
    description: row.description,
  };
  if (withPhoto) {
    item.photo_url = row.photo_filename ? `${baseUrl(req)}/inventory/${row.id}/photo` : null;
  }
  item.created_at = row.created_at.toISOString();
  item.updated_at = row.updated_at.toISOString();
  return item;
}
