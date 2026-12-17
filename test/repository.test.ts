import assert from 'node:assert/strict'
import { test } from 'node:test'
import { openDatabase } from '../src/db.ts'
import {
  DishNameTaken,
  findDish,
  insertDish,
  listDishes,
  removeDish,
  updateDish,
  upsertDish,
} from '../src/dishes/repository.ts'
import type { DishDraft } from '../src/dishes/types.ts'

const created = new Date('2026-12-16T12:00:00.000Z')
const later = new Date('2026-12-17T08:30:00.000Z')

const borscht: DishDraft = {
  name: 'Борщ',
  ccal: 180,
  protein: 7.5,
  fat: 6,
  carbs: 18,
  category: 'обед',
  notes: 'домашний',
}
const oatmeal: DishDraft = { ...borscht, name: 'Овсянка', ccal: 350, category: 'завтрак', notes: '' }

function freshDb(t: { after: (fn: () => void) => void }) {
  const db = openDatabase(':memory:')
  t.after(() => db.close())
  return db
}

test('insertDish возвращает блюдо с id и updatedAt, findDish находит его', (t) => {
  const db = freshDb(t)

  const dish = insertDish(db, borscht, created)

  assert.deepEqual(dish, { id: 1, ...borscht, updatedAt: '2026-12-16T12:00:00.000Z' })
  assert.deepEqual(findDish(db, 1), dish)
  assert.equal(findDish(db, 2), null)
})

test('insertDish нормализует имя и бросает DishNameTaken на повтор', (t) => {
  const db = freshDb(t)
  insertDish(db, { ...borscht, name: '  борщ ' }, created)

  assert.equal(findDish(db, 1)?.name, 'Борщ')
  assert.throws(() => insertDish(db, borscht, created), DishNameTaken)
  assert.equal(listDishes(db).length, 1)
})

test('listDishes сортирует по-русски', (t) => {
  const db = freshDb(t)
  for (const name of ['Яблоко', 'арбуз', 'Борщ']) insertDish(db, { ...borscht, name }, created)

  assert.deepEqual(
    listDishes(db).map((dish) => dish.name),
    ['Арбуз', 'Борщ', 'Яблоко'],
  )
})

test('updateDish меняет только переданные поля и время правки', (t) => {
  const db = freshDb(t)
  const { id } = insertDish(db, borscht, created)

  const updated = updateDish(db, id, { ccal: 190, notes: '', fat: null }, later)

  assert.deepEqual(updated, {
    ...borscht,
    id,
    ccal: 190,
    fat: null,
    notes: '',
    updatedAt: '2026-12-17T08:30:00.000Z',
  })
  assert.deepEqual(db.prepare('SELECT created_at FROM dishes WHERE id = ?').get(id), {
    created_at: '2026-12-16T12:00:00.000Z',
  })
})

test('updateDish: неизвестный id даёт null, занятое имя — DishNameTaken', (t) => {
  const db = freshDb(t)
  insertDish(db, borscht, created)
  const { id } = insertDish(db, oatmeal, created)

  assert.equal(updateDish(db, 99, { ccal: 1 }, later), null)
  assert.throws(() => updateDish(db, id, { name: 'борщ' }, later), DishNameTaken)
  assert.equal(updateDish(db, id, { name: 'овсянка на молоке' }, later)?.name, 'Овсянка на молоке')
})

test('removeDish удаляет строку и сообщает, была ли она', (t) => {
  const db = freshDb(t)
  const { id } = insertDish(db, borscht, created)

  assert.equal(removeDish(db, id), true)
  assert.equal(removeDish(db, id), false)
  assert.equal(findDish(db, id), null)
})

test('upsertDish обновляет блюдо по имени и не трогает остальные', (t) => {
  const db = freshDb(t)
  const first = insertDish(db, borscht, created)
  insertDish(db, oatmeal, created)

  const result = upsertDish(db, { ...borscht, name: 'борщ', ccal: 200 }, later)
  const added = upsertDish(db, { ...borscht, name: 'Чай', ccal: 2 }, later)

  assert.equal(result.created, false)
  assert.deepEqual(result.dish, { ...first, ccal: 200, updatedAt: '2026-12-17T08:30:00.000Z' })
  assert.equal(added.created, true)
  assert.deepEqual(
    listDishes(db).map((dish) => [dish.name, dish.ccal]),
    [
      ['Борщ', 200],
      ['Овсянка', 350],
      ['Чай', 2],
    ],
  )
})
