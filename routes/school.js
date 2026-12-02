const express = require('express');
const db = require('../db');
const { auth, requireRole } = require('../auth');
const router = express.Router();

// === SINFLAR ===
router.get('/classes', auth, (req, res) => {
  res.json(db.prepare('SELECT * FROM classes ORDER BY name').all());
});

router.post('/classes', auth, requireRole('admin'), (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: 'Sinf nomi kerak' });
  try {
    const r = db.prepare('INSERT INTO classes (name) VALUES (?)').run(name);
    res.status(201).json({ id: r.lastInsertRowid, name });
  } catch { res.status(400).json({ error: 'Bu sinf mavjud' }); }
});

// === FANLAR ===
router.get('/subjects', auth, (req, res) => {
  res.json(db.prepare('SELECT * FROM subjects ORDER BY name').all());
});

router.post('/subjects', auth, requireRole('admin'), (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: 'Fan nomi kerak' });
  try {
    const r = db.prepare('INSERT INTO subjects (name) VALUES (?)').run(name);
    res.status(201).json({ id: r.lastInsertRowid, name });
  } catch { res.status(400).json({ error: 'Bu fan mavjud' }); }
});

// === SINF-FAN-USTOZ BOG'LANISHI ===
router.get('/class-subjects', auth, (req, res) => {
  const rows = db.prepare(`
    SELECT cs.id, c.name as class_name, s.name as subject_name, u.name as teacher_name,
           cs.class_id, cs.subject_id, cs.teacher_id
    FROM class_subjects cs
    JOIN classes c ON c.id = cs.class_id
    JOIN subjects s ON s.id = cs.subject_id
    JOIN users u ON u.id = cs.teacher_id
    ORDER BY c.name, s.name
  `).all();
  res.json(rows);
});

router.post('/class-subjects', auth, requireRole('admin'), (req, res) => {
  const { class_id, subject_id, teacher_id } = req.body;
  try {
    const r = db.prepare(
      'INSERT INTO class_subjects (class_id, subject_id, teacher_id) VALUES (?,?,?)'
    ).run(class_id, subject_id, teacher_id);
    res.status(201).json({ id: r.lastInsertRowid, class_id, subject_id, teacher_id });
  } catch { res.status(400).json({ error: 'Bog\'lanish xatosi' }); }
});

// === O'QUVCHILAR ===
router.get('/students', auth, (req, res) => {
  const { class_id } = req.query;
  let sql = `
    SELECT s.id, u.name, s.class_id, c.name as class_name, s.parent_id, s.user_id
    FROM students s
    JOIN users u ON u.id = s.user_id
    JOIN classes c ON c.id = s.class_id
  `;
  if (class_id) {
    sql += ' WHERE s.class_id = ? ORDER BY u.name';
    res.json(db.prepare(sql).all(class_id));
  } else {
    sql += ' ORDER BY c.name, u.name';
    res.json(db.prepare(sql).all());
  }
});

router.post('/students', auth, requireRole('admin'), (req, res) => {
  const { user_id, class_id, parent_id } = req.body;
  try {
    const r = db.prepare(
      'INSERT INTO students (user_id, class_id, parent_id) VALUES (?,?,?)'
    ).run(user_id, class_id, parent_id || null);
    res.status(201).json({ id: r.lastInsertRowid, user_id, class_id, parent_id });
  } catch (e) { res.status(400).json({ error: e.message }); }
});

module.exports = router;
