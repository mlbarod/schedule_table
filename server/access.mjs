import fs from 'node:fs'
import path from 'node:path'
import { parseKnoxId, RequestError, writeJson } from './store.mjs'

/**
 * 접속 기준정보(access.json)를 관리한다.
 * { "users": [{ "knoxId": "hong.gildong", "isAdmin": false, "ips": ["10.0.0.1"] }] }
 * IP 하나는 한 knox_id에만 속하고, knox_id 하나는 여러 IP를 가질 수 있다.
 */
export function createAccess(dataDir) {
  const file = path.join(dataDir, 'access.json')

  // 요청마다 파일을 읽어, 명령어나 편집기로 바꾼 내용도 재시작 없이 반영한다.
  const read = () => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).users : [])
  const write = (users) => writeJson(file, { users }, 2)

  const findByIp = (ip) => read().find((user) => user.ips.includes(ip)) ?? null

  /** 처음 접속한 IP를 허용된 knox_id에 연결한다. 이미 연결된 IP는 바꾸지 않는다. */
  function register(ip, input) {
    const users = read()
    const linked = users.find((user) => user.ips.includes(ip))
    if (linked) return linked
    const knoxId = parseKnoxId(input)
    const user = users.find((item) => item.knoxId === knoxId)
    if (!user) throw new RequestError(403, '접속이 허용되지 않은 knox_id입니다. 관리자에게 등록을 요청하세요.')
    user.ips.push(ip)
    write(users)
    return user
  }

  /** 없으면 추가하고, 있으면 관리자 여부만 바꾼다. */
  function save(input, isAdmin) {
    const knoxId = parseKnoxId(input)
    const users = read()
    const user = users.find((item) => item.knoxId === knoxId)
    if (user) user.isAdmin = isAdmin
    else users.push({ knoxId, isAdmin, ips: [] })
    write(users)
    return users
  }

  function remove(knoxId) {
    const users = read().filter((user) => user.knoxId !== knoxId)
    write(users)
    return users
  }

  /** IP 연결을 끊는다. 그 IP에서는 다음 접속 때 knox_id를 다시 입력해야 한다. */
  function releaseIp(ip) {
    const users = read().map((user) => ({ ...user, ips: user.ips.filter((item) => item !== ip) }))
    write(users)
    return users
  }

  return { read, findByIp, register, save, remove, releaseIp }
}
