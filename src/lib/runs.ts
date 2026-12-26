import type { Schedule, ShiftType } from '../types'
import { addDays, diffDays } from './dates'
import { MAX_DATE, MIN_DATE } from './holidays'

type Shifts = Schedule[string] | undefined

/** 같은 근무가 이어지는 날짜 묶음 */
export interface ShiftRun {
  shift: ShiftType
  start: string
  end: string
  length: number
}

export function getRun(shifts: Shifts, date: string): ShiftRun | null {
  const shift = shifts?.[date]
  if (!shift) return null
  let start = date
  let end = date
  for (let next = addDays(start, -1); shifts[next] === shift; next = addDays(next, -1)) start = next
  for (let next = addDays(end, 1); shifts[next] === shift; next = addDays(next, 1)) end = next
  return { shift, start, end, length: diffDays(start, end) + 1 }
}

/** 근무 묶음을 다른 직원 또는 날짜로 옮기는 동작 */
export interface RunMove {
  fromEmployeeId: string
  dates: string[]
  toEmployeeId: string
  offset: number
}

/** 옮겨질 날짜와 이동 가능 여부. 대상이 비어 있거나 자기 자신의 자리일 때만 가능하다. */
export function resolveMove(schedule: Schedule, move: RunMove) {
  const targets = move.dates.map((date) => addDays(date, move.offset))
  const isSameRow = move.fromEmployeeId === move.toEmployeeId
  const isAllowed =
    !(isSameRow && move.offset === 0) &&
    targets.every(
      (date) =>
        date >= MIN_DATE &&
        date <= MAX_DATE &&
        (!schedule[move.toEmployeeId]?.[date] || (isSameRow && move.dates.includes(date))),
    )
  return { targets, isAllowed }
}
