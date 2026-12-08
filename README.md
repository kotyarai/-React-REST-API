# DE Store REST API — вариант А (магазин обуви)

REST API на Node.js, Express, Sequelize и PostgreSQL. React в этой работе не используется. Стартовые данные берутся из `data/mockData.json` (`variantA`).

## 1. Требования

- Node.js 18+
- PostgreSQL (созданная база `de_store`)
- Postman или Thunder Client

## 2. Установка

Из папки `server`:

```bash
npm install
```

Создайте файл `.env` на основе `.env.example` и укажите свои параметры PostgreSQL:

```env
DB_NAME=de_store
DB_USER=postgres
DB_PASSWORD=ВАШ_ПАРОЛЬ
DB_HOST=localhost
DB_PORT=5432
PORT=5000
```

Создайте пустую базу данных `de_store` в PostgreSQL (например, через pgAdmin).

## 3. Заполнение базы и запуск

```bash
npm run seed
npm run dev
```

Seed использует `sequelize.sync({ force: true })`: при каждом запуске таблицы пересоздаются и наполняются исходными данными заново. Не запускайте seed на базе с нужными пользовательскими данными.

Сервер: `http://localhost:5000`.

## 4. Пользователи

| id | login | role |
|---:|---|---|
| 1 | client1 | client |
| 2 | client2 | client |
| 3 | manager1 | manager |
| 4 | admin1 | admin |

Пароль не используется. Для `/api/orders` передавайте `x-user-id` с ID пользователя.

## 5. Эндпоинты

| Метод | URL | Назначение |
|---|---|---|
| POST | `/api/auth/login` | Вход по `{ "login": "client1" }` |
| GET | `/api/categories` | Все категории |
| GET | `/api/products` | Каталог |
| GET | `/api/products/:id` | Один товар |
| GET | `/api/orders` | Заказы: все для manager/admin, свои для client |
| POST | `/api/orders` | Создать заказ `{ "productId": 1, "quantity": 2 }` |
| PATCH | `/api/orders/:id` | Изменить статус `{ "status": "cancelled" }` |
| DELETE | `/api/orders/:id` | Удалить заказ (только admin) |

### Параметры каталога

`GET /api/products?search=беговые&categoryId=1&sort=price_asc`

`search` ищет по названию и описанию без учёта регистра. `categoryId` фильтрует категорию. `sort`: `price_asc` или `price_desc`. Параметры комбинируются.

Скидка 25% применяется, если у товара не было заказов со статусом, отличным от `cancelled`, за последние 30 дней. В ответ добавляются `discountPercent` и `finalPrice`.

### Заказы и размеры

В исходном JSON заказ включает несколько товарных позиций. Для соответствия заданной модели каждая позиция импортируется отдельной записью `Order`. Размер и ID размерного варианта сохраняются в дополнительных полях `size` и `variantId`.

В `POST /api/orders` можно передать только обязательные поля `productId` и `quantity`; также поддерживается необязательный `variantId`, чтобы списать конкретный размер. Если `variantId` не указан, количество списывается из первого размера, в котором достаточно остатка, либо суммарно из размеров. Общий `stock` и `variants` обновляются в одной транзакции.

При отмене заказа остаток возвращается. Повторная отмена возвращает 400. Удаление заказа доступно только администратору; удаление не меняет остаток — для возврата товара используйте отмену.

## 6. Примеры проверки в Postman

Для всех запросов используйте `http://localhost:5000`.

1. `POST /api/auth/login`, Body → raw → JSON:
   `{ "login": "client1" }` — 200; `{ "login": "unknown" }` — 404.
2. `GET /api/products?search=кроссовки&categoryId=1&sort=price_asc` — совместная фильтрация.
3. `POST /api/orders`, Headers: `x-user-id: 1`, `Content-Type: application/json`, Body: `{ "productId": 1, "quantity": 1 }` — 201. Повторите с заведомо большим количеством — 400.
4. `PATCH /api/orders/ID_СОЗДАННОГО_ЗАКАЗА`, Headers: `x-user-id: 3`, Body: `{ "status": "cancelled" }` — 200; повтор — 400. Сверьте остаток через `GET /api/products/1`.
5. `DELETE /api/orders/ID`, `x-user-id: 3` — 403; тот же запрос с `x-user-id: 4` — 200.

Для `GET /api/orders` заголовок `x-user-id` обязателен. Клиент получает только свои заказы, менеджер и администратор — все.

## Примечания

- `.env` и `node_modules/` исключены через `.gitignore`; публикуйте только `.env.example`.
- В этом учебном API `x-user-id` — упрощённая идентификация для практики, а не полноценная безопасная авторизация.
- Модели синхронизируются при запуске seed; обычный запуск сервера предполагает, что seed уже выполнен.
