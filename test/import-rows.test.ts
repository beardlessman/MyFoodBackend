import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { openDatabase } from '../src/db.ts'
import { importDishRows } from '../src/dishes/import-rows.ts'
import { insertDish, listDishes } from '../src/dishes/repository.ts'
import type { DishDraft } from '../src/dishes/types.ts'

const now = new Date('2026-12-17T10:00:00.000Z')
const draft = (name: string, ccal: number | null): DishDraft => ({
  name,
  ccal,
  protein: null,
  fat: null,
  carbs: null,
  category: '',
  notes: '',
})

function freshDb(t: { after: (fn: () => void) => void }) {
  const db = openDatabase(':memory:')
  t.after(() => db.close())
  return db
}

test('importDishRows создаёт новые, обновляет старые и не удаляет лишние', (t) => {
  const db = freshDb(t)
  insertDish(db, draft('Борщ', 100), now)
  insertDish(db, draft('Компот', 60), now)

  const result = importDishRows(db, { dishes: [draft('Борщ', 180), draft('Овсянка', 350)], skipped: 2 }, now)

  assert.deepEqual(result, { created: 1, updated: 1, skipped: 2 })
  assert.deepEqual(
    listDishes(db).map((dish) => [dish.name, dish.ccal]),
    [
      ['Борщ', 180],
      ['Компот', 60],
      ['Овсянка', 350],
    ],
  )
})

test('importDishRows без блюд бросает ошибку и не трогает базу', (t) => {
  const db = freshDb(t)
  insertDish(db, draft('Борщ', 100), now)

  assert.throws(() => importDishRows(db, { dishes: [], skipped: 3 }, now), /В файле нет блюд/)
  assert.equal(listDishes(db).length, 1)
})

test('importDishRows откатывает всю пачку, если одна строка не записалась', (t) => {
  const db = freshDb(t)

  assert.throws(() => importDishRows(db, { dishes: [draft('Борщ', 180), draft('Суп', -1)], skipped: 0 }, now))
  assert.deepEqual(listDishes(db), [])
})

const projectRoot = fileURLToPath(new URL('..', import.meta.url))

function runCli(args: string[], databasePath: string) {
  return spawnSync(process.execPath, ['--import', 'tsx', 'src/cli/import-csv.ts', ...args], {
    cwd: projectRoot,
    env: { ...process.env, DATABASE_PATH: databasePath, ADMIN_TOKEN: '' },
    encoding: 'utf8',
  })
}

test('CLI импорта печатает счётчики, а повторный запуск только обновляет', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'myfood-import-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const databasePath = join(dir, 'myfood.sqlite')
  const fixture = fileURLToPath(new URL('./fixtures/dishes.csv', import.meta.url))

  const first = runCli([fixture], databasePath)
  assert.equal(first.status, 0, first.stderr)
  assert.equal(first.stdout, 'created=2 updated=0 skipped=1\n')

  const second = runCli([fixture], databasePath)
  assert.equal(second.stdout, 'created=0 updated=2 skipped=1\n')
})

test('CLI импорта на пустом CSV завершается с кодом 1', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'myfood-import-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const csvPath = join(dir, 'empty.csv')
  writeFileSync(csvPath, 'name,ccal\n,5\n')

  const result = runCli([csvPath], join(dir, 'myfood.sqlite'))

  assert.equal(result.status, 1)
  assert.equal(result.stdout, '')
  assert.match(result.stderr, /В файле нет блюд/)
})

test('CLI импорта без пути к файлу подсказывает команду', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'myfood-import-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))

  const result = runCli([], join(dir, 'myfood.sqlite'))

  assert.equal(result.status, 1)
  assert.match(result.stderr, /npm run import -- /)
})
