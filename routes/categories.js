const express = require('express');
const router = express.Router();
const { Category } = require('../models');

router.get('/', async (_req, res) => {
  try {
    const categories = await Category.findAll({ order: [['id', 'ASC']] });
    res.json(categories);
  } catch (error) {
    res.status(500).json({ message: 'Не удалось получить категории', error: error.message });
  }
});

module.exports = router;
