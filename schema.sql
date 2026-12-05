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
