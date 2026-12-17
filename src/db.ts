import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import Database from 'better-sqlite3'

export type Db = Database.Database

const SCHEMA_V1 = `
CREATE TABLE dishes (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  ccal REAL,
  protein REAL,
  fat REAL,
  carbs REAL,
  category TEXT NOT NULL,
  notes TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK (length(name) BETWEEN 1 AND 200),
  CHECK (length(category) <= 500),
  CHECK (length(notes) <= 500),
  CHECK (ccal IS NULL OR ccal BETWEEN -100000 AND 100000),
  CHECK (protein IS NULL OR protein BETWEEN -100000 AND 100000),
  CHECK (fat IS NULL OR fat BETWEEN -100000 AND 100000),
  CHECK (carbs IS NULL OR carbs BETWEEN -100000 AND 100000)
);
`

export function openDatabase(filePath: string): Db {
  if (filePath !== ':memory:') {
    mkdirSync(dirname(filePath), { recursive: true })
  }

  const db = new Database(filePath)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  migrate(db)
  return db
}

function migrate(db: Db): void {
  if (db.pragma('user_version', { simple: true }) !== 0) return

  db.transaction(() => {
    db.exec(SCHEMA_V1)
    db.pragma('user_version = 1')
  })()
}
