import { SHIFT_TYPES } from '../data/shifts'
import type { Employee, Schedule, ShiftType } from '../types'

export type ShiftCounts = Record<ShiftType, number>

/** 해당 날짜의 근무 유형별 인원수. 한 사람은 하루에 한 유형만 가진다. */
export function countByDate(employees: Employee[], schedule: Schedule, date: string): ShiftCounts {
  const counts = Object.fromEntries(SHIFT_TYPES.map((type) => [type, 0])) as ShiftCounts
  for (const { id } of employees) {
    const shift = schedule[id]?.[date]
    if (shift) counts[shift] += 1
  }
  return counts
}

export const sumCounts = (counts: ShiftCounts) =>
  SHIFT_TYPES.reduce((sum, type) => sum + counts[type], 0)

/** 월별로 해당 근무가 하루라도 있는 인원수. 같은 사람이 여러 날이어도 한 명으로 센다. */
export function countPeopleByMonth(
  employees: Employee[],
  schedule: Schedule,
  months: string[],
): Record<ShiftType, number[]> {
  const result = Object.fromEntries(
    SHIFT_TYPES.map((type) => [type, months.map(() => 0)]),
  ) as Record<ShiftType, number[]>
  for (const { id } of employees) {
    const seen = new Set<string>()
    for (const [date, shift] of Object.entries(schedule[id] ?? {})) {
      const index = months.indexOf(date.slice(0, 7))
      if (!shift || index < 0 || seen.has(`${shift}${index}`)) continue
      seen.add(`${shift}${index}`)
      result[shift][index] += 1
    }
  }
  return result
}
