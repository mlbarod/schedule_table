import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createAccess } from './access.mjs'
import { createStore, parseKnoxId, RequestError } from './store.mjs'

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

/** 접속한 PC의 IP. 프록시를 거치면 모두 같은 IP로 보여 다른 사람으로 인증되므로 거부한다. */
function getIp(req) {
  if (req.headers['x-forwarded-for']) {
    throw new RequestError(403, '프록시를 거친 접속은 사용자를 구분할 수 없습니다. 서버 주소로 직접 접속하세요.')
  }
  return req.socket.remoteAddress.replace(/^::ffff:/, '')
}

function requireAdmin(user) {
  if (!user.isAdmin) throw new RequestError(403, '관리자만 할 수 있습니다.')
}

/** 관리자가 아니면 자기 knox_id가 등록된 직원의 일정만 바꿀 수 있다. */
function requireEditable(user, change, data) {
  if (user.isAdmin) return
  const own = data?.employees.find(({ knoxId }) => knoxId === user.knoxId)
  const isOwn =
    own && change?.type === 'cells' && Array.isArray(change.cells) && change.cells.every((cell) => cell?.employeeId === own.id)
  if (!isOwn) throw new RequestError(403, '본인 근무만 수정할 수 있습니다.')
}

/**
 * GET  /api/me              접속한 IP의 사용자. 등록되지 않은 IP면 401
 * POST /api/me              처음 접속한 IP에 knox_id 연결
 * 아래는 등록된 IP만 사용할 수 있다.
 * GET, POST, DELETE /api/users  접속 권한 관리 (관리자만)
 * GET  /api/data?version=N  내용이 N과 같으면 204, 저장 파일이 없으면 404
 * PUT  /api/data            처음 내용 등록
 * POST /api/changes         변경 하나 적용
 */
export function createApi(store = createStore(DATA_DIR), access = createAccess(DATA_DIR)) {
  return async function handle(req, res) {
    const url = new URL(req.url, 'http://localhost')
    try {
      const ip = getIp(req)
      if (req.method === 'POST' && url.pathname === '/api/me') {
        const { knoxId, isAdmin } = access.register(ip, (await readJson(req))?.knoxId)
        return send(res, 200, { knoxId, isAdmin })
      }
      const user = access.findByIp(ip)
      if (!user) return send(res, 401, { message: 'knox_id를 먼저 입력하세요.' })
      if (req.method === 'GET' && url.pathname === '/api/me') {
        return send(res, 200, { knoxId: user.knoxId, isAdmin: user.isAdmin })
      }
      if (url.pathname === '/api/users') {
        requireAdmin(user)
        if (req.method === 'GET') return send(res, 200, access.read())
        if (req.method === 'POST') {
          const input = await readJson(req)
          // 관리자가 한 명도 남지 않는 일을 막는다.
          if (parseKnoxId(input?.knoxId) === user.knoxId) throw new RequestError(400, '본인의 권한은 바꿀 수 없습니다.')
          return send(res, 200, access.save(input?.knoxId, input?.isAdmin === true))
        }
        if (req.method === 'DELETE') {
          const releasedIp = url.searchParams.get('ip')
          if (releasedIp) return send(res, 200, access.releaseIp(releasedIp))
          const knoxId = url.searchParams.get('knoxId')
          if (knoxId === user.knoxId) throw new RequestError(400, '본인은 삭제할 수 없습니다.')
          return send(res, 200, access.remove(knoxId))
        }
      }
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
        const change = await readJson(req)
        requireEditable(user, change, store.read())
        return send(res, 200, { version: store.apply(change).version })
      }
      send(res, 404, { message: '없는 주소입니다.' })
    } catch (error) {
      if (error instanceof RequestError) return send(res, error.status, { message: error.message })
      console.error('[api]', error)
      send(res, 500, { message: '서버에서 저장 파일을 처리하지 못했습니다.' })
    }
  }
}
