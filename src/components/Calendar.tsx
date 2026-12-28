import {
  memo,
  useMemo,
  useRef,
  type CSSProperties,
  type DragEvent,
  type KeyboardEvent,
  type RefObject,
} from 'react'
import { COUNTED_SHIFTS, SHIFT_CLASS } from '../data/shifts'
import { useDragScroll } from '../hooks/useDragScroll'
import { eachDate, type CalendarDay } from '../lib/calendar'
import { diffDays, formatDay, formatMonth, toMonthKey } from '../lib/dates'
import { getRun, resolveMove, type RunMove } from '../lib/runs'
import type { CellChange, CellRef, Employee, Schedule, ShiftType } from '../types'
import { ShiftBar } from './ShiftBar'
import { ShiftLabel } from './ShiftLabel'

interface RowProps {
  employee: Employee
  /** 이 직원의 근무를 수정할 수 있는지 */
  isEditable: boolean
  /** 직원 정보를 수정할 수 있는지 */
  isManageable: boolean
  days: CalendarDay[]
  shifts: Schedule[string] | undefined
  today: string
  /** Tab 키로 들어올 때 처음 포커스할 날짜 */
  tabDate: string
  shiftFilter: ShiftType | ''
  /** 이 행에서 마지막 변경이 일어난 경우에만 값이 있다. */
  change: CellChange | null
}

const dayClass = (day: CalendarDay, today: string) =>
  `${day.isOff ? ' is-off' : ''}${day.isMonthStart ? ' is-month-start' : ''}${day.date === today ? ' is-today' : ''}`

const countStyle = (index: number) => ({ '--index': index }) as CSSProperties

const EmployeeRow = memo(function EmployeeRow(props: RowProps) {
  const { employee, isEditable, isManageable, days, shifts, today, tabDate, shiftFilter, change } = props

  // 오늘이 속한 연도에 캘린더에 표시된 개수 (예정된 일정 포함)
  const year = today.slice(0, 4)
  const counts = useMemo(() => {
    const entries = Object.entries(shifts ?? {}).filter(([date]) => date.startsWith(year))
    return COUNTED_SHIFTS.map((type) => ({ type, count: entries.filter(([, shift]) => shift === type).length }))
  }, [shifts, year])

  // 묶음마다 화면에 그려지는 첫 셀에서 막대를 한 번만 그린다.
  const renderBar = (index: number) => {
    const { date } = days[index]
    const shift = shifts?.[date]
    if (!shift || (index > 0 && shifts[days[index - 1].date] === shift)) return null
    const run = getRun(shifts, date)!
    const changed = change?.dates.some((item) => item >= run.start && item <= run.end) ? change : null
    return (
      <ShiftBar
        key={changed?.seq}
        run={run}
        before={diffDays(run.start, date)}
        dimmed={shiftFilter !== '' && shiftFilter !== shift}
        change={changed?.kind}
      />
    )
  }

  const editId = isManageable ? employee.id : undefined
  return (
    <tr data-readonly={isEditable ? undefined : ''}>
      <td className="task-cell" data-edit={editId} title={employee.task}>
        {employee.task}
      </td>
      <th scope="row" className="name-cell" data-edit={editId}>
        <button className="name-button" title={isManageable ? '직원 정보 수정' : undefined} disabled={!isManageable}>
          <span className="avatar" aria-hidden>
            {employee.name[0]}
          </span>
          <span className="name-text">
            <span className="name">{employee.name}</span>
            <span className="department">{employee.department}</span>
            <span className="name-counts">{counts.map(({ type, count }) => `${type[0]}${count}`).join(' ')}</span>
          </span>
        </button>
      </th>
      {counts.map(({ type, count }, index) => (
        <td
          key={type}
          className={`count-cell ${SHIFT_CLASS[type]}${count === 0 ? ' is-zero' : ''}`}
          style={countStyle(index)}
          data-count={type}
          aria-label={`${employee.name} ${year}년 ${type} ${count}개`}
        >
          {count}
        </td>
      ))}
      <td className="spacer" />
      {days.map((day, index) => {
        const shift = shifts?.[day.date]
        return (
          <td
            key={day.date}
            className={`cell${dayClass(day, today)}`}
            data-employee={employee.id}
            data-date={day.date}
            data-filled={shift ? '' : undefined}
            draggable={shift && isEditable ? true : undefined}
            tabIndex={day.date === tabDate ? 0 : -1}
            aria-label={`${employee.name} ${formatDay(day.date)} ${shift ?? '일정 없음'}`}
          >
            {renderBar(index)}
          </td>
        )
      })}
      <td className="spacer" />
    </tr>
  )
})

