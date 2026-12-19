import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { getAbsoluteFSPath } from 'swagger-ui-dist'

const openApiFile = new URL('../docs/openapi.yaml', import.meta.url)
const swaggerUiDir = getAbsoluteFSPath()

const swaggerUiPage = `<!DOCTYPE html>
<html lang="ru">
  <head>
    <meta charset="utf-8" />
    <title>MyFood API</title>
    <link rel="stylesheet" href="/docs/swagger-ui.css" />
  </head>
  <body>
    <div id="swagger-ui"></div>
    <script src="/docs/swagger-ui-bundle.js"></script>
    <script>
      window.ui = SwaggerUIBundle({
        url: "/openapi.yaml",
        dom_id: "#swagger-ui",
      });
    </script>
  </body>
</html>
`

const contentTypes: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.html': 'text/html; charset=utf-8',
}

export async function readOpenApiSpec(): Promise<string> {
  return readFile(openApiFile, 'utf8')
}

export function swaggerUiHtml(): string {
  return swaggerUiPage
}

export function resolveSwaggerUiFile(urlPath: string): string | null {
  const relative = urlPath.replace(/^\/docs\/?/, '')
  if (!relative || relative.includes('\0')) return null

  const resolved = path.resolve(swaggerUiDir, relative)
  const root = path.resolve(swaggerUiDir)
  if (resolved !== root && !resolved.startsWith(root + path.sep)) return null
  return resolved
}

export function contentTypeFor(filePath: string): string {
  return contentTypes[path.extname(filePath)] ?? 'application/octet-stream'
}
