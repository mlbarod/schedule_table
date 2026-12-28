import { memo, useMemo } from 'react'
import { STATUS_CLASS, STATUS_TYPES } from '../data/shifts'
import { getMonthDays } from '../lib/calendar'
import { formatDay, formatMonth } from '../lib/dates'
import { isOffDay } from '../lib/holidays'
import { countByDate, countByMonth } from '../lib/stats'
import type { Employee, Schedule } from '../types'
import { DailyChart } from './DailyChart'
import { MonthlyChart } from './MonthlyChart'
import { TodayDonut } from './TodayDonut'

interface Props {
  employees: Employee[]
  schedule: Schedule
  /** 캘린더에 보이는 달 */
  month: string
  today: string
}

export const Dashboard = memo(function Dashboard({ employees, schedule, month, today }: Props) {
  const total = employees.length
  const year = month.slice(0, 4)

  const todayCounts = useMemo(() => countByDate(employees, schedule, today), [employees, schedule, today])
  const daily = useMemo(() => {
    const days = getMonthDays(month)
    return { days, counts: days.map(({ date }) => countByDate(employees, schedule, date)) }
  }, [employees, schedule, month])
  const monthly = useMemo(() => {
    const months = Array.from({ length: 12 }, (_, index) => `${year}-${String(index + 1).padStart(2, '0')}`)
    return countByMonth(employees, schedule, months)
  }, [employees, schedule, year])

  return (
    <section className="dashboard" aria-label="대시보드">
      <article className="panel">
        <h2>오늘 근무 현황</h2>
        <p className="panel-note">
          {formatDay(today)} · {isOffDay(today) ? '휴일은 특근 인원만 근무' : '근무 입력이 없는 인원과 특근'}
        </p>
        <TodayDonut counts={todayCounts} total={total} />
      </article>

      <article className="panel">
        <h2>일별 근무 인원</h2>
        <p className="panel-note">{formatMonth(month)} · 막대 전체가 {total}명 · 휴일은 특근 인원만 근무</p>
        <ul className="chart-legend" aria-hidden>
          {STATUS_TYPES.map((type) => (
            <li key={type}>
              <i className={`dot ${STATUS_CLASS[type]}`} />
              {type}
            </li>
          ))}
        </ul>
        <DailyChart days={daily.days} counts={daily.counts} total={total} today={today} />
      </article>

      <article className="panel panel-wide">
        <h2>월별 근무 인원</h2>
        <p className="panel-note">
          {year}년 · 근무는 평일 하루 평균 인원, 나머지는 그 달에 하루라도 있는 인원
        </p>
        <div className="monthly-grid">
          {STATUS_TYPES.map((type) => (
            <MonthlyChart
              key={type}
              status={type}
              counts={monthly[type]}
              total={total}
              activeIndex={Number(month.slice(5)) - 1}
            />
          ))}
        </div>
      </article>
    </section>
  )
})
