import express from 'express'
import { createServer as createHttpServer } from 'node:http'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { createApp } from './app.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const port = Number(process.env.PORT || 5178)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT 必须是 1–65535 的整数。')
const app = createApp()
const httpServer = createHttpServer(app)
const production = process.argv.includes('--production')
let vite

if (production) {
  const dist = path.join(root, 'dist')
  if (!existsSync(path.join(dist, 'index.html'))) throw new Error('请先运行 npm run build。')
  app.use(express.static(dist))
  app.get('/{*path}', (_req, res) => res.sendFile(path.join(dist, 'index.html')))
} else {
  const { createServer } = await import('vite')
  vite = await createServer({
    root,
    server: { middlewareMode: true, hmr: { server: httpServer } },
    appType: 'spa',
  })
  app.use(vite.middlewares)
}

httpServer.on('error', (error) => {
  console.error(error.code === 'EADDRINUSE' ? '端口 ' + port + ' 已被占用，请在 .env 中修改 PORT。' : error.message)
  process.exit(1)
})
httpServer.listen(port, '127.0.0.1', () => {
  console.log('AI 路由控制 Demo: http://127.0.0.1:' + port)
  console.log('请在 .env 配置 LLM_BASE_URL、LLM_API_KEY、LLM_MODEL。')
})
async function shutdown() {
  await vite?.close()
  httpServer.close()
  httpServer.closeAllConnections()
}
process.once('SIGINT', shutdown)
process.once('SIGTERM', shutdown)

