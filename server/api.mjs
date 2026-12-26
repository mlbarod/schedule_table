import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createStore, RequestError } from './store.mjs'

/** 실행 위치와 관계없이 항상 프로젝트 폴더의 data/에 저장한다. */
export const DATA_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data')
const MAX_BODY = 5 * 1024 * 1024

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(body === undefined ? undefined : JSON.stringify(body))
}

async function readJson(req) {
  // 다른 사이트의 페이지가 몰래 보내는 요청을 막는다.
  if (!req.headers['content-type']?.startsWith('application/json')) {
    throw new RequestError(415, 'JSON 요청만 받을 수 있습니다.')
  }
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY) throw new RequestError(413, '요청이 너무 큽니다.')
    chunks.push(chunk)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new RequestError(400, 'JSON 형식이 올바르지 않습니다.')
  }
}

/**
 * GET  /api/data?version=N  내용이 N과 같으면 204, 저장 파일이 없으면 404
 * PUT  /api/data            처음 내용 등록
 * POST /api/changes         변경 하나 적용
 */
export function createApi() {
  const store = createStore(DATA_DIR)
  return async function handle(req, res) {
    const url = new URL(req.url, 'http://localhost')
    try {
      if (req.method === 'GET' && url.pathname === '/api/data') {
        const data = store.read()
        if (!data) return send(res, 404, { message: '저장된 데이터가 없습니다.' })
        if (url.searchParams.get('version') === String(data.version)) return send(res, 204)
        return send(res, 200, data)
      }
      if (req.method === 'PUT' && url.pathname === '/api/data') {
        return send(res, 201, store.initialize(await readJson(req)))
      }
      if (req.method === 'POST' && url.pathname === '/api/changes') {
        return send(res, 200, { version: store.apply(await readJson(req)).version })
      }
      send(res, 404, { message: '없는 주소입니다.' })
    } catch (error) {
      if (error instanceof RequestError) return send(res, error.status, { message: error.message })
      console.error('[api]', error)
      send(res, 500, { message: '서버에서 저장 파일을 처리하지 못했습니다.' })
    }
  }
}
