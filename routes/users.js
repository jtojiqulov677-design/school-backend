const express = require('express');
const bcrypt = require('bcryptjs');
const { OAuth2Client } = require('google-auth-library');
const db = require('../db');
const { generateToken, auth, requireRole } = require('../auth');
const router = express.Router();

// Google OAuth client — WEB_CLIENT_ID qo'yiladi
const GOOGLE_WEB_CLIENT_ID = process.env.GOOGLE_WEB_CLIENT_ID || 'YOUR_WEB_CLIENT_ID.apps.googleusercontent.com';
const googleClient = new OAuth2Client(GOOGLE_WEB_CLIENT_ID);

// === ODDIY LOGIN (login + parol) ===
router.post('/login', (req, res) => {
  const { login, password } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE login = ?').get(login);
  if (!user) return res.status(401).json({ error: 'Login yoki parol xato' });

  if (!bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Login yoki parol xato' });
  }

  const token = generateToken(user);
  res.json({ token, user: { id: user.id, name: user.name, role: user.role } });
});

// === GOOGLE BILAN KIRISH ===
router.post('/google-login', async (req, res) => {
  const { id_token } = req.body;
  if (!id_token) return res.status(400).json({ error: 'id_token kerak' });

  try {
    // Google tokenni tekshirish
    const ticket = await googleClient.verifyIdToken({
      idToken: id_token,
      audience: GOOGLE_WEB_CLIENT_ID
    });
    const payload = ticket.getPayload();
    const email = payload.email;
    const name = payload.name || email.split('@')[0];

    // Bazada bor-yo'qligini tekshirish (email = login)
    let user = db.prepare('SELECT * FROM users WHERE login = ?').get(email);

    if (!user) {
      // Yangi foydalanuvchi yaratish (default rol: teacher)
      const hash = bcrypt.hashSync(Math.random().toString(36), 10);
      const result = db.prepare(
        'INSERT INTO users (name, login, password_hash, role) VALUES (?,?,?,?)'
      ).run(name, email, hash, 'teacher');
      user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
    }

    const token = generateToken(user);
    res.json({ token, user: { id: user.id, name: user.name, role: user.role } });
  } catch (e) {
    console.error('Google login xatolik:', e.message);
    res.status(401).json({ error: 'Google token noto\'g\'ri' });
  }
});

// === FOYDALANUVCHI QO'SHISH (faqat admin) ===
router.post('/register', auth, requireRole('admin'), (req, res) => {
  const { name, login, password, role, phone } = req.body;
  if (!name || !login || !password || !role) {
    return res.status(400).json({ error: 'Barcha maydonlar kerak' });
  }

  const hash = bcrypt.hashSync(password, 10);
  try {
    const result = db.prepare(
      'INSERT INTO users (name, login, password_hash, role, phone) VALUES (?,?,?,?,?)'
    ).run(name, login, hash, role, phone || null);
    const user = db.prepare('SELECT id, name, login, role, phone FROM users WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(user);
  } catch (e) {
    res.status(400).json({ error: 'Bu login allaqachon mavjud' });
  }
});

// === BARCHA FOYDALANUVCHILAR (admin) ===
router.get('/users', auth, requireRole('admin'), (req, res) => {
  const { role } = req.query;
  let users;
  if (role) {
    users = db.prepare('SELECT id, name, login, role, phone FROM users WHERE role = ?').all(role);
  } else {
    users = db.prepare('SELECT id, name, login, role, phone FROM users').all();
  }
  res.json(users);
});

// === JORIY FOYDALANUVCHI ===
router.get('/me', auth, (req, res) => {
  const user = db.prepare('SELECT id, name, login, role, phone FROM users WHERE id = ?').get(req.user.id);
  res.json(user);
});

module.exports = router;
