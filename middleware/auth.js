const { User } = require('../models');

async function requireUser(req, res, next) {
  try {
    const userId = req.header('x-user-id');
    if (!userId) return res.status(401).json({ message: 'Требуется заголовок x-user-id' });
    const user = await User.findByPk(userId);
    if (!user) return res.status(401).json({ message: 'Пользователь не найден' });
    req.user = user;
    next();
  } catch (error) {
    res.status(500).json({ message: 'Ошибка авторизации', error: error.message });
  }
}

function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Действие доступно только Администратору' });
  }
  next();
}

module.exports = { requireUser, requireAdmin };
