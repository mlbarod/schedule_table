import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { createApi } from './server/api.mjs'

/** 개발 서버에서도 운영과 같은 저장 API를 사용한다. */
const api = (): Plugin => ({
  name: 'schedule-api',
  configureServer(server) {
    const handle = createApi()
    server.middlewares.use((req, res, next) => (req.url?.startsWith('/api/') ? handle(req, res) : next()))
  },
})

export default defineConfig({
  plugins: [react(), api()],
  server: { watch: { ignored: ['**/data/**'] } },
})
