import type { AccessUser, Employee, Me, Schedule, ShiftType } from '../types'

export interface ScheduleData {
  version: number
  employees: Employee[]
  schedule: Schedule
}

export interface CellEdit {
  employeeId: string
  date: string
  /** 화면에서 보고 있던 값. 서버의 값과 다르면 다른 사람이 먼저 바꾼 것이다. */
  from: ShiftType | null
  to: ShiftType | null
}

export type Change =
  | { type: 'cells'; cells: CellEdit[] }
  | { type: 'saveEmployee'; employee: Employee; isNew: boolean }
  | { type: 'removeEmployee'; employeeId: string }

/** 서버가 변경을 받아들이지 않은 경우. 다시 보내도 결과가 같다. */
export class RejectedError extends Error {}

const TIMEOUT = 10_000

async function request(path: string, method: string, body?: unknown): Promise<Response> {
  const response = await fetch(path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(TIMEOUT),
  })
  if (response.status >= 500) throw new Error(`서버 오류 ${response.status}`)
  return response
}

async function requestJson<T>(path: string, method: string, body?: unknown): Promise<T> {
  const response = await request(path, method, body)
  const result = await response.json()
  if (!response.ok) throw new RejectedError(result.message)
  return result
}

/** 등록되지 않은 IP면 null */
export async function fetchMe(): Promise<Me | null> {
  const response = await request('/api/me', 'GET')
  if (response.status === 401) return null
  const result = await response.json()
  if (!response.ok) throw new RejectedError(result.message)
  return result
}

export const registerMe = (knoxId: string) => requestJson<Me>('/api/me', 'POST', { knoxId })

export const fetchUsers = () => requestJson<AccessUser[]>('/api/users', 'GET')
export const saveUser = (user: Me) => requestJson<AccessUser[]>('/api/users', 'POST', user)
export const removeUser = (knoxId: string) =>
  requestJson<AccessUser[]>(`/api/users?knoxId=${encodeURIComponent(knoxId)}`, 'DELETE')
export const releaseIp = (ip: string) => requestJson<AccessUser[]>(`/api/users?ip=${encodeURIComponent(ip)}`, 'DELETE')

/** 새 내용이 없으면 'same', 서버에 저장된 내용이 아직 없으면 'empty' */
export async function fetchData(version: number): Promise<ScheduleData | 'same' | 'empty'> {
  const response = await request(`/api/data?version=${version}`, 'GET')
  if (response.status === 204) return 'same'
  if (response.status === 404) return 'empty'
  // 사용하던 중에 접속 권한이 해제되면 knox_id 입력 화면으로 돌아간다.
  if (response.status === 401) location.reload()
  if (!response.ok) throw new Error(`불러오기 실패 ${response.status}`)
  return response.json()
}

/** 다른 사람이 먼저 등록했으면 그 내용을 불러온다. */
export async function initializeData(data: Omit<ScheduleData, 'version'>): Promise<ScheduleData> {
  const response = await request('/api/data', 'PUT', data)
  if (response.ok) return response.json()
  const saved = await fetchData(0)
  if (typeof saved === 'string') throw new Error('데이터를 등록하지 못했습니다.')
  return saved
}

export async function sendChange(change: Change): Promise<number> {
  return (await requestJson<{ version: number }>('/api/changes', 'POST', change)).version
}
