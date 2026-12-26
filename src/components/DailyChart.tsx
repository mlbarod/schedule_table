import { useState } from 'react'
import { SHIFT_CLASS, SHIFT_TYPES } from '../data/shifts'
import type { CalendarDay } from '../lib/calendar'
import { formatDay } from '../lib/dates'
import { sumCounts, type ShiftCounts } from '../lib/stats'

interface Props {
  days: CalendarDay[]
  counts: ShiftCounts[]
  total: number
  today: string
}

/** 하루가 막대 하나. 연한 캡슐 전체가 전체 인원이다. */
export function DailyChart({ days, counts, total, today }: Props) {
  const [active, setActive] = useState<number | null>(null)

  return (
    <div className="daily" onMouseLeave={() => setActive(null)}>
        {days.map((day, index) => {
          const present = SHIFT_TYPES.filter((type) => counts[index][type] > 0)
          const registered = sumCounts(counts[index])
          const summary = present.map((type) => `${type} ${counts[index][type]}명`).join(', ')
          return (
            <div
              key={day.date}
              className={`daily-column${day.isOff ? ' is-off' : ''}${day.date === today ? ' is-today' : ''}`}
              role="img"
              aria-label={`${formatDay(day.date)} ${summary || '등록 없음'}`}
              onMouseEnter={() => setActive(index)}
            >
              <div className="track">
                {present.map((type) => (
                  <i
                    key={type}
                    className={`mark ${SHIFT_CLASS[type]}`}
                    style={{ height: `${(counts[index][type] / total) * 100}%` }}
                  />
                ))}
              </div>
              <span className="daily-day">{day.day}</span>
              {active === index && (
                <div className={`chart-tooltip${index > days.length / 2 ? ' is-left' : ''}`}>
                  <strong>
                    {formatDay(day.date)}
                    {day.holiday && ` ${day.holiday}`}
                  </strong>
                  {present.map((type) => (
                    <span key={type}>
                      <i className={`dot ${SHIFT_CLASS[type]}`} />
                      {type}
                      <b>{counts[index][type]}명</b>
                    </span>
                  ))}
                  <span className="chart-tooltip-total">
                    등록
                    <b>
                      {registered} / {total}명
                    </b>
                  </span>
                </div>
              )}
            </div>
          )
        })}
    </div>
  )
}
