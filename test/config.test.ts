import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readListenConfig } from '../src/config.js'

function withEnv(vars: Record<string, string | undefined>, run: () => void): void {
  const previous = {
    HOST: process.env.HOST,
    PORT: process.env.PORT,
  }

  for (const [key, value] of Object.entries(vars)) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }

  try {
    run()
  } finally {
    if (previous.HOST === undefined) delete process.env.HOST
    else process.env.HOST = previous.HOST
    if (previous.PORT === undefined) delete process.env.PORT
    else process.env.PORT = previous.PORT
  }
}

test('defaults to 0.0.0.0 and port 3000', () => {
  withEnv({ HOST: undefined, PORT: undefined }, () => {
    assert.deepEqual(readListenConfig(), { host: '0.0.0.0', port: 3000 })
  })
})

test('reads HOST and PORT from the environment', () => {
  withEnv({ HOST: '127.0.0.1', PORT: '8080' }, () => {
    assert.deepEqual(readListenConfig(), { host: '127.0.0.1', port: 8080 })
  })
})

test('rejects a PORT that is not an integer from 1 to 65535', () => {
  withEnv({ PORT: 'abc' }, () => {
    assert.throws(() => readListenConfig(), /PORT/)
  })
  withEnv({ PORT: '0' }, () => {
    assert.throws(() => readListenConfig(), /PORT/)
  })
  withEnv({ PORT: '70000' }, () => {
    assert.throws(() => readListenConfig(), /PORT/)
  })
})
