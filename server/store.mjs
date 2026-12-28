import fs from 'node:fs'
import path from 'node:path'

const ID = /^[a-z0-9-]{1,40}$/i
const DATE = /^\d{4}-\d{2}-\d{2}$/

/** 요청 내용이 잘못됐거나(400) 다른 사람이 먼저 바꾼 경우(409) */
export class RequestError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

const check = (condition, message) => {
  if (!condition) throw new RequestError(400, message)
}
const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value)
const isShift = (value) => value === null || (typeof value === 'string' && value.length > 0 && value.length <= 10)

const KNOX_ID = /^[a-z0-9._-]{1,50}$/

/** 대소문자와 앞뒤 공백을 구분하지 않는다. */
export function parseKnoxId(input) {
  const knoxId = typeof input === 'string' ? input.trim().toLowerCase() : ''
  check(KNOX_ID.test(knoxId), 'knox_id는 @ 앞부분만 영문, 숫자, 점(.), 밑줄(_), 하이픈(-)으로 입력하세요.')
  return knoxId
}

/** 저장 도중 서버가 꺼져도 파일이 깨지지 않도록 임시 파일에 쓴 뒤 교체한다. */
export function writeJson(file, data, indent) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const temporary = `${file}.tmp`
  const handle = fs.openSync(temporary, 'w')
  try {
    fs.writeFileSync(handle, JSON.stringify(data, null, indent))
    fs.fsyncSync(handle)
  } finally {
    fs.closeSync(handle)
  }
  fs.renameSync(temporary, file)
}

/** 업무가 두 칸이던 때의 데이터는 하나로 합친다. */
const readTask = ({ task, task1, task2 }) => task ?? [task1, task2].filter(Boolean).join(' / ')

function parseEmployee(input) {
  check(isObject(input) && ID.test(input.id), '직원 정보가 올바르지 않습니다.')
  const employee = { id: input.id }
  for (const field of ['name', 'department']) {
    const value = input[field] ?? ''
    check(typeof value === 'string' && value.length <= 20, '직원 정보가 올바르지 않습니다.')
    employee[field] = value
  }
  employee.task = readTask(input)
  check(typeof employee.task === 'string' && employee.task.length <= 50, '직원 정보가 올바르지 않습니다.')
  if (input.knoxId) employee.knoxId = parseKnoxId(input.knoxId)
  check(employee.name.trim(), '이름이 비어 있습니다.')
  return employee
}

/** 직원과 일정을 JSON 파일 하나로 관리한다. 모든 처리가 동기라서 요청이 서로 섞이지 않는다. */
export function createStore(dataDir) {
  const file = path.join(dataDir, 'schedule.json')
  const backupDir = path.join(dataDir, 'backup')
  let cache = null
  let cachedAt = 0

  /** 파일이 없으면 null. 손상된 파일은 덮어쓰지 않도록 오류를 그대로 던진다. */
  function read() {
    const stat = fs.statSync(file, { throwIfNoEntry: false })
    if (!stat) return null
    // 백업 파일로 직접 되돌린 경우에도 재시작 없이 반영한다.
    if (!cache || stat.mtimeMs !== cachedAt) {
      cache = JSON.parse(fs.readFileSync(file, 'utf8'))
      cache.employees = cache.employees.map(({ task1, task2, ...employee }) => ({
        ...employee,
        task: readTask({ ...employee, task1, task2 }),
      }))
      cachedAt = stat.mtimeMs
    }
    return cache
  }

  /** 하루의 첫 변경 전에 그때까지의 내용을 남긴다. */
  function backup() {
    const now = new Date()
    const pad = (value) => String(value).padStart(2, '0')
    const day = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
    const target = path.join(backupDir, `schedule-${day}.json`)
    if (!fs.existsSync(file) || fs.existsSync(target)) return
    fs.mkdirSync(backupDir, { recursive: true })
    fs.copyFileSync(file, target)
  }

  function write(data) {
    backup()
    writeJson(file, data)
    cache = data
    cachedAt = fs.statSync(file).mtimeMs
  }

  /** 저장 파일이 아직 없을 때만 처음 내용을 등록한다. */
  function initialize(input) {
    if (read()) throw new RequestError(409, '이미 저장된 데이터가 있습니다.')
    check(isObject(input) && Array.isArray(input.employees) && isObject(input.schedule), '데이터 형식이 올바르지 않습니다.')
    const employees = input.employees.map(parseEmployee)
    const schedule = {}
    for (const { id } of employees) {
      const shifts = input.schedule[id] ?? {}
      check(isObject(shifts), '일정 형식이 올바르지 않습니다.')
      schedule[id] = {}
      for (const [date, shift] of Object.entries(shifts)) {
        check(DATE.test(date) && isShift(shift), '일정 형식이 올바르지 않습니다.')
        if (shift) schedule[id][date] = shift
      }
    }
    const data = { version: 1, employees, schedule }
    write(data)
    return data
  }

  /** 변경 하나를 적용한다. 하나라도 문제가 있으면 전체를 적용하지 않는다. */
  function apply(change) {
    const current = read()
    if (!current) throw new RequestError(409, '저장된 데이터가 없습니다.')
    check(isObject(change), '변경 내용이 올바르지 않습니다.')
    const next = structuredClone(current)
    const has = (id) => next.employees.some((employee) => employee.id === id)

    if (change.type === 'cells') {
      check(Array.isArray(change.cells) && change.cells.length > 0, '변경할 일정이 없습니다.')
      for (const { employeeId, date, from, to } of change.cells) {
        check(DATE.test(date) && isShift(from) && isShift(to), '일정 형식이 올바르지 않습니다.')
        if (!has(employeeId)) throw new RequestError(409, '이미 삭제된 직원입니다.')
        const shifts = (next.schedule[employeeId] ??= {})
        const saved = shifts[date] ?? null
        // 응답을 못 받아 같은 요청을 다시 보낸 경우(saved === to)는 허용한다.
        if (saved !== from && saved !== to) throw new RequestError(409, '다른 사람이 먼저 변경했습니다.')
        if (to) shifts[date] = to
        else delete shifts[date]
      }
    } else if (change.type === 'saveEmployee') {
      const employee = parseEmployee(change.employee)
      if (employee.knoxId && next.employees.some(({ id, knoxId }) => id !== employee.id && knoxId === employee.knoxId)) {
        throw new RequestError(409, '이미 다른 직원에게 등록된 knox_id입니다.')
      }
      const index = next.employees.findIndex(({ id }) => id === employee.id)
      if (index >= 0) next.employees[index] = employee
      else if (change.isNew) next.employees.push(employee)
      else throw new RequestError(409, '이미 삭제된 직원입니다.')
    } else if (change.type === 'removeEmployee') {
      check(typeof change.employeeId === 'string', '직원 정보가 올바르지 않습니다.')
      next.employees = next.employees.filter(({ id }) => id !== change.employeeId)
      if (Object.hasOwn(next.schedule, change.employeeId)) delete next.schedule[change.employeeId]
    } else {
      throw new RequestError(400, '알 수 없는 변경입니다.')
    }

    next.version = current.version + 1
    write(next)
    return next
  }

  /** 저장 폴더에 쓸 수 있고 저장 파일이 손상되지 않았는지 확인한다. */
  function isReady() {
    try {
      fs.mkdirSync(dataDir, { recursive: true })
      fs.accessSync(dataDir, fs.constants.R_OK | fs.constants.W_OK | fs.constants.X_OK)
      read()
      return true
    } catch {
      return false
    }
  }

  return { read, initialize, apply, isReady }
}
