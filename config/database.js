const path = require('path');
require('dotenv').config({
  path: path.resolve(__dirname, '../.env'),
});

const { Sequelize } = require('sequelize');

console.log('DB_NAME:', process.env.DB_NAME);
console.log('DB_USER:', process.env.DB_USER);
console.log(
  'DB_PASSWORD:',
  typeof process.env.DB_PASSWORD
);

const sequelize = new Sequelize(
  process.env.DB_NAME,
  process.env.DB_USER,
  process.env.DB_PASSWORD,
  {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 5432,
    dialect: 'postgres',
  }
);

module.exports = sequelize;