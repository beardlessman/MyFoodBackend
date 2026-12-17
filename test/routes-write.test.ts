import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildApp } from '../src/app.ts'
import { bearerMatches } from '../src/auth.ts'
import { openDatabase } from '../src/db.ts'

const adminToken = 'test-token-0123456789'
const auth = { authorization: `Bearer ${adminToken}` }
const oatmeal = { name: 'овсянка', ccal: 350, protein: 12, fat: 8, carbs: 55, category: ' завтрак ', notes: '' }

async function setup(t: { after: (fn: () => Promise<void> | void) => void }) {
  const db = openDatabase(':memory:')
  const app = await buildApp({ db, adminToken })
  t.after(async () => {
    await app.close()
    db.close()
  })
  const post = (payload: unknown, headers: Record<string, string> = auth) =>
    app.inject({ method: 'POST', url: '/dishes', headers, payload: payload as object })
  return { app, post }
}

test('bearerMatches принимает только точный Bearer-токен', () => {
  assert.equal(bearerMatches(`Bearer ${adminToken}`, adminToken), true)
  assert.equal(bearerMatches(`bearer ${adminToken}`, adminToken), true)
  assert.equal(bearerMatches(`Bearer ${adminToken}x`, adminToken), false)
  assert.equal(bearerMatches('Bearer short', adminToken), false)
  assert.equal(bearerMatches('Bearer ', adminToken), false)
  assert.equal(bearerMatches(adminToken, adminToken), false)
  assert.equal(bearerMatches(`Basic ${adminToken}`, adminToken), false)
  assert.equal(bearerMatches('', adminToken), false)
  assert.equal(bearerMatches(undefined, adminToken), false)
})

test('запись без токена или с неверным токеном — 401 с одним и тем же ответом', async (t) => {
  const { app, post } = await setup(t)
  const attempts = [
    await post(oatmeal, {}),
    await post(oatmeal, { authorization: 'Bearer wrong-token-0123456789' }),
    await post(oatmeal, { authorization: '' }),
    await post({ junk: true }, {}),
    await app.inject({ method: 'PATCH', url: '/dishes/1', payload: { ccal: 1 } }),
    await app.inject({ method: 'DELETE', url: '/dishes/1' }),
  ]

  for (const response of attempts) {
    assert.equal(response.statusCode, 401)
    assert.deepEqual(response.json(), { error: 'Нужен токен' })
  }
})

test('POST /dishes с токеном создаёт блюдо и нормализует поля', async (t) => {
  const { app, post } = await setup(t)

  const response = await post(oatmeal)
  const minimal = await post({ name: 'чай' })

  assert.equal(response.statusCode, 201)
  const dish = response.json()
  assert.deepEqual({ ...dish, updatedAt: undefined }, {
    id: 1,
    name: 'Овсянка',
    ccal: 350,
    protein: 12,
    fat: 8,
    carbs: 55,
    category: 'завтрак',
    notes: '',
    updatedAt: undefined,
  })
  assert.match(dish.updatedAt, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/)
  assert.equal(minimal.statusCode, 201)
  assert.deepEqual(
    { ...minimal.json<object>(), id: undefined, updatedAt: undefined },
    { id: undefined, name: 'Чай', ccal: null, protein: null, fat: null, carbs: null, category: '', notes: '', updatedAt: undefined },
  )

  const csv = await app.inject({ method: 'GET', url: '/dishes.csv' })
  assert.match(csv.body, /^Овсянка,350,12,8,55,завтрак,$/m)
})

test('POST /dishes с занятым именем — 409', async (t) => {
  const { post } = await setup(t)
  await post(oatmeal)

  const response = await post({ ...oatmeal, name: 'Овсянка' })

  assert.equal(response.statusCode, 409)
  assert.deepEqual(response.json(), { error: 'Такое блюдо уже есть' })
})

