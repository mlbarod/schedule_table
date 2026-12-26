import { useState } from 'react'
import { SHIFT_CLASS } from '../data/shifts'
import type { ShiftType } from '../types'

interface Props {
  shift: ShiftType
  /** 1~12월 인원수 */
  counts: number[]
  total: number
  /** 캘린더에 보이는 달 (0 ~ 11) */
  activeIndex: number
}

/** 한 근무 유형의 1~12월 인원. 연한 캡슐 전체가 전체 인원이다. */
export function MonthlyChart({ shift, counts, total, activeIndex }: Props) {
  const [hovered, setHovered] = useState<number | null>(null)
  const index = hovered ?? activeIndex

  return (
    <div className={`monthly ${SHIFT_CLASS[shift]}`}>
      <span className="stat-label">
        <i className="dot" aria-hidden />
        {shift}
      </span>
      <p className="monthly-value">
        <strong>{counts[index]}</strong> / {total}명<span>{index + 1}월</span>
      </p>
      <div
        className="monthly-bars"
        role="img"
        aria-label={counts.map((count, month) => `${month + 1}월 ${count}명`).join(', ')}
        onMouseLeave={() => setHovered(null)}
      >
        {counts.map((count, month) => (
          <span
            key={month}
            className={`monthly-bar${month === index ? ' is-active' : ''}`}
            onMouseEnter={() => setHovered(month)}
          >
            <span className="track">
              <i className="mark" style={{ height: `${total ? (count / total) * 100 : 0}%` }} />
            </span>
            {month + 1}
          </span>
        ))}
      </div>
    </div>
  )
}
