FROM node:24-alpine

WORKDIR /app

# Спочатку лише файли залежностей, щоб шар з node_modules кешувався
COPY package*.json ./
RUN npm ci

COPY . .

EXPOSE 3000 9229

# Команда за замовчуванням; у compose.yaml її замінено на запуск через nodemon
CMD ["node", "main.js", "--host", "0.0.0.0", "--port", "3000", "--dir", "/data/photos"]
