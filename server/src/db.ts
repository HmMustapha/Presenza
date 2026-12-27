import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

export type Db = DatabaseSync;

export const DB_PATH =
  process.env.PRESENZA_DB ?? fileURLToPath(new URL('../data/presenza.db', import.meta.url));

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY,
  role          TEXT NOT NULL CHECK (role IN ('student', 'professor', 'admin')),
  name          TEXT NOT NULL,
  matricule     TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  status        TEXT NOT NULL CHECK (status IN ('active', 'pending', 'disabled')),
  created_at    INTEGER NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS auth_tokens (
  token_hash TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS courses (
  id           INTEGER PRIMARY KEY,
  name         TEXT NOT NULL,
  join_code    TEXT NOT NULL UNIQUE,
  professor_id INTEGER NOT NULL REFERENCES users(id),
  created_at   INTEGER NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS enrollments (
  course_id   INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  student_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  enrolled_at INTEGER NOT NULL,
  PRIMARY KEY (course_id, student_id)
) STRICT;

-- A session is open until ends_at. Closing it early moves ends_at to now.
CREATE TABLE IF NOT EXISTS sessions (
  id         INTEGER PRIMARY KEY,
  course_id  INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  secret     TEXT NOT NULL,
  started_at INTEGER NOT NULL,
  ends_at    INTEGER NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS sessions_by_course ON sessions(course_id, started_at);

-- The primary key is what guarantees one attendance per student and session.
CREATE TABLE IF NOT EXISTS attendance (
  session_id INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  marked_at  INTEGER NOT NULL,
  method     TEXT NOT NULL CHECK (method IN ('qr', 'manual')),
  PRIMARY KEY (session_id, student_id)
) STRICT;
`;

export function openDb(path: string = DB_PATH): Db {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 3000;');
  db.exec(SCHEMA);
  return db;
}
