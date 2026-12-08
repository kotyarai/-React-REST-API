const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Order = sequelize.define('Order', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  userId: { type: DataTypes.INTEGER, allowNull: false, field: 'user_id' },
  productId: { type: DataTypes.INTEGER, allowNull: false, field: 'product_id' },
  quantity: { type: DataTypes.INTEGER, allowNull: false, validate: { min: 1, isInt: true } },
  totalPrice: { type: DataTypes.DECIMAL(12, 2), allowNull: false, field: 'total_price', validate: { min: 0 } },
  status: { type: DataTypes.ENUM('new', 'completed', 'cancelled'), allowNull: false, defaultValue: 'new' },
  variantId: { type: DataTypes.INTEGER, allowNull: true, field: 'variant_id' },
  variantAllocations: { type: DataTypes.JSONB, allowNull: false, defaultValue: [], field: 'variant_allocations' },
  size: { type: DataTypes.STRING(80), allowNull: true },
  unitPrice: { type: DataTypes.DECIMAL(12, 2), allowNull: false, field: 'unit_price' }
}, { updatedAt: false });

module.exports = Order;
