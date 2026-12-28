import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { createAccess } from './access.mjs'
import { createApi, DATA_DIR } from './api.mjs'
import { createStore } from './store.mjs'

const HOST = process.env.HOST ?? '0.0.0.0'
// 포트는 명령어 인자(node server.mjs 3000), PORT 환경변수, 8080 순으로 정한다.
const PORT = Number(process.argv[2] ?? process.env.PORT ?? 8080)
const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist')
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
}

if (!fs.existsSync(path.join(DIST, 'index.html'))) {
  console.error('dist 폴더가 없습니다. 먼저 npm run build를 실행하세요.')
  process.exit(1)
}

// 화면 파일은 시작할 때 압축해 메모리에 올린다. 새로 빌드하면 서버를 재시작한다.
const files = new Map()
for (const entry of fs.readdirSync(DIST, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue
  const full = path.join(entry.parentPath ?? entry.path, entry.name)
  const url = `/${path.relative(DIST, full).split(path.sep).join('/')}`
  const body = fs.readFileSync(full)
  files.set(url, { body, gzip: gzipSync(body), type: TYPES[path.extname(full)] ?? 'application/octet-stream' })
}

const store = createStore(DATA_DIR)
const access = createAccess(DATA_DIR)
const api = createApi(store, access)

function sendStatus(res, isOk) {
  res.writeHead(isOk ? 200 : 503, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify({ status: isOk ? 'ok' : 'unavailable' }))
}

const server = http.createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost')
  if (pathname === '/healthz') return sendStatus(res, true)
  if (pathname === '/readyz') return sendStatus(res, store.isReady())
  if (pathname.startsWith('/api/')) return api(req, res)
  const file = files.get(pathname === '/' ? '/index.html' : pathname)
  if (!file || (req.method !== 'GET' && req.method !== 'HEAD')) return res.writeHead(404).end()
  const useGzip = req.headers['accept-encoding']?.includes('gzip')
  res.writeHead(200, {
    'Content-Type': file.type,
    'Cache-Control': pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    Vary: 'Accept-Encoding',
    ...(useGzip && { 'Content-Encoding': 'gzip' }),
  })
  res.end(req.method === 'HEAD' ? undefined : useGzip ? file.gzip : file.body)
})

server.listen(PORT, HOST, () => {
  console.log(`근무 캘린더: http://${HOST}:${PORT}`)
  console.log(`저장 위치: ${path.join(path.resolve(DATA_DIR), 'schedule.json')}`)
  if (!access.read().some((user) => user.isAdmin)) {
    console.log('등록된 관리자가 없습니다. node server/admin.mjs <knox_id>로 먼저 등록하세요.')
  }
})

// 컨테이너를 교체할 때 처리 중인 요청을 마친 뒤 종료한다.
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.once(signal, () => {
    server.close()
    setTimeout(() => server.closeAllConnections(), 10_000).unref()
  })
}
