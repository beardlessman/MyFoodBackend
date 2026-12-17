import type { FastifyPluginAsync, FastifyReply, onRequestAsyncHookHandler } from 'fastify'
import { bearerMatches } from '../auth.ts'
import type { Db } from '../db.ts'
import { serializeDishes } from './csv.ts'
import { DishNameTaken, insertDish, listDishes, removeDish, updateDish } from './repository.ts'
import { draftSchema, parseDishId, patchSchema } from './validate.ts'

export interface DishRoutesOptions {
  db: Db
  adminToken: string
}

interface IdParams {
  id: string
}

export const dishRoutes: FastifyPluginAsync<DishRoutesOptions> = async (app, { db, adminToken }) => {
  const requireToken: onRequestAsyncHookHandler = async (request, reply) => {
    if (!bearerMatches(request.headers.authorization, adminToken)) {
      return reply.code(401).send({ error: 'Нужен токен' })
    }
  }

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

  app.post('/dishes', { onRequest: requireToken }, async (request, reply) => {
    const body = draftSchema.safeParse(request.body)
    if (!body.success) return badRequest(reply)
    return writeOrConflict(reply, () => reply.code(201).send(insertDish(db, body.data)))
  })

  app.patch<{ Params: IdParams }>('/dishes/:id', { onRequest: requireToken }, async (request, reply) => {
    const id = parseDishId(request.params.id)
    const body = patchSchema.safeParse(request.body)
    if (id === null || !body.success) return badRequest(reply)
    return writeOrConflict(reply, () => {
      const dish = updateDish(db, id, body.data)
      return dish ? reply.send(dish) : notFound(reply)
    })
  })

  app.delete<{ Params: IdParams }>('/dishes/:id', { onRequest: requireToken }, async (request, reply) => {
    const id = parseDishId(request.params.id)
    if (id === null) return badRequest(reply)
    return removeDish(db, id) ? reply.code(204).send() : notFound(reply)
  })
}

function badRequest(reply: FastifyReply) {
  return reply.code(400).send({ error: 'Некорректные данные' })
}

function notFound(reply: FastifyReply) {
  return reply.code(404).send({ error: 'Блюдо не найдено' })
}

function writeOrConflict(reply: FastifyReply, write: () => FastifyReply): FastifyReply {
  try {
    return write()
  } catch (error) {
    if (error instanceof DishNameTaken) return reply.code(409).send({ error: 'Такое блюдо уже есть' })
    throw error
  }
}