test('POST /dishes отвергает некорректные тела с 400', async (t) => {
  const { app, post } = await setup(t)
  const bodies: unknown[] = [
    { ...oatmeal, id: 5 },
    { ...oatmeal, calories: 10 },
    { ccal: 10 },
    { name: '   ' },
    { name: 'а'.repeat(201) },
    { name: 'Суп', ccal: -1 },
    { name: 'Суп', fat: 100001 },
    { name: 'Суп', ccal: '180' },
    { name: 'Суп', notes: 'х'.repeat(501) },
    { name: 'Суп', category: null },
    [oatmeal],
  ]

  for (const body of bodies) {
    const response = await post(body)
    assert.equal(response.statusCode, 400, JSON.stringify(body).slice(0, 80))
    assert.deepEqual(response.json(), { error: 'Некорректные данные' })
  }

  const broken = await app.inject({
    method: 'POST',
    url: '/dishes',
    headers: { ...auth, 'content-type': 'application/json' },
    payload: '{"name": ',
  })
  const notJson = await app.inject({
    method: 'POST',
    url: '/dishes',
    headers: { ...auth, 'content-type': 'application/x-www-form-urlencoded' },
    payload: 'name=Суп',
  })
  for (const response of [broken, notJson]) {
    assert.equal(response.statusCode, 400)
    assert.deepEqual(response.json(), { error: 'Некорректные данные' })
  }
})

test('PATCH /dishes/:id меняет только переданные поля', async (t) => {
  const { app, post } = await setup(t)
  const { id } = (await post(oatmeal)).json()

  const response = await app.inject({
    method: 'PATCH',
    url: `/dishes/${id}`,
    headers: auth,
    payload: { ccal: 360, fat: null, notes: '  на воде ' },
  })

  assert.equal(response.statusCode, 200)
  assert.deepEqual({ ...response.json<object>(), updatedAt: undefined }, {
    id,
    name: 'Овсянка',
    ccal: 360,
    protein: 12,
    fat: null,
    carbs: 55,
    category: 'завтрак',
    notes: 'на воде',
    updatedAt: undefined,
  })
})

test('PATCH /dishes/:id: чужое поле и пустое тело — 400, нет блюда — 404, занятое имя — 409', async (t) => {
  const { app, post } = await setup(t)
  const { id } = (await post(oatmeal)).json()
  await post({ name: 'Борщ' })
  const patch = (url: string, payload: object) => app.inject({ method: 'PATCH', url, headers: auth, payload })

  const foreign = await patch(`/dishes/${id}`, { id: 7 })
  const empty = await patch(`/dishes/${id}`, {})
  const missing = await patch('/dishes/999', { ccal: 1 })
  const taken = await patch(`/dishes/${id}`, { name: 'борщ' })

  assert.equal(foreign.statusCode, 400)
  assert.equal(empty.statusCode, 400)
  assert.equal(missing.statusCode, 404)
  assert.deepEqual(missing.json(), { error: 'Блюдо не найдено' })
  assert.equal(taken.statusCode, 409)
  assert.deepEqual(taken.json(), { error: 'Такое блюдо уже есть' })
})

test('плохой :id — 400 без обращения к базе', async (t) => {
  const { app } = await setup(t)

  for (const id of ['0', '01', '-1', '1.5', 'abc', '1e3', '99999999999999999999']) {
    const patched = await app.inject({ method: 'PATCH', url: `/dishes/${id}`, headers: auth, payload: { ccal: 1 } })
    const removed = await app.inject({ method: 'DELETE', url: `/dishes/${id}`, headers: auth })
    assert.equal(patched.statusCode, 400, `PATCH ${id}`)
    assert.equal(removed.statusCode, 400, `DELETE ${id}`)
    assert.deepEqual(removed.json(), { error: 'Некорректные данные' })
  }
})

test('DELETE /dishes/:id дважды: сначала 204, затем 404', async (t) => {
  const { app, post } = await setup(t)
  const { id } = (await post(oatmeal)).json()

  const first = await app.inject({ method: 'DELETE', url: `/dishes/${id}`, headers: auth })
  const second = await app.inject({ method: 'DELETE', url: `/dishes/${id}`, headers: auth })

  assert.equal(first.statusCode, 204)
  assert.equal(first.body, '')
  assert.equal(second.statusCode, 404)
  assert.deepEqual(second.json(), { error: 'Блюдо не найдено' })
  assert.deepEqual((await app.inject({ method: 'GET', url: '/dishes' })).json(), [])
})
