// HTML-сторінки з результатом для користувача, який надіслав форму в браузері

// Екранування, щоб назва чи опис від користувача не стали HTML-кодом (захист від XSS)
function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function layout(title, body) {
  return `<!DOCTYPE html>
<html lang="uk">
<head>
  <meta charset="UTF-8">
  <title>${escapeHtml(title)}</title>
  <style>
    body { font-family: Arial, sans-serif; max-width: 720px; margin: 40px auto; padding: 0 16px; }
    table { border-collapse: collapse; margin: 16px 0; }
    th, td { border: 1px solid #ccc; padding: 6px 12px; text-align: left; vertical-align: top; }
    img { max-width: 320px; border: 1px solid #ccc; }
    .error { color: #b00020; }
  </style>
</head>
<body>
  ${body}
  <p><a href="/RegisterForm.html">Зареєструвати річ</a> · <a href="/SearchForm.html">Знайти річ</a> · <a href="/inventory">Усі речі (JSON)</a></p>
</body>
</html>`;
}

export function itemPage(title, item) {
  const rows = [
    ['Ідентифікатор', escapeHtml(item.id)],
    ['Назва', escapeHtml(item.name)],
    ['Опис', escapeHtml(item.description) || '—'],
  ];
  if ('photo_url' in item) {
    rows.push([
      'Фото',
      item.photo_url
        ? `<a href="${escapeHtml(item.photo_url)}">${escapeHtml(item.photo_url)}</a><br><img src="${escapeHtml(item.photo_url)}" alt="Фото речі">`
        : 'фото не завантажене',
    ]);
  }
  rows.push(['Зареєстровано', escapeHtml(item.created_at)]);
  rows.push(['Змінено', escapeHtml(item.updated_at)]);

  const table = rows.map(([key, value]) => `<tr><th>${key}</th><td>${value}</td></tr>`).join('\n    ');
  return layout(title, `<h1>${escapeHtml(title)}</h1>
  <table>
    ${table}
  </table>
  <p>JSON цієї речі: <a href="/inventory/${item.id}">/inventory/${item.id}</a></p>`);
}

export function errorPage(status, message) {
  return layout(`Помилка ${status}`, `<h1 class="error">Помилка ${status}</h1>
  <p>${escapeHtml(message)}</p>`);
}
