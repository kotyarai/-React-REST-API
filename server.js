require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { sequelize } = require('./models');

const app = express();
app.use(cors());
app.use(express.json());

app.get('/', (_req, res) => res.json({ message: 'DE Store API', variant: 'A — обувь', health: 'ok' }));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/categories', require('./routes/categories'));
app.use('/api/products', require('./routes/products'));
app.use('/api/orders', require('./routes/orders'));
app.use((req, res) => res.status(404).json({ message: 'Маршрут не найден' }));
app.use((error, _req, res, _next) => res.status(500).json({ message: 'Внутренняя ошибка сервера', error: error.message }));

const PORT = Number(process.env.PORT || 5000);
async function start() {
  try {
    await sequelize.authenticate();
    console.log('Подключение к PostgreSQL установлено.');
    app.listen(PORT, () => console.log(`API запущен: http://localhost:${PORT}`));
  } catch (error) {
    console.error('Не удалось подключиться к PostgreSQL:', error.message);
    process.exit(1);
  }
}

if (require.main === module) start();
module.exports = app;
