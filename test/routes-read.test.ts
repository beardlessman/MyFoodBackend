import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildApp } from '../src/app.ts'
import { openDatabase } from '../src/db.ts'
import { insertDish } from '../src/dishes/repository.ts'

const adminToken = 'test-token-0123456789'
const now = new Date('2026-12-16T12:00:00.000Z')

async function setup(t: { after: (fn: () => Promise<void> | void) => void }) {
  const db = openDatabase(':memory:')
  const app = await buildApp({ db, adminToken })
  t.after(async () => {
    await app.close()
    if (db.open) db.close()
  })
  return { db, app }
}

test('GET /health отвечает {"ok":true}', async (t) => {
  const { app } = await setup(t)

  const response = await app.inject({ method: 'GET', url: '/health' })

  assert.equal(response.statusCode, 200)
  assert.deepEqual(response.json(), { ok: true })
})

test('GET /dishes.csv на пустой базе отдаёт строку заголовка и нужные заголовки ответа', async (t) => {
  const { app } = await setup(t)

  const response = await app.inject({
    method: 'GET',
    url: '/dishes.csv',
    headers: { origin: 'https://myfood.vercel.app' },
  })

  assert.equal(response.statusCode, 200)
  assert.equal(response.headers['content-type'], 'text/csv; charset=utf-8')
  assert.equal(response.headers['cache-control'], 'no-store')
  assert.equal(response.headers['access-control-allow-origin'], '*')
  assert.equal(response.body, 'name,ccal,protein,fat,carbs,category,notes\n')
})

test('GET /dishes.csv отдаёт блюда без токена, отсортированными по-русски', async (t) => {
  const { db, app } = await setup(t)
  const base = { ccal: 180, protein: 7.5, fat: 6, carbs: 18, category: 'обед', notes: '' }
  insertDish(db, { ...base, name: 'Овсянка', ccal: 350, category: 'завтрак', notes: 'с ягодами' }, now)
  insertDish(db, { ...base, name: 'Борщ, домашний', notes: 'много "свеклы"' }, now)

  const response = await app.inject({ method: 'GET', url: '/dishes.csv' })

  assert.equal(
    response.body,
    [
      'name,ccal,protein,fat,carbs,category,notes',
      '"Борщ, домашний",180,7.5,6,18,обед,"много ""свеклы"""',
      'Овсянка,350,7.5,6,18,завтрак,с ягодами',
      '',
    ].join('\n'),
  )
})

test('GET /dishes отдаёт массив блюд без createdAt', async (t) => {
  const { db, app } = await setup(t)
  insertDish(db, { name: 'Чай', ccal: 2, protein: null, fat: 0, carbs: 0, category: '', notes: '' }, now)

  const response = await app.inject({ method: 'GET', url: '/dishes' })

  assert.equal(response.statusCode, 200)
  assert.equal(response.headers['content-type'], 'application/json; charset=utf-8')
  assert.deepEqual(response.json(), [
    {
      id: 1,
      name: 'Чай',
      ccal: 2,
      protein: null,
      fat: 0,
      carbs: 0,
      category: '',
      notes: '',
      updatedAt: '2026-12-16T12:00:00.000Z',
    },
  ])
})

test('неизвестный путь даёт 404 JSON без HTML', async (t) => {
  const { app } = await setup(t)

  const response = await app.inject({ method: 'GET', url: '/sheet.html' })

  assert.equal(response.statusCode, 404)
  assert.deepEqual(response.json(), { error: 'Не найдено' })
  assert.doesNotMatch(response.body, /<html/i)
})

test('сбой GET /dishes.csv отвечает 500 коротким text/plain', async (t) => {
  const { db, app } = await setup(t)
  db.close()

  const response = await app.inject({ method: 'GET', url: '/dishes.csv' })

  assert.equal(response.statusCode, 500)
  assert.match(String(response.headers['content-type']), /^text\/plain/)
  assert.equal(response.body, 'Не удалось собрать таблицу')
})

test('preflight разрешает методы записи и заголовок Authorization с любого origin', async (t) => {
  const { app } = await setup(t)

  const response = await app.inject({
    method: 'OPTIONS',
    url: '/dishes/1',
    headers: {
      origin: 'http://localhost:5173',
      'access-control-request-method': 'PATCH',
      'access-control-request-headers': 'authorization,content-type',
    },
  })

  assert.equal(response.statusCode, 204)
  assert.equal(response.headers['access-control-allow-origin'], '*')
  assert.equal(response.headers['access-control-allow-methods'], 'GET, POST, PATCH, DELETE, OPTIONS')
  assert.equal(response.headers['access-control-allow-headers'], 'Content-Type, Authorization')
})
