import { getMonthDays } from '../lib/calendar'
import { addMonths } from '../lib/dates'
import type { Employee, Schedule, ShiftType } from '../types'

// 평일에 순서대로 배치할 예시 패턴 (null은 빈 셀)
const PATTERN: (ShiftType | null)[] = [
  '재택', '재택', '재택', null, '특근', '특근', null, '연차', '연차', null, '교육', '교육',
  '교육', null, null, '출장', '출장', '출장', null, '특근', null, '재충전', null,
]

/** 기준 월과 앞뒤 한 달의 Mock 일정을 만든다. 같은 입력에는 항상 같은 결과를 낸다. */
export function createMockSchedule(employees: Employee[], month: string): Schedule {
  const weekdays = [-1, 0, 1]
    .flatMap((offset) => getMonthDays(addMonths(month, offset)))
    .filter((day) => !day.isOff)

  return Object.fromEntries(
    employees.map((employee, row) => {
      const shifts: Schedule[string] = {}
      weekdays.forEach((day, index) => {
        const shift = PATTERN[(index + row * 5) % PATTERN.length]
        if (shift) shifts[day.date] = shift
      })
      return [employee.id, shifts]
    }),
  )
}
