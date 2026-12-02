const express = require('express');
const db = require('../db');
const { auth, requireRole } = require('../auth');
const router = express.Router();

// === DAVOMAT QO'SHISH / YANGILASH ===
router.post('/attendance', auth, requireRole('admin', 'teacher'), (req, res) => {
  const { student_id, date, status } = req.body;
  if (!student_id || !date || !status) {
    return res.status(400).json({ error: 'student_id, date, status kerak' });
  }
  try {
    db.prepare(`
      INSERT INTO attendance (student_id, date, status, marked_by) VALUES (?,?,?,?)
      ON CONFLICT(student_id, date) DO UPDATE SET status=excluded.status, marked_by=excluded.marked_by
    `).run(student_id, date, status, req.user.id);
    res.json({ ok: true });
  } catch (e) { res.status(400).json({ error: e.message }); }
});

// Bir sinf uchun bir kunlik davomat
router.get('/attendance', auth, (req, res) => {
  const { class_id, date } = req.query;
  if (!class_id || !date) return res.status(400).json({ error: 'class_id va date kerak' });

  const rows = db.prepare(`
    SELECT s.id as student_id, u.name as student_name,
           COALESCE(a.status, 'unmarked') as status
    FROM students s
    JOIN users u ON u.id = s.user_id
    LEFT JOIN attendance a ON a.student_id = s.id AND a.date = ?
    WHERE s.class_id = ?
    ORDER BY u.name
  `).all(date, class_id);
  res.json(rows);
});

// === BAHO QO'SHISH ===
router.post('/grades', auth, requireRole('admin', 'teacher'), (req, res) => {
  const { student_id, subject_id, grade, type, date } = req.body;
  if (!student_id || !subject_id || !grade || !type || !date) {
    return res.status(400).json({ error: 'Barcha maydonlar kerak' });
  }
  try {
    const r = db.prepare(
      'INSERT INTO grades (student_id, subject_id, grade, type, date, teacher_id) VALUES (?,?,?,?,?,?)'
    ).run(student_id, subject_id, grade, type, date, req.user.id);
    res.status(201).json({ id: r.lastInsertRowid });
  } catch (e) { res.status(400).json({ error: e.message }); }
});

// O'quvchining baholari
router.get('/grades', auth, (req, res) => {
  const { student_id, subject_id, class_id, date_from, date_to } = req.query;

  let sql = `
    SELECT g.id, g.student_id, u.name as student_name, g.subject_id,
           sub.name as subject_name, g.grade, g.type, g.date,
           t.name as teacher_name
    FROM grades g
    JOIN students s ON s.id = g.student_id
    JOIN users u ON u.id = s.user_id
    JOIN subjects sub ON sub.id = g.subject_id
    JOIN users t ON t.id = g.teacher_id
    WHERE 1=1
  `;
  const params = [];

  if (student_id) { sql += ' AND g.student_id = ?'; params.push(student_id); }
  if (subject_id) { sql += ' AND g.subject_id = ?'; params.push(subject_id); }
  if (class_id) { sql += ' AND s.class_id = ?'; params.push(class_id); }
  if (date_from) { sql += ' AND g.date >= ?'; params.push(date_from); }
  if (date_to) { sql += ' AND g.date <= ?'; params.push(date_to); }

  sql += ' ORDER BY g.date DESC';
  res.json(db.prepare(sql).all(...params));
});

// === XULQ BALI ===
router.post('/behavior', auth, requireRole('admin', 'teacher'), (req, res) => {
  const { student_id, points, reason, date } = req.body;
  if (!student_id || points === undefined || !reason || !date) {
    return res.status(400).json({ error: 'Barcha maydonlar kerak' });
  }
  try {
    const r = db.prepare(
      'INSERT INTO behavior (student_id, points, reason, date, given_by) VALUES (?,?,?,?,?)'
    ).run(student_id, points, reason, date, req.user.id);
    res.status(201).json({ id: r.lastInsertRowid });
  } catch (e) { res.status(400).json({ error: e.message }); }
});

router.get('/behavior', auth, (req, res) => {
  const { student_id, class_id, date_from, date_to } = req.query;
  let sql = `
    SELECT b.id, b.student_id, u.name as student_name, b.points, b.reason, b.date,
           t.name as given_by_name
    FROM behavior b
    JOIN students s ON s.id = b.student_id
    JOIN users u ON u.id = s.user_id
    JOIN users t ON t.id = b.given_by
    WHERE 1=1
  `;
  const params = [];
  if (student_id) { sql += ' AND b.student_id = ?'; params.push(student_id); }
  if (class_id) { sql += ' AND s.class_id = ?'; params.push(class_id); }
  if (date_from) { sql += ' AND b.date >= ?'; params.push(date_from); }
  if (date_to) { sql += ' AND b.date <= ?'; params.push(date_to); }

  sql += ' ORDER BY b.date DESC';
  res.json(db.prepare(sql).all(...params));
});

module.exports = router;