const findCell = (target: EventTarget) => (target as Element).closest<HTMLElement>('td[data-date]')
const toCellRef = (cell: HTMLElement): CellRef => ({
  employeeId: cell.dataset.employee!,
  date: cell.dataset.date!,
})

/** 같은 행에서 주어진 날짜에 해당하는, 현재 그려진 셀 */
function findCells(cell: HTMLElement, dates: string[]): Element[] {
  const targets = new Set(dates)
  return [...cell.parentElement!.children].filter((item) =>
    targets.has((item as HTMLElement).dataset.date ?? ''),
  )
}

interface Props {
  scrollerRef: RefObject<HTMLDivElement | null>
  days: CalendarDay[]
  dayWidth: number
  /** 그리지 않은 앞뒤 날짜가 차지하는 폭(px) */
  before: number
  after: number
  employees: Employee[]
  schedule: Schedule
  today: string
  shiftFilter: ShiftType | ''
  lastChange: CellChange | null
  canEdit: (employee?: Employee) => boolean
  onScroll: () => void
  onOpenCell: (element: HTMLElement, cell: CellRef) => void
  /** 관리자에게만 있다. */
  onEditEmployee?: (employeeId: string) => void
  onClearCell: (cell: CellRef) => void
  onMove: (move: RunMove) => void
}

