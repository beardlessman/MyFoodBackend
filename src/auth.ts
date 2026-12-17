import { createHash, timingSafeEqual } from 'node:crypto'

export function bearerMatches(header: string | undefined, token: string): boolean {
  const presented = /^Bearer (.+)$/i.exec(header ?? '')?.[1] ?? ''
  return timingSafeEqual(sha256(presented), sha256(token)) && presented.length > 0
}

function sha256(value: string): Buffer {
  return createHash('sha256').update(value).digest()
}
