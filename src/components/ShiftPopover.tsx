import { Trash2 } from 'lucide-react'
import { useIsPresent } from 'motion/react'
import * as m from 'motion/react-m'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { SHIFT_CLASS, SHIFT_TYPES } from '../data/shifts'
import { eachDate } from '../lib/calendar'
import { isOffDay, MAX_DATE, MIN_DATE } from '../lib/holidays'
import { getRun } from '../lib/runs'
import type { CellRef, Employee, Schedule, ShiftType } from '../types'
import { ShiftLabel } from './ShiftLabel'

const WIDTH = 312
const HEIGHT = 302
const GAP = 6
const MARGIN = 8
const COLUMNS = 3

interface Props {
  anchor: HTMLElement
  cell: CellRef
  employee: Employee
  shifts: Schedule[string] | undefined
  onSelect: (dates: string[], shift: ShiftType | null) => void
  onClose: () => void
}

export function ShiftPopover({ anchor, cell, employee, shifts, onSelect, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  // 닫히는 애니메이션 중에는 false. 이때 남은 감지기가 새로 열린 팝업을 닫지 않게 한다.
  const isPresent = useIsPresent()
  // 묶인 근무를 클릭하면 묶음 전체 기간으로 시작한다.
  const [run] = useState(() => getRun(shifts, cell.date))
  const [start, setStart] = useState(run?.start ?? cell.date)
  const [end, setEnd] = useState(run?.end ?? cell.date)
  // 휴일이 포함된 묶음이면 휴일도 함께 바뀌도록 제외를 끈다.
  const [skipOffDays, setSkipOffDays] = useState(
    () => !run || run.length === 1 || !eachDate(run.start, run.end).some(isOffDay),
  )

  const isValid = start >= MIN_DATE && end <= MAX_DATE && start <= end
  const isRange = isValid && start !== end
  const dates = useMemo(() => {
    if (!isValid) return []
    const all = eachDate(start, end)
    return isRange && skipOffDays ? all.filter((date) => !isOffDay(date)) : all
  }, [start, end, isValid, isRange, skipOffDays])
  const filledCount = dates.filter((date) => shifts?.[date]).length
  const current = dates.every((date) => shifts?.[date] === shifts?.[dates[0]]) ? shifts?.[dates[0]] : null

  const rect = anchor.getBoundingClientRect()
  const left = Math.max(
    MARGIN,
    Math.min(rect.left + rect.width / 2 - WIDTH / 2, window.innerWidth - WIDTH - MARGIN),
  )
  const opensUp = rect.bottom + GAP + HEIGHT > window.innerHeight - MARGIN
  const top = opensUp ? Math.max(MARGIN, rect.top - GAP - HEIGHT) : rect.bottom + GAP

  useLayoutEffect(() => {
    if (!isPresent) return
    const popover = ref.current!
    const initial =
      popover.querySelector<HTMLElement>('[aria-pressed="true"]') ?? popover.querySelector('button')
    initial?.focus({ preventScroll: true })
  }, [isPresent])

  // 적용될 셀을 캘린더에 표시한다.
  useLayoutEffect(() => {
    if (!isPresent) return
    const targets = new Set(dates)
    const cells = [...anchor.parentElement!.children].filter((element) =>
      targets.has((element as HTMLElement).dataset.date ?? ''),
    )
    cells.forEach((element) => element.setAttribute('data-open', ''))
    return () => cells.forEach((element) => element.removeAttribute('data-open'))
  }, [anchor, dates, isPresent])

  useEffect(() => {
    if (!isPresent) return
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node
      // 같은 셀을 다시 누르는 경우는 셀의 click 처리에서 닫는다.
      if (!ref.current?.contains(target) && !anchor.contains(target)) onClose()
    }
    // 셀 포커스로 생긴 스크롤 이벤트는 팝업이 열린 뒤에 도착할 수 있으므로 실제로 움직였을 때만 닫는다.
    const opened = anchor.getBoundingClientRect()
    const handleScroll = () => {
      const now = anchor.getBoundingClientRect()
      if (now.left !== opened.left || now.top !== opened.top) onClose()
    }
    document.addEventListener('pointerdown', handlePointerDown)
    window.addEventListener('scroll', handleScroll, true)
    window.addEventListener('resize', onClose)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      window.removeEventListener('scroll', handleScroll, true)
      window.removeEventListener('resize', onClose)
    }
  }, [anchor, isPresent, onClose])

  const closeAndRestoreFocus = () => {
    onClose()
    anchor.focus({ preventScroll: true })
  }

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      closeAndRestoreFocus()
      return
    }
    // 날짜 입력에서는 방향키가 날짜를 바꾸므로 버튼에서만 이동에 사용한다.
    if (!(event.target instanceof HTMLButtonElement)) return
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLUMNS, ArrowDown: COLUMNS }[event.key]
    if (!step) return
    event.preventDefault()
    const buttons = [...ref.current!.querySelectorAll<HTMLElement>('button:not(:disabled)')]
    const index = buttons.indexOf(event.target) + step
    buttons[Math.max(0, Math.min(index, buttons.length - 1))].focus()
  }

  const select = (shift: ShiftType | null) => {
    onSelect(dates, shift)
    closeAndRestoreFocus()
  }

  return createPortal(
    <m.div
      ref={ref}
      className="popover"
      role="dialog"
      aria-label={`${employee.name} 근무 유형 선택`}
      style={{ left, top, width: WIDTH, height: HEIGHT, transformOrigin: opensUp ? 'bottom' : 'top' }}
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, pointerEvents: 'none' }}
      transition={{ duration: 0.15, ease: 'easeOut' }}
      onKeyDown={handleKeyDown}
    >
      <p className="popover-title">
        <strong>{employee.name}</strong> 근무 유형 선택
      </p>
      <div className="popover-range">
        <input
          className="field"
          type="date"
          aria-label="시작일"
          min={MIN_DATE}
          max={MAX_DATE}
          value={start}
          onChange={(event) => {
            const next = event.target.value
            setStart(next)
            if (next > end && next <= MAX_DATE) setEnd(next)
          }}
        />
        ~
        <input
          className="field"
          type="date"
          aria-label="종료일"
          min={start || MIN_DATE}
          max={MAX_DATE}
          value={end}
          onChange={(event) => setEnd(event.target.value)}
        />
      </div>
      <label className="popover-check">
        <input
          type="checkbox"
          checked={skipOffDays}
          onChange={(event) => setSkipOffDays(event.target.checked)}
        />
        여러 날 선택 시 주말·공휴일 제외
      </label>
      <div className="popover-options">
        {SHIFT_TYPES.map((type) => (
          <button
            key={type}
            aria-pressed={type === current}
            className={`option tile ${SHIFT_CLASS[type]}`}
            disabled={dates.length === 0}
            onClick={() => select(type)}
          >
            <ShiftLabel shift={type} />
          </button>
        ))}
      </div>
      <p className="popover-info" role="status">
        {!isValid && '시작일과 종료일을 확인하세요.'}
        {isValid && dates.length === 0 && '제외하고 남은 날짜가 없습니다.'}
        {isRange && dates.length > 0 && `${dates.length}일에 적용`}
        {isRange && filledCount > 0 && (
          <>
            {' · '}
            <strong>기존 일정 {filledCount}건이 바뀝니다</strong>
          </>
        )}
      </p>
      <button className="option-delete" disabled={filledCount === 0} onClick={() => select(null)}>
        <Trash2 size={14} aria-hidden />
        {isRange && filledCount > 0 ? `근무 유형 ${filledCount}건 삭제` : '근무 유형 삭제'}
      </button>
    </m.div>,
    document.body,
  )
}
