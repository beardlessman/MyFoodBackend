import { createApp } from './app.js'
import { readListenConfig } from './config.js'

const { host, port } = readListenConfig()
const server = createApp()

server.listen(port, host, () => {
  console.log(`Сервер слушает ${host}:${port}`)
  console.log(`Список блюд: http://127.0.0.1:${port}/dishes`)
})
