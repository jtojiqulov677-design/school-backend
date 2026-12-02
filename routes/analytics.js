const express = require('express');
const db = require('../db');
const { auth } = require('../auth');
const router = express.Router();

// === O'QUVCHI KESIMIDA ===
router.get('/student/:student_id', auth, (req, res) => {
  const { student_id } = req.params;
  const { date_from, date_to } = req.query;

  // O'rtacha baho (fanlari bo'yicha)
  let gradesSql = `
    SELECT sub.name as subject_name, ROUND(AVG(g.grade), 2) as avg_grade, COUNT(*) as count
    FROM grades g
    JOIN subjects sub ON sub.id = g.subject_id
    WHERE g.student_id = ?
  `;
  const gParams = [student_id];
  if (date_from) { gradesSql += ' AND g.date >= ?'; gParams.push(date_from); }
  if (date_to) { gradesSql += ' AND g.date <= ?'; gParams.push(date_to); }
  gradesSql += ' GROUP BY g.subject_id';

  // Davomat statistikasi
  let attSql = `
    SELECT status, COUNT(*) as count
    FROM attendance WHERE student_id = ?
  `;
  const aParams = [student_id];
  if (date_from) { attSql += ' AND date >= ?'; aParams.push(date_from); }
  if (date_to) { attSql += ' AND date <= ?'; aParams.push(date_to); }
  attSql += ' GROUP BY status';

  // Xulq bali
  let behSql = `
    SELECT SUM(points) as total_points, COUNT(*) as count
    FROM behavior WHERE student_id = ?
  `;
  const bParams = [student_id];
  if (date_from) { behSql += ' AND date >= ?'; bParams.push(date_from); }
  if (date_to) { behSql += ' AND date <= ?'; bParams.push(date_to); }

  res.json({
    grades_by_subject: db.prepare(gradesSql).all(...gParams),
    attendance: db.prepare(attSql).all(...aParams),
    behavior: db.prepare(behSql).get(...bParams)
  });
});

// === SINF KESIMIDA ===
router.get('/class/:class_id', auth, (req, res) => {
  const { class_id } = req.params;
  const { date_from, date_to } = req.query;

  let dateCond = '';
  const dateParams = [];
  if (date_from) { dateCond += ' AND g.date >= ?'; dateParams.push(date_from); }
  if (date_to) { dateCond += ' AND g.date <= ?'; dateParams.push(date_to); }

  // Har bir o'quvchining o'rtacha bahosi
  const students = db.prepare(`
    SELECT s.id as student_id, u.name as student_name,
           ROUND(AVG(g.grade), 2) as avg_grade
    FROM students s
    JOIN users u ON u.id = s.user_id
    LEFT JOIN grades g ON g.student_id = s.id ${dateCond.replace(/g\.date/g, 'g.date')}
    WHERE s.class_id = ?
    GROUP BY s.id ORDER BY u.name
  `).all(...dateParams, class_id);

  // Davomat foizi
  let attDateCond = dateCond.replace(/g\.date/g, 'a.date');
  const attStats = db.prepare(`
    SELECT s.id as student_id, u.name as student_name,
           COUNT(CASE WHEN a.status = 'present' THEN 1 END) as present,
           COUNT(CASE WHEN a.status IS NOT NULL THEN 1 END) as total
    FROM students s
    JOIN users u ON u.id = s.user_id
    LEFT JOIN attendance a ON a.student_id = s.id ${attDateCond}
    WHERE s.class_id = ?
    GROUP BY s.id ORDER BY u.name
  `).all(...dateParams, class_id);

  res.json({ students_grades: students, attendance_stats: attStats });
});

// === FAN KESIMIDA ===
router.get('/subject/:subject_id', auth, (req, res) => {
  const { subject_id } = req.params;
  const { class_id, date_from, date_to } = req.query;

  let sql = `
    SELECT s.id as student_id, u.name as student_name, c.name as class_name,
           ROUND(AVG(g.grade), 2) as avg_grade, COUNT(g.id) as grade_count
    FROM grades g
    JOIN students s ON s.id = g.student_id
    JOIN users u ON u.id = s.user_id
    JOIN classes c ON c.id = s.class_id
    WHERE g.subject_id = ?
  `;
  const params = [subject_id];
  if (class_id) { sql += ' AND s.class_id = ?'; params.push(class_id); }
  if (date_from) { sql += ' AND g.date >= ?'; params.push(date_from); }
  if (date_to) { sql += ' AND g.date <= ?'; params.push(date_to); }
  sql += ' GROUP BY s.id ORDER BY u.name';

  res.json(db.prepare(sql).all(...params));
});

// === USTOZ KESIMIDA ===
router.get('/teacher/:teacher_id', auth, (req, res) => {
  const { teacher_id } = req.params;
  const { date_from, date_to } = req.query;

  // Ustoz qo'ygan baholar statistikasi
  let sql = `
    SELECT sub.name as subject_name, c.name as class_name,
           ROUND(AVG(g.grade), 2) as avg_grade, COUNT(g.id) as grade_count
    FROM grades g
    JOIN students s ON s.id = g.student_id
    JOIN classes c ON c.id = s.class_id
    JOIN subjects sub ON sub.id = g.subject_id
    WHERE g.teacher_id = ?
  `;
  const params = [teacher_id];
  if (date_from) { sql += ' AND g.date >= ?'; params.push(date_from); }
  if (date_to) { sql += ' AND g.date <= ?'; params.push(date_to); }
  sql += ' GROUP BY g.subject_id, s.class_id ORDER BY c.name, sub.name';

  res.json(db.prepare(sql).all(...params));
});

// === UMUMIY STATISTIKA (admin uchun) ===
router.get('/overview', auth, (req, res) => {
  const totalStudents = db.prepare('SELECT COUNT(*) as c FROM students').get().c;
  const totalTeachers = db.prepare("SELECT COUNT(*) as c FROM users WHERE role='teacher'").get().c;
  const totalClasses = db.prepare('SELECT COUNT(*) as c FROM classes').get().c;
  const avgGrade = db.prepare('SELECT ROUND(AVG(grade),2) as avg FROM grades').get().avg;
  const todayDate = new Date().toISOString().split('T')[0];
  const todayPresent = db.prepare(
    "SELECT COUNT(*) as c FROM attendance WHERE date=? AND status='present'"
  ).get(todayDate).c;
  const todayTotal = db.prepare(
    'SELECT COUNT(*) as c FROM attendance WHERE date=?'
  ).get(todayDate).c;

  res.json({
    total_students: totalStudents,
    total_teachers: totalTeachers,
    total_classes: totalClasses,
    avg_grade: avgGrade,
    today_attendance: { present: todayPresent, total: todayTotal }
  });
});

module.exports = router;
