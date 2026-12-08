const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const User = sequelize.define('User', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  login: { type: DataTypes.STRING(80), allowNull: false, unique: true },
  fullName: { type: DataTypes.STRING(200), allowNull: false, field: 'full_name' },
  role: { type: DataTypes.ENUM('client', 'manager', 'admin'), allowNull: false }
});

module.exports = User;
