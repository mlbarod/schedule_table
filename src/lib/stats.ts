import { STATUS_TYPES, type StatusType } from '../data/shifts'
import type { Employee, Schedule } from '../types'
import { eachDate } from './calendar'
import { addDays, addMonths } from './dates'
import { isOffDay } from './holidays'

export type StatusCounts = Record<StatusType, number>

const mapStatus = <T>(create: () => T) =>
  Object.fromEntries(STATUS_TYPES.map((type) => [type, create()])) as Record<StatusType, T>

/**
 * 해당 날짜의 상태별 인원수. 한 사람은 하루에 한 상태만 가진다.
 * 평일은 입력이 없는 사람과 특근을, 주말·공휴일은 특근만 근무로 센다.
 */
export function countByDate(employees: Employee[], schedule: Schedule, date: string): StatusCounts {
  const counts = mapStatus(() => 0)
  const isOff = isOffDay(date)
  for (const { id } of employees) {
    const shift = schedule[id]?.[date]
    if (shift === '특근' || (!shift && !isOff)) counts.근무 += 1
    else if (shift) counts[shift] += 1
  }
  return counts
}

/** 근무는 평일 하루 평균 인원, 나머지는 그 달에 하루라도 있는 인원수 */
export function countByMonth(
  employees: Employee[],
  schedule: Schedule,
  months: string[],
): Record<StatusType, number[]> {
  const result = mapStatus<number[]>(() => [])
  for (const month of months) {
    const dates = eachDate(`${month}-01`, addDays(`${addMonths(month, 1)}-01`, -1))
    const workdays = dates.filter((date) => !isOffDay(date))
    const working = workdays.reduce((sum, date) => sum + countByDate(employees, schedule, date).근무, 0)
    for (const type of STATUS_TYPES) {
      result[type].push(
        type === '근무'
          ? Math.round((working / workdays.length) * 10) / 10
          : employees.filter(({ id }) => dates.some((date) => schedule[id]?.[date] === type)).length,
      )
    }
  }
  return result
}
