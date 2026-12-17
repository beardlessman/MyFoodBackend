import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadDatabasePath, loadEnv } from '../src/env.ts'

const token = 'a'.repeat(16)

test('loadEnv подставляет значения по умолчанию', () => {
  assert.deepEqual(loadEnv({ ADMIN_TOKEN: token }), {
    host: '127.0.0.1',
    port: 3000,
    databasePath: './data/myfood.sqlite',
    adminToken: token,
  })
})

test('loadEnv отвергает пустой и короткий ADMIN_TOKEN', () => {
  assert.throws(() => loadEnv({}), Error)
  assert.throws(() => loadEnv({ ADMIN_TOKEN: '' }), Error)
  assert.throws(() => loadEnv({ ADMIN_TOKEN: 'a'.repeat(15) }), Error)
})

test('loadEnv отвергает PORT вне целых 1–65535', () => {
  for (const port of ['0', '65536', '-1', '3000.5', 'abc', '', ' 80', '1e3']) {
    assert.throws(() => loadEnv({ ADMIN_TOKEN: token, PORT: port }), Error, `PORT=${JSON.stringify(port)}`)
  }
  assert.equal(loadEnv({ ADMIN_TOKEN: token, PORT: '65535' }).port, 65535)
})

test('loadDatabasePath не требует ADMIN_TOKEN', () => {
  assert.equal(loadDatabasePath({}), './data/myfood.sqlite')
  assert.equal(loadDatabasePath({ DATABASE_PATH: '/srv/myfood.sqlite' }), '/srv/myfood.sqlite')
})
