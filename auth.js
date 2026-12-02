const jwt = require('jsonwebtoken');
const SECRET = 'school-app-secret-key-2024';

// Token yaratish
function generateToken(user) {
  return jwt.sign(
    { id: user.id, role: user.role, name: user.name },
    SECRET,
    { expiresIn: '7d' }
  );
}

// Token tekshirish middleware
function auth(req, res, next) {
  const header = req.headers.authorization;
  if (!header) return res.status(401).json({ error: 'Token kerak' });

  const token = header.replace('Bearer ', '');
  try {
    req.user = jwt.verify(token, SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Noto\'g\'ri token' });
  }
}

// Faqat ma'lum rollar uchun
function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Ruxsat yo\'q' });
    }
    next();
  };
}

module.exports = { generateToken, auth, requireRole, SECRET };
