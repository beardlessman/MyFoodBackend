import type { FastifyPluginAsync } from 'fastify'
import type { Db } from '../db.ts'
import { serializeDishes } from './csv.ts'
import { listDishes } from './repository.ts'

export interface DishRoutesOptions {
  db: Db
  adminToken: string
}

export const dishRoutes: FastifyPluginAsync<DishRoutesOptions> = async (app, { db }) => {
  app.get('/dishes.csv', async (request, reply) => {
    let csv: string
    try {
      csv = serializeDishes(listDishes(db))
    } catch (error) {
      request.log.error(error)
      return reply.code(500).type('text/plain; charset=utf-8').send('Не удалось собрать таблицу')
    }
    return reply.type('text/csv; charset=utf-8').header('cache-control', 'no-store').send(csv)
  })

  app.get('/dishes', async () => listDishes(db))
}
