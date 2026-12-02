const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, 'school.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// === JADVALLAR ===

db.exec(`
  -- Foydalanuvchilar
  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    name          TEXT NOT NULL,
    login         TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role          TEXT NOT NULL CHECK(role IN ('admin','teacher','parent','student')),
    phone         TEXT,
    created_at    TEXT DEFAULT (datetime('now'))
  );

  -- Sinflar
  CREATE TABLE IF NOT EXISTS classes (
    id   INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE
  );

  -- Fanlar
  CREATE TABLE IF NOT EXISTS subjects (
    id   INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE
  );

  -- Sinf-Fan-Ustoz bog'lanishi
  CREATE TABLE IF NOT EXISTS class_subjects (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    class_id   INTEGER NOT NULL REFERENCES classes(id),
    subject_id INTEGER NOT NULL REFERENCES subjects(id),
    teacher_id INTEGER NOT NULL REFERENCES users(id),
    UNIQUE(class_id, subject_id)
  );

  -- O'quvchilar
  CREATE TABLE IF NOT EXISTS students (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id   INTEGER NOT NULL UNIQUE REFERENCES users(id),
    class_id  INTEGER NOT NULL REFERENCES classes(id),
    parent_id INTEGER REFERENCES users(id)
  );

  -- Davomat
  CREATE TABLE IF NOT EXISTS attendance (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER NOT NULL REFERENCES students(id),
    date       TEXT NOT NULL,
    status     TEXT NOT NULL CHECK(status IN ('present','absent','late','excused')),
    marked_by  INTEGER NOT NULL REFERENCES users(id),
    created_at TEXT DEFAULT (datetime('now')),
    UNIQUE(student_id, date)
  );

  -- Baholar
  CREATE TABLE IF NOT EXISTS grades (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER NOT NULL REFERENCES students(id),
    subject_id INTEGER NOT NULL REFERENCES subjects(id),
    grade      INTEGER NOT NULL CHECK(grade BETWEEN 1 AND 5),
    type       TEXT NOT NULL CHECK(type IN ('daily','test','quarter','yearly')),
    date       TEXT NOT NULL,
    teacher_id INTEGER NOT NULL REFERENCES users(id),
    created_at TEXT DEFAULT (datetime('now'))
  );

  -- Xulq ballari
  CREATE TABLE IF NOT EXISTS behavior (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER NOT NULL REFERENCES students(id),
    points     INTEGER NOT NULL,
    reason     TEXT NOT NULL,
    date       TEXT NOT NULL,
    given_by   INTEGER NOT NULL REFERENCES users(id),
    created_at TEXT DEFAULT (datetime('now'))
  );
`);

module.exports = db;
