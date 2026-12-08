require('dotenv').config();
const mockData = require('./data/mockData.json');
const { sequelize, Category, User, Product, Order } = require('./models');

const data = mockData.variantA;

async function seed() {
  try {
    await sequelize.authenticate();
    await sequelize.sync({ force: true });

    for (const category of data.categories) {
      await Category.create({ id: category.id, name: category.name });
    }
    for (const user of data.users) {
      await User.create({ id: user.id, login: user.login, fullName: user.full_name, role: user.role_code });
    }
    for (const item of data.products) {
      const variants = Array.isArray(item.variants) ? item.variants : [];
      const stock = variants.reduce((sum, variant) => sum + Number(variant.quantity || 0), 0);
      await Product.create({
        id: item.id,
        name: item.name,
        description: item.description || '',
        price: item.base_price,
        stock,
        image: item.image || null,
        manufacturerName: item.manufacturer_name || null,
        composition: item.composition || null,
        variants,
        categoryId: item.category_id
      });
    }

    // В исходном mockData заказ содержит несколько позиций. В этой схеме каждая позиция — отдельная запись Order.
    for (const sourceOrder of data.orders) {
      for (const item of sourceOrder.items || []) {
        const product = data.products.find(p => p.id === item.product_id);
        const sourceVariant = product?.variants?.find(v => v.id === item.variant_id);
        await Order.create({
          id: item.id,
          userId: sourceOrder.user_id,
          productId: item.product_id,
          quantity: item.quantity,
          unitPrice: item.unit_price,
          totalPrice: Number((Number(item.unit_price) * Number(item.quantity)).toFixed(2)),
          status: 'completed',
          variantId: item.variant_id || null,
          variantAllocations: item.variant_id ? [{ variantId: item.variant_id, quantity: item.quantity }] : [],
          size: item.size || sourceVariant?.size || null,
          createdAt: new Date(`${sourceOrder.order_date}T12:00:00.000Z`)
        });
      }
    }

    // Сброс последовательностей после вставки исходных идентификаторов.
    for (const table of ['Categories', 'Users', 'Products', 'Orders']) {
      await sequelize.query(`SELECT setval(pg_get_serial_sequence('"${table}"', 'id'), COALESCE((SELECT MAX(id) FROM "${table}"), 1))`);
    }
    console.log('Seed завершён: вариант А загружен в PostgreSQL.');
  } catch (error) {
    console.error('Ошибка seed:', error);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

seed();
