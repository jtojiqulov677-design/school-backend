const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

// Marshrut (route) fayllarini ulash
app.use('/api', require('./routes/users'));
app.use('/api', require('./routes/school'));
app.use('/api', require('./routes/records'));
app.use('/api/analytics', require('./routes/analytics'));

// Health check
app.get('/', (req, res) => {
  res.json({ status: 'ok', message: 'Maktab Boshqaruv Tizimi API' });
});

// === BOSHLANG'ICH MA'LUMOTLAR ===
function seed() {
  const adminExists = db.prepare("SELECT id FROM users WHERE login='admin'").get();
  if (adminExists) return;

  console.log('📦 Boshlang\'ich ma\'lumotlar kiritilmoqda...');

  // Admin
  const adminHash = bcrypt.hashSync('admin123', 10);
  db.prepare("INSERT INTO users (name, login, password_hash, role, phone) VALUES (?,?,?,?,?)")
    .run('Administrator', 'admin', adminHash, 'admin', '+998901234567');

  // Ustozlar
  const teacherHash = bcrypt.hashSync('teacher123', 10);
  const t1 = db.prepare("INSERT INTO users (name, login, password_hash, role, phone) VALUES (?,?,?,?,?)")
    .run('Karimov Alisher', 'alisher', teacherHash, 'teacher', '+998901111111');
  const t2 = db.prepare("INSERT INTO users (name, login, password_hash, role, phone) VALUES (?,?,?,?,?)")
    .run('Rahimova Nilufar', 'nilufar', teacherHash, 'teacher', '+998902222222');

  // Sinflar
  db.prepare("INSERT INTO classes (name) VALUES (?)").run('5-A');
  db.prepare("INSERT INTO classes (name) VALUES (?)").run('5-B');
  db.prepare("INSERT INTO classes (name) VALUES (?)").run('6-A');

  // Fanlar
  db.prepare("INSERT INTO subjects (name) VALUES (?)").run('Matematika');
  db.prepare("INSERT INTO subjects (name) VALUES (?)").run('Ona tili');
  db.prepare("INSERT INTO subjects (name) VALUES (?)").run('Ingliz tili');
  db.prepare("INSERT INTO subjects (name) VALUES (?)").run('Tabiatshunoslik');

  // Sinf-Fan-Ustoz bog'lanishi
  db.prepare("INSERT INTO class_subjects (class_id, subject_id, teacher_id) VALUES (?,?,?)").run(1, 1, t1.lastInsertRowid);
  db.prepare("INSERT INTO class_subjects (class_id, subject_id, teacher_id) VALUES (?,?,?)").run(1, 2, t2.lastInsertRowid);
  db.prepare("INSERT INTO class_subjects (class_id, subject_id, teacher_id) VALUES (?,?,?)").run(2, 1, t1.lastInsertRowid);

  // Ota-onalar
  const parentHash = bcrypt.hashSync('parent123', 10);
  const p1 = db.prepare("INSERT INTO users (name, login, password_hash, role, phone) VALUES (?,?,?,?,?)")
    .run('Toshmatov Jamshid', 'jamshid_ota', parentHash, 'parent', '+998903333333');

  // O'quvchilar
  const studentHash = bcrypt.hashSync('student123', 10);
  const s1u = db.prepare("INSERT INTO users (name, login, password_hash, role) VALUES (?,?,?,?)")
    .run('Toshmatov Sardor', 'sardor', studentHash, 'student');
  const s2u = db.prepare("INSERT INTO users (name, login, password_hash, role) VALUES (?,?,?,?)")
    .run('Ergasheva Madina', 'madina', studentHash, 'student');
  const s3u = db.prepare("INSERT INTO users (name, login, password_hash, role) VALUES (?,?,?,?)")
    .run('Xolmatov Bobur', 'bobur', studentHash, 'student');
  const s4u = db.prepare("INSERT INTO users (name, login, password_hash, role) VALUES (?,?,?,?)")
    .run('Karimova Zulfiya', 'zulfiya', studentHash, 'student');

  db.prepare("INSERT INTO students (user_id, class_id, parent_id) VALUES (?,?,?)").run(s1u.lastInsertRowid, 1, p1.lastInsertRowid);
  db.prepare("INSERT INTO students (user_id, class_id) VALUES (?,?)").run(s2u.lastInsertRowid, 1);
  db.prepare("INSERT INTO students (user_id, class_id) VALUES (?,?)").run(s3u.lastInsertRowid, 2);
  db.prepare("INSERT INTO students (user_id, class_id) VALUES (?,?)").run(s4u.lastInsertRowid, 2);

  // Namunali baholar
  const today = new Date().toISOString().split('T')[0];
  const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
  const tid1 = t1.lastInsertRowid;
  const tid2 = t2.lastInsertRowid;

  db.prepare("INSERT INTO grades (student_id, subject_id, grade, type, date, teacher_id) VALUES (?,?,?,?,?,?)").run(1,1,5,'daily',today,tid1);
  db.prepare("INSERT INTO grades (student_id, subject_id, grade, type, date, teacher_id) VALUES (?,?,?,?,?,?)").run(1,1,4,'daily',yesterday,tid1);
  db.prepare("INSERT INTO grades (student_id, subject_id, grade, type, date, teacher_id) VALUES (?,?,?,?,?,?)").run(1,2,4,'daily',today,tid2);
  db.prepare("INSERT INTO grades (student_id, subject_id, grade, type, date, teacher_id) VALUES (?,?,?,?,?,?)").run(2,1,3,'daily',today,tid1);
  db.prepare("INSERT INTO grades (student_id, subject_id, grade, type, date, teacher_id) VALUES (?,?,?,?,?,?)").run(2,2,5,'daily',today,tid2);
  db.prepare("INSERT INTO grades (student_id, subject_id, grade, type, date, teacher_id) VALUES (?,?,?,?,?,?)").run(3,1,4,'daily',today,tid1);
  db.prepare("INSERT INTO grades (student_id, subject_id, grade, type, date, teacher_id) VALUES (?,?,?,?,?,?)").run(4,1,5,'daily',today,tid1);

  // Namunali davomat
  db.prepare("INSERT INTO attendance (student_id, date, status, marked_by) VALUES (?,?,?,?)").run(1, today, 'present', tid1);
  db.prepare("INSERT INTO attendance (student_id, date, status, marked_by) VALUES (?,?,?,?)").run(2, today, 'present', tid1);
  db.prepare("INSERT INTO attendance (student_id, date, status, marked_by) VALUES (?,?,?,?)").run(3, today, 'absent', tid1);
  db.prepare("INSERT INTO attendance (student_id, date, status, marked_by) VALUES (?,?,?,?)").run(4, today, 'late', tid1);

  // Namunali xulq
  db.prepare("INSERT INTO behavior (student_id, points, reason, date, given_by) VALUES (?,?,?,?,?)").run(1, 5, 'Darsda faol qatnashdi', today, tid1);
  db.prepare("INSERT INTO behavior (student_id, points, reason, date, given_by) VALUES (?,?,?,?,?)").run(3, -3, 'Darsga kecikdi', today, tid1);

  console.log('✅ Boshlang\'ich ma\'lumotlar kiritildi');
}

seed();

app.listen(PORT, '0.0.0.0', () => {
  console.log(`✅ Server ishga tushdi: http://0.0.0.0:${PORT}`);
});
