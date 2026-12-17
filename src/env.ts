export interface Env {
  host: string
  port: number
  databasePath: string
  adminToken: string
}

type EnvSource = Record<string, string | undefined>

const MIN_TOKEN_LENGTH = 16

export function loadEnv(source: EnvSource = process.env): Env {
  const adminToken = source.ADMIN_TOKEN ?? ''
  if (adminToken.length < MIN_TOKEN_LENGTH) {
    throw new Error(`ADMIN_TOKEN должен быть не короче ${MIN_TOKEN_LENGTH} символов`)
  }

  return {
    host: source.HOST ?? '127.0.0.1',
    port: parsePort(source.PORT),
    databasePath: loadDatabasePath(source),
    adminToken,
  }
}

export function loadDatabasePath(source: EnvSource = process.env): string {
  return source.DATABASE_PATH ?? './data/myfood.sqlite'
}

function parsePort(raw: string | undefined): number {
  if (raw === undefined) return 3000
  const port = /^\d+$/.test(raw) ? Number(raw) : NaN
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT должен быть целым от 1 до 65535')
  }
  return port
}
