import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { loadDishes } from './dishes.js'

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const json = JSON.stringify(body)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(json),
  })
  res.end(json)
}

async function handleRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1')

  if (req.method === 'GET' && url.pathname === '/dishes') {
    try {
      const dishes = await loadDishes()
      sendJson(res, 200, dishes)
    } catch {
      sendJson(res, 500, { error: 'Не удалось прочитать список блюд' })
    }
    return
  }

  sendJson(res, 404, { error: 'Не найдено' })
}

export function createApp() {
  return createServer((req, res) => {
    void handleRequest(req, res)
  })
}
