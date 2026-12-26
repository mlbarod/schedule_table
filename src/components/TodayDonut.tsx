import { useState } from 'react'
import { SHIFT_CLASS, SHIFT_TYPES } from '../data/shifts'
import { sumCounts, type ShiftCounts } from '../lib/stats'
import type { ShiftType } from '../types'

const RADIUS = 64
const CIRCUMFERENCE = 2 * Math.PI * RADIUS
const GAP = 2.5

export function TodayDonut({ counts, total }: { counts: ShiftCounts; total: number }) {
  const [active, setActive] = useState<ShiftType | null>(null)
  const registered = sumCounts(counts)
  const items = SHIFT_TYPES.map((type) => ({ label: type, className: SHIFT_CLASS[type], count: counts[type] }))
  const visible = items.filter(({ count }) => count > 0)
  const focused = visible.find(({ label }) => label === active)
  const percent = (count: number) => (total ? Math.round((count / total) * 100) : 0)

  let offset = 0
  return (
    <div className="donut" onMouseLeave={() => setActive(null)}>
      <svg
        viewBox="0 0 160 160"
        role="img"
        aria-label={`전체 ${total}명 중 등록 ${registered}명. ${visible.map(({ label, count }) => `${label} ${count}명`).join(', ')}`}
      >
        {/* 일정이 없는 인원은 바탕 고리로 남는다. */}
        <circle className="donut-track" cx="80" cy="80" r={RADIUS} />
        {visible.map(({ label, className, count }) => {
          const length = (count / total) * CIRCUMFERENCE
          const gap = visible.length > 1 ? GAP : 0
          const start = offset
          offset += length
          return (
            <circle
              key={label}
              className={`donut-arc ${className}${active && active !== label ? ' is-faded' : ''}`}
              cx="80"
              cy="80"
              r={RADIUS}
              strokeDasharray={`${length - gap} ${CIRCUMFERENCE - length + gap}`}
              strokeDashoffset={-start}
              onMouseEnter={() => setActive(label)}
            />
          )
        })}
        <text x="80" y="78" className="donut-value">
          {focused ? focused.count : registered}
          <tspan className="donut-unit">명</tspan>
        </text>
        <text x="80" y="98" className="donut-caption">
          {focused ? `${focused.label} ${percent(focused.count)}%` : `전체 ${total}명 중`}
        </text>
      </svg>
      <ul className="donut-legend">
        {items.map(({ label, className, count }) => (
          <li
            key={label}
            className={count === 0 ? 'is-zero' : undefined}
            onMouseEnter={() => setActive(count ? label : null)}
          >
            <i className={`dot ${className}`} aria-hidden />
            {label}
            <strong>{count}명</strong>
          </li>
        ))}
      </ul>
    </div>
  )
}
