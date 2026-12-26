import { useMemo } from 'react'
import { SHIFT_CLASS, SHIFT_TYPES } from '../data/shifts'
import type { Employee, Schedule, ShiftType } from '../types'

interface Props {
  employees: Employee[]
  schedule: Schedule
  month: string
  today: string
}

/** 근무 유형별 월 합계와 오늘 인원. 검색과 부서 필터가 적용된 직원만 집계한다. */
export function Summary({ employees, schedule, month, today }: Props) {
  const counts = useMemo(() => {
    const result = Object.fromEntries(
      SHIFT_TYPES.map((type) => [type, { total: 0, today: 0 }]),
    ) as Record<ShiftType, { total: number; today: number }>
    for (const { id } of employees) {
      for (const [date, shift] of Object.entries(schedule[id] ?? {})) {
        if (!shift) continue
        if (date.startsWith(month)) result[shift].total += 1
        if (date === today) result[shift].today += 1
      }
    }
    return result
  }, [employees, schedule, month, today])

  return (
    <section className="summary" aria-label="근무 현황 요약">
      {SHIFT_TYPES.map((type) => (
        <div key={type} className="stat" data-stat={type}>
          <span className="stat-label">
            <i className={`dot ${SHIFT_CLASS[type]}`} aria-hidden />
            {Number(month.slice(5))}월 {type}
          </span>
          <span className="stat-value">
            {counts[type].total}
            <small>건</small>
          </span>
          <span className="stat-sub">오늘 {counts[type].today}명</span>
        </div>
      ))}
    </section>
  )
}
