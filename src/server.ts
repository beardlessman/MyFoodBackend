import { buildApp } from './app.ts'
import { openDatabase } from './db.ts'
import { loadEnv } from './env.ts'

async function main(): Promise<void> {
  const env = loadEnv()
  const db = openDatabase(env.databasePath)
  const app = await buildApp({ db, adminToken: env.adminToken, logger: true })

  let stopping = false
  const stop = async (signal: NodeJS.Signals) => {
    if (stopping) return
    stopping = true
    app.log.info({ signal }, 'Останавливаю сервер')
    await app.close()
    db.close()
  }
  process.once('SIGINT', stop)
  process.once('SIGTERM', stop)

  try {
    await app.listen({ host: env.host, port: env.port })
  } catch (error) {
    db.close()
    throw error
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
})
