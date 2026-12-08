const express = require('express');
const { Op } = require('sequelize');
const router = express.Router();
const { sequelize, Order, Product, User, Category } = require('../models');
const { requireUser, requireAdmin } = require('../middleware/auth');

router.use(requireUser);

router.get('/', async (req, res) => {
  try {
    const where = req.user.role === 'client' ? { userId: req.user.id } : {};
    const orders = await Order.findAll({
      where,
      include: [
        { model: Product, as: 'product', include: [{ model: Category, as: 'category' }] },
        { model: User, as: 'user', attributes: ['id', 'login', 'fullName', 'role'] }
      ],
      order: [['createdAt', 'DESC']]
    });
    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: 'Не удалось получить заказы', error: error.message });
  }
});

router.post('/', async (req, res) => {
  const quantity = Number(req.body.quantity);
  const productId = Number(req.body.productId);
  const requestedVariantId = req.body.variantId == null ? null : Number(req.body.variantId);
  if (!Number.isInteger(quantity) || quantity < 1) return res.status(400).json({ message: 'Количество должно быть целым числом не меньше 1' });
  if (!Number.isInteger(productId) || productId < 1) return res.status(400).json({ message: 'Укажите корректный productId' });

  try {
    const created = await sequelize.transaction(async (transaction) => {
      const product = await Product.findByPk(productId, { transaction, lock: transaction.LOCK.UPDATE });
      if (!product) {
        const error = new Error('Товар не найден'); error.status = 404; throw error;
      }
      if (product.stock < quantity) {
        const error = new Error(`Недостаточно остатка. Доступно: ${product.stock}`); error.status = 400; throw error;
      }

      const variants = Array.isArray(product.variants) ? product.variants.map(v => ({ ...v })) : [];
      let chosen = null;
      const variantAllocations = [];
      if (requestedVariantId !== null) {
        chosen = variants.find(v => Number(v.id) === requestedVariantId);
        if (!chosen || Number(chosen.quantity) < quantity) {
          const error = new Error('Выбранный размер отсутствует или его остатка недостаточно'); error.status = 400; throw error;
        }
        chosen.quantity = Number(chosen.quantity) - quantity;
        variantAllocations.push({ variantId: chosen.id, quantity });
      } else {
        chosen = variants.find(v => Number(v.quantity) >= quantity);
        if (chosen) {
          chosen.quantity = Number(chosen.quantity) - quantity;
          variantAllocations.push({ variantId: chosen.id, quantity });
        } else {
          let remaining = quantity;
          for (const variant of variants) {
            const take = Math.min(Number(variant.quantity), remaining);
            if (take > 0) {
              variant.quantity = Number(variant.quantity) - take;
              variantAllocations.push({ variantId: variant.id, quantity: take });
              remaining -= take;
            }
            if (remaining === 0) break;
          }
        }
      }
      const now = new Date();
      const previousMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const hasRecentOrders = await Order.count({
        where: {
          productId,
          status: { [Op.ne]: 'cancelled' },
          createdAt: { [Op.gte]: previousMonth, [Op.lt]: currentMonthStart }
        },
        transaction
      });
      const discountPercent = hasRecentOrders ? 0 : 25;
      const unitPrice = Number((Number(product.price) * (1 - discountPercent / 100)).toFixed(2));
      await product.update({ stock: product.stock - quantity, variants }, { transaction });
      return Order.create({
        userId: req.user.id,
        productId,
        quantity,
        unitPrice,
        totalPrice: Number((unitPrice * quantity).toFixed(2)),
        status: 'new',
        variantId: chosen ? chosen.id : null,
        variantAllocations,
        size: chosen ? (chosen.size || chosen.name || null) : null
      }, { transaction });
    });
    const order = await Order.findByPk(created.id, { include: [{ model: Product, as: 'product' }, { model: User, as: 'user', attributes: ['id', 'login', 'fullName', 'role'] }] });
    res.status(201).json(order);
  } catch (error) {
    res.status(error.status || 500).json({ message: error.message || 'Не удалось создать заказ' });
  }
});

router.patch('/:id', async (req, res) => {
  const { status } = req.body;
  if (!['completed', 'cancelled'].includes(status)) return res.status(400).json({ message: 'Допустимые действия: completed или cancelled' });
  if (status === 'completed' && !['manager', 'admin'].includes(req.user.role)) {
    return res.status(403).json({ message: 'Завершать заказы могут только Менеджер и Администратор' });
  }
  try {
    const updated = await sequelize.transaction(async (transaction) => {
      const order = await Order.findByPk(req.params.id, { transaction, lock: transaction.LOCK.UPDATE });
      if (!order) { const error = new Error('Заказ не найден'); error.status = 404; throw error; }
      if (req.user.role === 'client' && order.userId !== req.user.id) { const error = new Error('Нет доступа к этому заказу'); error.status = 403; throw error; }
      if (order.status === 'cancelled') { const error = new Error('Заказ уже отменён; повторный возврат запрещён'); error.status = 400; throw error; }
      if (order.status === 'completed' && status === 'cancelled') { const error = new Error('Выполненный заказ нельзя отменить'); error.status = 400; throw error; }
      if (status === 'cancelled') {
        const product = await Product.findByPk(order.productId, { transaction, lock: transaction.LOCK.UPDATE });
        if (product) {
          const variants = Array.isArray(product.variants) ? product.variants.map(v => ({ ...v })) : [];
          const allocations = Array.isArray(order.variantAllocations) && order.variantAllocations.length
            ? order.variantAllocations
            : (order.variantId !== null ? [{ variantId: order.variantId, quantity: order.quantity }] : []);
          for (const allocation of allocations) {
            const variant = variants.find(v => Number(v.id) === Number(allocation.variantId));
            if (variant) variant.quantity = Number(variant.quantity) + Number(allocation.quantity);
          }
          await product.update({ stock: product.stock + order.quantity, variants }, { transaction });
        }
      }
      await order.update({ status }, { transaction });
      return order;
    });
    res.json(updated);
  } catch (error) {
    res.status(error.status || 500).json({ message: error.message || 'Не удалось обновить заказ' });
  }
});

router.delete('/:id', requireAdmin, async (req, res) => {
  try {
    const order = await Order.findByPk(req.params.id);
    if (!order) return res.status(404).json({ message: 'Заказ не найден' });
    await order.destroy();
    res.json({ message: 'Заказ удалён', id: Number(req.params.id) });
  } catch (error) {
    res.status(500).json({ message: 'Не удалось удалить заказ', error: error.message });
  }
});

module.exports = router;
