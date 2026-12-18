import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { createApp } from '../src/app.js'

async function withServer(run: (baseUrl: string) => Promise<void>): Promise<void> {
  const server = createApp()
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve)
  })

  const address = server.address()
  if (address === null || typeof address === 'string') {
    server.close()
    throw new Error('Сервер не получил порт')
  }

  try {
    await run(`http://127.0.0.1:${address.port}`)
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()))
    })
  }
}

test('GET /dishes returns the meals from data/meals.json', async () => {
  const expected = JSON.parse(await readFile(new URL('../data/meals.json', import.meta.url), 'utf8'))

  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/dishes`)
    const body = await response.json()

    assert.equal(response.status, 200)
    assert.equal(response.headers.get('content-type'), 'application/json; charset=utf-8')
    assert.deepEqual(body, expected)
  })
})

test('unknown path returns 404', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/missing`)
    const body = await response.json()

    assert.equal(response.status, 404)
    assert.deepEqual(body, { error: 'Не найдено' })
  })
})
