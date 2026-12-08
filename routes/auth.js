const express = require('express');
const router = express.Router();
const { User } = require('../models');

router.post('/login', async (req, res) => {
  try {
    const login = String(req.body.login || '').trim();
    if (!login) return res.status(400).json({ message: 'Укажите логин' });
    const user = await User.findOne({ where: { login } });
    if (!user) return res.status(404).json({ message: 'Пользователь не найден' });
    return res.json({ id: user.id, login: user.login, fullName: user.fullName, role: user.role });
  } catch (error) {
    return res.status(500).json({ message: 'Ошибка входа', error: error.message });
  }
});

module.exports = router;
