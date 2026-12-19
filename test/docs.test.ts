import assert from 'node:assert/strict'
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

test('GET /openapi.yaml returns the OpenAPI description', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/openapi.yaml`)
    const body = await response.text()

    assert.equal(response.status, 200)
    assert.match(response.headers.get('content-type') ?? '', /yaml/)
    assert.match(body, /openapi: 3\.1\.0/)
    assert.match(body, /\/dishes:/)
  })
})

test('GET /docs redirects to the Swagger UI page', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/docs`, { redirect: 'manual' })

    assert.equal(response.status, 302)
    assert.equal(response.headers.get('location'), '/docs/')
  })
})

test('GET /docs/ serves Swagger UI that loads /openapi.yaml', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/docs/`)
    const body = await response.text()

    assert.equal(response.status, 200)
    assert.match(response.headers.get('content-type') ?? '', /text\/html/)
    assert.match(body, /swagger-ui/)
    assert.match(body, /\/openapi\.yaml/)
  })
})
