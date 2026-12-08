const express = require('express');
const { Op } = require('sequelize');
const router = express.Router();
const { Product, Category, Order } = require('../models');

function previousMonthRange() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const end = new Date(now.getFullYear(), now.getMonth(), 1);
  return { start, end };
}

async function addDiscount(product) {
  const { start, end } = previousMonthRange();
  const hasRecentOrders = await Order.count({
    where: {
      productId: product.id,
      status: { [Op.ne]: 'cancelled' },
      createdAt: { [Op.gte]: start, [Op.lt]: end }
    }
  });
  const discountPercent = hasRecentOrders ? 0 : 25;
  const price = Number(product.price);
  return { ...product.toJSON(), discountPercent, finalPrice: Number((price * (1 - discountPercent / 100)).toFixed(2)) };
}

router.get('/', async (req, res) => {
  try {
    const { search, categoryId, sort } = req.query;
    const where = {};
    if (categoryId) where.categoryId = Number(categoryId);
    if (search && String(search).trim()) {
      const term = `%${String(search).trim()}%`;
      where[Op.or] = [{ name: { [Op.iLike]: term } }, { description: { [Op.iLike]: term } }];
    }
    const order = sort === 'price_asc' ? [['price', 'ASC']] : sort === 'price_desc' ? [['price', 'DESC']] : [['id', 'ASC']];
    const products = await Product.findAll({ where, include: [{ model: Category, as: 'category' }], order });
    const result = await Promise.all(products.map(addDiscount));
    res.json(result);
  } catch (error) {
    res.status(500).json({ message: 'Не удалось получить товары', error: error.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const product = await Product.findByPk(req.params.id, { include: [{ model: Category, as: 'category' }] });
    if (!product) return res.status(404).json({ message: 'Товар не найден' });
    res.json(await addDiscount(product));
  } catch (error) {
    res.status(500).json({ message: 'Не удалось получить товар', error: error.message });
  }
});

module.exports = router;
