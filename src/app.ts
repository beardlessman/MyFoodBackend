import { readFile } from 'node:fs/promises'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { loadDishes } from './dishes.js'
import { contentTypeFor, readOpenApiSpec, resolveSwaggerUiFile, swaggerUiHtml } from './docs.js'

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const json = JSON.stringify(body)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(json),
  })
  res.end(json)
}

function sendText(res: ServerResponse, status: number, contentType: string, body: string | Buffer): void {
  res.writeHead(status, {
    'Content-Type': contentType,
    'Content-Length': Buffer.byteLength(body),
  })
  res.end(body)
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

  if (req.method === 'GET' && url.pathname === '/openapi.yaml') {
    try {
      const spec = await readOpenApiSpec()
      sendText(res, 200, 'application/yaml; charset=utf-8', spec)
    } catch {
      sendJson(res, 500, { error: 'Не удалось прочитать описание API' })
    }
    return
  }

  if (req.method === 'GET' && url.pathname === '/docs') {
    res.writeHead(302, { Location: '/docs/' })
    res.end()
    return
  }

  if (req.method === 'GET' && url.pathname === '/docs/') {
    sendText(res, 200, 'text/html; charset=utf-8', swaggerUiHtml())
    return
  }

  if (req.method === 'GET' && url.pathname.startsWith('/docs/')) {
    const filePath = resolveSwaggerUiFile(url.pathname)
    if (!filePath) {
      sendJson(res, 404, { error: 'Не найдено' })
      return
    }

    try {
      const file = await readFile(filePath)
      sendText(res, 200, contentTypeFor(filePath), file)
    } catch {
      sendJson(res, 404, { error: 'Не найдено' })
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
