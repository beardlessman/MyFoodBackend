export function readListenConfig(): { host: string; port: number } {
  const host = process.env.HOST?.trim() || '0.0.0.0'
  const rawPort = process.env.PORT?.trim() || '3000'
  const port = Number(rawPort)

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`PORT должен быть целым числом от 1 до 65535, получено: ${rawPort}`)
  }

  return { host, port }
}
