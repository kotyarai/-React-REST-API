const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Product = sequelize.define('Product', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  name: { type: DataTypes.STRING(200), allowNull: false },
  description: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
  price: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0, validate: { min: 0 } },
  stock: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0, validate: { min: 0, isInt: true } },
  image: { type: DataTypes.STRING(500), allowNull: true },
  manufacturerName: { type: DataTypes.STRING(160), allowNull: true, field: 'manufacturer_name' },
  composition: { type: DataTypes.TEXT, allowNull: true },
  variants: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
  categoryId: { type: DataTypes.INTEGER, allowNull: false, field: 'category_id' }
});

module.exports = Product;
