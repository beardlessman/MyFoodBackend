import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { openDatabase } from '../src/db.ts'

const now = '2026-12-16T12:00:00.000Z'

function insertDish(db: ReturnType<typeof openDatabase>, fields: Record<string, unknown> = {}) {
  const row = { name: 'Борщ', ccal: 180, protein: 7.5, fat: 6, carbs: 18, category: '', notes: '', ...fields }
  db.prepare(
    `INSERT INTO dishes (name, ccal, protein, fat, carbs, category, notes, created_at, updated_at)
     VALUES (@name, @ccal, @protein, @fat, @carbs, @category, @notes, '${now}', '${now}')`,
  ).run(row)
}

function tempDir(t: { after: (fn: () => void) => void }): string {
  const dir = mkdtempSync(join(tmpdir(), 'myfood-db-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

test('openDatabase(":memory:") создаёт таблицу dishes и ставит user_version = 1', (t) => {
  const db = openDatabase(':memory:')
  t.after(() => db.close())

  assert.equal(db.pragma('user_version', { simple: true }), 1)
  assert.equal(db.pragma('foreign_keys', { simple: true }), 1)
  const columns = db.pragma('table_info(dishes)') as { name: string }[]
  assert.deepEqual(
    columns.map((c) => c.name),
    ['id', 'name', 'ccal', 'protein', 'fat', 'carbs', 'category', 'notes', 'created_at', 'updated_at'],
  )
})

test('openDatabase создаёт родительский каталог файла и включает WAL', (t) => {
  const filePath = join(tempDir(t), 'nested', 'deeper', 'myfood.sqlite')
  const db = openDatabase(filePath)
  t.after(() => db.close())

  assert.ok(existsSync(filePath))
  assert.equal(db.pragma('journal_mode', { simple: true }), 'wal')
})

test('повторное открытие файла не трогает схему и данные', (t) => {
  const filePath = join(tempDir(t), 'myfood.sqlite')
  const first = openDatabase(filePath)
  insertDish(first)
  first.close()

  const second = openDatabase(filePath)
  t.after(() => second.close())

  assert.equal(second.pragma('user_version', { simple: true }), 1)
  assert.deepEqual(second.prepare('SELECT name, ccal FROM dishes').all(), [{ name: 'Борщ', ccal: 180 }])
})

test('схема отвергает повтор имени и значения вне пределов', (t) => {
  const db = openDatabase(':memory:')
  t.after(() => db.close())
  insertDish(db)

  assert.throws(() => insertDish(db), /UNIQUE/)
  assert.throws(() => insertDish(db, { name: '' }), /CHECK/)
  assert.throws(() => insertDish(db, { name: 'а'.repeat(201) }), /CHECK/)
  assert.throws(() => insertDish(db, { name: 'Суп', ccal: 100001 }), /CHECK/)
  for (const field of ['ccal', 'protein', 'fat', 'carbs']) {
    assert.throws(() => insertDish(db, { name: 'Суп', [field]: -0.1 }), /CHECK/, field)
  }
  assert.throws(() => insertDish(db, { name: 'Суп', notes: 'х'.repeat(501) }), /CHECK/)
  assert.throws(() => insertDish(db, { name: 'Суп', category: null }), /NOT NULL/)

  insertDish(db, { name: 'Суп', ccal: null, protein: 0, fat: 0, carbs: 100000, category: 'к'.repeat(500) })
  assert.deepEqual(db.prepare('SELECT count(*) AS n FROM dishes').get(), { n: 2 })
})