export function Calendar(props: Props) {
  const { days, employees, canEdit, schedule, today, shiftFilter, lastChange } = props
  const tableRef = useRef<HTMLTableElement>(null)
  const dragScroll = useDragScroll()
  // 드래그 표시는 dragover마다 다시 렌더링하지 않도록 DOM 속성으로만 관리한다.
  const drag = useRef<{
    from: CellRef
    dates: string[]
    sources: Element[]
    over: HTMLElement | null
    marked: Element[]
    isAllowed: boolean
  } | null>(null)

  const months = useMemo(() => {
    const counts = new Map<string, number>()
    for (const { date } of days) {
      const month = toMonthKey(date)
      counts.set(month, (counts.get(month) ?? 0) + 1)
    }
    return [...counts]
  }, [days])

  const toMove = (cell: HTMLElement): RunMove => {
    const { from, dates } = drag.current!
    const to = toCellRef(cell)
    return {
      fromEmployeeId: from.employeeId,
      dates,
      toEmployeeId: to.employeeId,
      offset: diffDays(from.date, to.date),
    }
  }

  const setDropTarget = (cell: HTMLElement | null) => {
    const current = drag.current
    if (!current || current.over === cell) return
    current.marked.forEach((item) => item.removeAttribute('data-drop'))
    current.over = cell
    current.marked = []
    current.isAllowed = false
    if (!cell) return
    const move = toMove(cell)
    if (move.offset === 0 && move.toEmployeeId === move.fromEmployeeId) return
    const { targets, isAllowed: isFree } = resolveMove(schedule, move)
    const isAllowed = isFree && canEdit(employees.find(({ id }) => id === move.toEmployeeId))
    current.isAllowed = isAllowed
    current.marked = findCells(cell, targets)
    current.marked.forEach((item) => item.setAttribute('data-drop', isAllowed ? 'allow' : 'deny'))
  }

  const endDrag = () => {
    if (!drag.current) return
    setDropTarget(null)
    drag.current.sources.forEach((item) => item.removeAttribute('data-drag-source'))
    tableRef.current?.removeAttribute('data-dragging')
    drag.current = null
  }

  const handleDragStart = (event: DragEvent) => {
    const cell = findCell(event.target)
    const from = cell && toCellRef(cell)
    const run = from && getRun(schedule[from.employeeId], from.date)
    if (!run) return
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', cell.getAttribute('aria-label') ?? '')
    const bar = cell.parentElement!.querySelector(`[data-run="${run.start}"]`)
    if (bar) {
      const rect = bar.getBoundingClientRect()
      event.dataTransfer.setDragImage(bar, event.clientX - rect.left, event.clientY - rect.top)
    }
    const dates = eachDate(run.start, run.end)
    const current = { from, dates, sources: findCells(cell, dates), over: null, marked: [], isAllowed: false }
    drag.current = current
    // 드래그 이미지가 만들어진 뒤에 원본을 흐리게 바꾼다.
    requestAnimationFrame(() => {
      if (drag.current !== current) return
      current.sources.forEach((item) => item.setAttribute('data-drag-source', ''))
      tableRef.current?.setAttribute('data-dragging', '')
    })
  }

  const handleDragOver = (event: DragEvent) => {
    if (!drag.current) return
    setDropTarget(findCell(event.target))
    // 옮길 수 있는 자리에서만 드롭을 허용한다. 나머지는 브라우저가 원래 자리로 되돌린다.
    if (drag.current.isAllowed) {
      event.preventDefault()
      event.dataTransfer.dropEffect = 'move'
    }
  }

  const handleDrop = (event: DragEvent) => {
    const cell = findCell(event.target)
    if (!drag.current || !cell) return
    event.preventDefault()
    const move = toMove(cell)
    // 원본 셀이 사라지면 dragend가 오지 않을 수 있어 여기서 먼저 정리한다.
    endDrag()
    props.onMove(move)
  }

  const handleKeyDown = (event: KeyboardEvent) => {
    const cell = findCell(event.target)
    if (!cell) return
    const row = cell.parentElement as HTMLTableRowElement
    const column = (cell as HTMLTableCellElement).cellIndex
    let next: Element | null | undefined
    switch (event.key) {
      case 'ArrowLeft':
        next = cell.previousElementSibling
        break
      case 'ArrowRight':
        next = cell.nextElementSibling
        break
      case 'ArrowUp':
        next = (row.previousElementSibling as HTMLTableRowElement | null)?.cells[column]
        break
      case 'ArrowDown':
        next = (row.nextElementSibling as HTMLTableRowElement | null)?.cells[column]
        break
      case 'Enter':
      case ' ':
        props.onOpenCell(cell, toCellRef(cell))
        break
      case 'Delete':
      case 'Backspace':
        if (cell.draggable) props.onClearCell(toCellRef(cell))
        break
      default:
        return
    }
    event.preventDefault()
    if (next?.matches('td[data-date]')) (next as HTMLElement).focus()
  }

  const tabDate = today >= days[0].date && today <= days[days.length - 1].date ? today : days[days.length >> 1].date
  const spacerBefore = { width: props.before, minWidth: props.before }
  const spacerAfter = { width: props.after, minWidth: props.after }

  return (
    <div
      className="calendar-scroller"
      ref={props.scrollerRef}
      style={{ '--day-width': `${props.dayWidth}px` } as CSSProperties}
      onScroll={props.onScroll}
      {...dragScroll}
    >
      <table
        ref={tableRef}
        className="calendar"
        aria-label="근무 캘린더"
        onClick={(event) => {
          const cell = findCell(event.target)
          if (cell) return props.onOpenCell(cell, toCellRef(cell))
          const editId = (event.target as Element).closest<HTMLElement>('[data-edit]')?.dataset.edit
          if (editId) props.onEditEmployee?.(editId)
        }}
        onKeyDown={handleKeyDown}
        onDragStartCapture={handleDragStart}
        onDragOver={handleDragOver}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropTarget(null)
        }}
        onDrop={handleDrop}
        onDragEndCapture={endDrag}
        // 드래그 중에는 pointermove가 오지 않으므로, 왔다면 이미 끝난 드래그다.
        onPointerMove={endDrag}
      >
        <thead>
          <tr>
            <th scope="col" rowSpan={2} className="corner-cell task-cell">
              업무
            </th>
            <th scope="col" rowSpan={2} className="corner-cell name-head">
              직원
            </th>
            <th scope="colgroup" colSpan={COUNTED_SHIFTS.length} className="corner-cell count-head">
              {today.slice(0, 4)}년 개수
            </th>
            <td rowSpan={2} className="spacer" style={spacerBefore} />
            {months.map(([month, count]) => (
              <th key={month} scope="colgroup" colSpan={count} className="month-cell">
                <span className="month-cell-label">{formatMonth(month)}</span>
              </th>
            ))}
            <td rowSpan={2} className="spacer" style={spacerAfter} />
          </tr>
          <tr>
            {COUNTED_SHIFTS.map((type, index) => (
              <th
                key={type}
                scope="col"
                className={`corner-cell count-cell ${SHIFT_CLASS[type]}`}
                style={countStyle(index)}
              >
                <ShiftLabel shift={type} />
              </th>
            ))}
            {days.map((day) => (
              <th
                key={day.date}
                scope="col"
                className={`day-cell${dayClass(day, today)}`}
                aria-current={day.date === today ? 'date' : undefined}
              >
                <span className="day-number">{day.day}</span>
                <span className="day-weekday">{day.date === today ? '오늘' : day.weekday}</span>
                {day.holiday && <span className="day-holiday">{day.holiday}</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {employees.map((employee) => (
            <EmployeeRow
              key={employee.id}
              employee={employee}
              isEditable={canEdit(employee)}
              isManageable={props.onEditEmployee !== undefined}
              days={days}
              shifts={schedule[employee.id]}
              today={today}
              tabDate={tabDate}
              shiftFilter={shiftFilter}
              change={lastChange?.employeeId === employee.id ? lastChange : null}
            />
          ))}
        </tbody>
      </table>
      {employees.length === 0 && <p className="empty">조건에 맞는 직원이 없습니다.</p>}
    </div>
  )
}
