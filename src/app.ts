import cors from '@fastify/cors'
import Fastify, { type FastifyInstance } from 'fastify'
import type { Db } from './db.ts'
import { dishRoutes } from './dishes/routes.ts'

export interface AppOptions {
  db: Db
  adminToken: string
  logger?: boolean
}

export async function buildApp({ db, adminToken, logger = false }: AppOptions): Promise<FastifyInstance> {
  const app = Fastify({ logger })

  await app.register(cors, {
    origin: '*',
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })

  app.setNotFoundHandler((_request, reply) => {
    reply.code(404).send({ error: 'Не найдено' })
  })

  app.setErrorHandler((error, request, reply) => {
    const status = (error as { statusCode?: number }).statusCode ?? 500
    if (status >= 400 && status < 500) {
      reply.code(400).send({ error: 'Некорректные данные' })
      return
    }
    request.log.error(error)
    reply.code(500).send({ error: 'Не удалось выполнить запрос' })
  })

  app.get('/health', async () => ({ ok: true }))
  await app.register(dishRoutes, { db, adminToken })

  return app
}
