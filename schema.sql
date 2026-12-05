-- NOVA RAFT site storage (Cloudflare D1: novaraft-db)

CREATE TABLE IF NOT EXISTS students (
  code TEXT PRIMARY KEY,               -- Ahmad-27
  code_lower TEXT NOT NULL UNIQUE,     -- ahmad27 (so "ahmad 27" also works)
  first_name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS announcements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  body TEXT NOT NULL,
  created_by TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS materials (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  subject TEXT NOT NULL,               -- english, math, social, science, sol, workkeys
  level TEXT NOT NULL DEFAULT 'all',   -- newcomer, beginner, intermediate, advanced, all
  topic TEXT,                          -- for SOL and WorkKeys, e.g. "Biology", "Applied Math"
  kind TEXT NOT NULL DEFAULT 'resource', -- resource, lesson, followup
  lesson_id INTEGER,                   -- a follow-up points to its weekly lesson
  stars INTEGER NOT NULL DEFAULT 0,
  src TEXT NOT NULL,                   -- where the activity file lives
  created_by TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  active INTEGER NOT NULL DEFAULT 1
);

CREATE INDEX IF NOT EXISTS materials_subject ON materials (subject, active, created_at);

-- Weekly lessons. The packet is done in class; the site holds follow-ups.
CREATE TABLE IF NOT EXISTS lessons (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  subject TEXT NOT NULL DEFAULT 'english',
  class_date TEXT,                     -- YYYY-MM-DD
  due_date TEXT,                       -- YYYY-MM-DD
  note TEXT,
  created_by TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  active INTEGER NOT NULL DEFAULT 1
);
-- In materials: kind = 'resource' (from class), 'main' (must-do follow-up) or 'extra' (do more, earn more).

-- Work students turn in: answers from the Turn in button, or an uploaded photo/PDF.
CREATE TABLE IF NOT EXISTS submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_code TEXT NOT NULL,
  student_name TEXT NOT NULL,
  material_id INTEGER,
  lesson_id INTEGER,
  kind TEXT NOT NULL,                  -- 'answers' or 'upload'
  answers TEXT,                        -- what the student typed or chose
  file_key TEXT,                       -- where an upload is saved (FILES storage)
  file_name TEXT,
  file_type TEXT,
  note TEXT,
  stars INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL,                -- 'done', 'waiting' (upload not checked yet), 'checked'
  checked_by TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS submissions_student ON submissions (student_code, material_id);
CREATE INDEX IF NOT EXISTS submissions_status ON submissions (status, created_at);

-- Dastarkhan: channel messages and replies (parent_id points to the first message).
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  channel TEXT NOT NULL,               -- general, english, math, social, science, sol, workkeys, show
  parent_id INTEGER,                   -- empty for a new message; set for a reply
  author_role TEXT NOT NULL,           -- student, volunteer, leader
  author_code TEXT,                    -- star code (students only)
  author_name TEXT NOT NULL,
  body TEXT,
  file_key TEXT,                       -- photo, saved in FILES storage
  file_type TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  hidden INTEGER NOT NULL DEFAULT 0,   -- an adult hid it
  hidden_by TEXT
);
CREATE INDEX IF NOT EXISTS messages_channel ON messages (channel, parent_id, id);
CREATE INDEX IF NOT EXISTS messages_author ON messages (author_code, created_at);

-- Private messages between one student and the leaders.
CREATE TABLE IF NOT EXISTS private_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_code TEXT NOT NULL,
  student_name TEXT NOT NULL,
  from_role TEXT NOT NULL,             -- student or leader
  from_name TEXT NOT NULL,
  body TEXT,
  file_key TEXT,
  file_type TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  seen_by_student INTEGER NOT NULL DEFAULT 0,
  seen_by_leader INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS private_student ON private_messages (student_code, id);

-- Added for SOL training: activities with the same series name are folded together.
ALTER TABLE materials ADD COLUMN series TEXT;
