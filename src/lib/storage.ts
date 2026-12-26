import type { Employee, Schedule, ShiftType } from '../types'

// 서버에 저장하기 전 버전이 브라우저에 남긴 데이터. 서버로 처음 옮길 때만 읽는다.
const SCHEDULE_KEY = 'schedule-table:v2'
const EMPLOYEES_KEY = 'schedule-table:employees:v2'
/** 이름이 바뀐 근무 유형 */
const RENAMED: Record<string, ShiftType> = { 자출: '특근', 휴무: '연차' }

export function loadBrowserData(): { employees: Employee[]; schedule: Schedule } | null {
  try {
    const employees = JSON.parse(localStorage.getItem(EMPLOYEES_KEY) ?? 'null') as Employee[] | null
    const schedule = JSON.parse(localStorage.getItem(SCHEDULE_KEY) ?? 'null') as Schedule | null
    if (!employees || !schedule) return null
    for (const shifts of Object.values(schedule)) {
      for (const [date, shift] of Object.entries(shifts)) {
        if (shift && RENAMED[shift]) shifts[date] = RENAMED[shift]
      }
    }
    return { employees, schedule }
  } catch {
    return null
  }
}
