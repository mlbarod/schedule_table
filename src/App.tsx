import { AnimatePresence, domAnimation, LazyMotion, MotionConfig } from 'motion/react'
import * as m from 'motion/react-m'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AccessDialog } from './components/AccessDialog'
import { Calendar } from './components/Calendar'
import { Dashboard } from './components/Dashboard'
import { EmployeeDialog } from './components/EmployeeDialog'
import { Header } from './components/Header'
import { Login } from './components/Login'
import { RegisterDialog } from './components/RegisterDialog'
import { ShiftPopover } from './components/ShiftPopover'
import { Summary } from './components/Summary'
import { Toast, type ToastMessage } from './components/Toast'
import { Toolbar, type Filters } from './components/Toolbar'
import { useSchedule, type ScheduleStore } from './hooks/useSchedule'
import { useTimeline } from './hooks/useTimeline'
import { useToday } from './hooks/useToday'
import { fetchMe, RejectedError, type ScheduleData } from './lib/api'
import { formatDay, toMonthKey } from './lib/dates'
import { MAX_DATE, MIN_DATE } from './lib/holidays'
import type { CellRef, Employee, Me, ShiftType } from './types'

const NO_FILTERS: Filters = { query: '', department: '', shift: '' }

/** 접속한 IP의 사용자를 확인한 뒤 화면을 연다. */
export function App() {
  // undefined는 확인 중, null은 등록되지 않은 IP
  const [me, setMe] = useState<Me | null>()
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let timer = 0
    const load = () =>
      fetchMe().then(setMe, (reason) => {
        if (reason instanceof RejectedError) return setError(reason.message)
        setError('서버에 연결하지 못했습니다. 다시 시도하는 중입니다.')
        timer = window.setTimeout(load, 3_000)
      })
    void load()
    return () => clearTimeout(timer)
  }, [])

  if (me) return <Main me={me} />
  if (me === null) return <Login onDone={setMe} />
  return (
    <p className="loading" role="status">
      {error ?? '불러오는 중입니다.'}
    </p>
  )
}

function Main({ me }: { me: Me }) {
  const store = useSchedule()
  if (store.data) return <Workspace me={me} store={store} data={store.data} />
  return (
    <p className="loading" role="status">
      {store.loadFailed ? '서버에 연결하지 못했습니다. 다시 시도하는 중입니다.' : '불러오는 중입니다.'}
    </p>
  )
}

function Workspace({ me, store, data }: { me: Me; store: ScheduleStore; data: ScheduleData }) {
  const today = useToday()
  const { employees, schedule } = data
  const { lastChange, status, rejection, setShifts, moveRun, saveEmployee, removeEmployee } = store
  const [filters, setFilters] = useState<Filters>(NO_FILTERS)
  const [selected, setSelected] = useState<{ id: number; anchor: HTMLElement; cell: CellRef } | null>(null)
  const [isRegistering, setIsRegistering] = useState(false)
  const [editing, setEditing] = useState<{ employee?: Employee } | null>(null)
  const [isManagingAccess, setIsManagingAccess] = useState(false)
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const popoverId = useRef(0)
  const scrollerRef = useRef<HTMLDivElement>(null)

  const timeline = useTimeline(scrollerRef, today)
  const { month } = timeline

  // 서버도 같은 기준으로 다시 확인한다.
  const canEdit = (employee?: Employee) => me.isAdmin || employee?.knoxId === me.knoxId
  const editableEmployees = employees.filter(canEdit)

  const departments = useMemo(
    () => [...new Set(employees.map((employee) => employee.department ?? ''))].filter(Boolean),
    [employees],
  )
  // 선택한 부서의 마지막 직원이 사라지면 전체 부서로 되돌린다.
  const department = departments.includes(filters.department) ? filters.department : ''

  const scopedEmployees = useMemo(() => {
    const query = filters.query.trim()
    return employees.filter(
      (employee) =>
        employee.name.includes(query) && (!department || employee.department === department),
    )
  }, [employees, filters.query, department])

  const visibleEmployees = useMemo(() => {
    if (!filters.shift) return scopedEmployees
    return scopedEmployees.filter(({ id }) =>
      Object.values(schedule[id] ?? {}).some((shift) => shift === filters.shift),
    )
  }, [scopedEmployees, filters.shift, schedule])

  useEffect(() => {
    if (rejection) setToast(rejection)
  }, [rejection])

  const closePopover = useCallback(() => setSelected(null), [])
  const clearToast = useCallback(() => setToast(null), [])
  const notify = (text: string) => setToast({ id: Date.now(), text })
  const findEmployee = (id: string) => employees.find((employee) => employee.id === id)
  const describe = (employeeId: string, dates: string[]) => {
    const name = findEmployee(employeeId)?.name
    if (dates.length === 1) return `${name} ${formatDay(dates[0])}`
    return `${name} ${formatDay(dates[0])} ~ ${formatDay(dates[dates.length - 1])} 중 ${dates.length}일`
  }

  const applyShift = (employeeId: string, dates: string[], shift: ShiftType | null) => {
    setShifts(employeeId, dates, shift)
    if (!shift) notify(`${describe(employeeId, dates)} 일정을 삭제했습니다.`)
    else if (dates.length > 1) notify(`${describe(employeeId, dates)} ${shift} 일정을 지정했습니다.`)
  }

  const handleRegister = ({ employeeId, date }: CellRef, shift: ShiftType): string | null => {
    const existing = schedule[employeeId]?.[date]
    if (existing) return `이미 '${existing}' 일정이 있습니다. 변경하려면 캘린더에서 해당 셀을 클릭하세요.`
    setShifts(employeeId, [date], shift)
    timeline.revealDate(date)
    notify(`${describe(employeeId, [date])} ${shift} 일정을 등록했습니다.`)
    return null
  }

  const handleSaveEmployee = (employee: Employee) => {
    const isNew = !findEmployee(employee.id)
    saveEmployee(employee)
    setEditing(null)
    notify(`${employee.name} 직원을 ${isNew ? '추가' : '수정'}했습니다.`)
    if (isNew) {
      // 필터에 가려지지 않게 하고, 맨 아래에 추가된 행을 보여준다.
      setFilters(NO_FILTERS)
      requestAnimationFrame(() => scrollerRef.current?.scrollTo({ top: scrollerRef.current.scrollHeight }))
    }
  }

  const handleDeleteEmployee = (employee: Employee) => {
    removeEmployee(employee.id)
    setEditing(null)
    notify(`${employee.name} 직원을 삭제했습니다.`)
  }

  const selectedEmployee = selected && findEmployee(selected.cell.employeeId)

  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">
        <m.div
          className="app"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
        >
          <Header
            month={month}
            canGoPrevious={month > toMonthKey(MIN_DATE)}
            canGoNext={month < toMonthKey(MAX_DATE)}
            status={status}
            onMoveMonth={timeline.moveMonth}
            onToday={() => timeline.scrollToToday()}
            knoxId={me.knoxId}
            onRegister={editableEmployees.length > 0 ? () => setIsRegistering(true) : undefined}
            onManageAccess={me.isAdmin ? () => setIsManagingAccess(true) : undefined}
          />
          <main className="content">
            <Summary employees={scopedEmployees} schedule={schedule} month={month} today={today} />
            <section className="card">
              <Toolbar
                filters={{ ...filters, department }}
                departments={departments}
                count={visibleEmployees.length}
                onChange={setFilters}
                onAddEmployee={me.isAdmin ? () => setEditing({}) : undefined}
              />
              <Calendar
                scrollerRef={scrollerRef}
                days={timeline.days}
                dayWidth={timeline.dayWidth}
                before={timeline.before}
                after={timeline.after}
                onScroll={timeline.sync}
                employees={visibleEmployees}
                schedule={schedule}
                today={today}
                shiftFilter={filters.shift}
                lastChange={lastChange}
                canEdit={canEdit}
                onOpenCell={(anchor, cell) => {
                  if (!canEdit(findEmployee(cell.employeeId))) return notify('본인 근무만 수정할 수 있습니다.')
                  setSelected(
                    selected?.anchor === anchor ? null : { id: ++popoverId.current, anchor, cell },
                  )
                }}
                onEditEmployee={me.isAdmin ? (id) => setEditing({ employee: findEmployee(id) }) : undefined}
                onClearCell={({ employeeId, date }) => applyShift(employeeId, [date], null)}
                onMove={(move) => {
                  const moved = moveRun(move)
                  if (moved) notify(`${describe(move.toEmployeeId, moved)}로 이동했습니다.`)
                }}
              />
            </section>
            <Dashboard employees={employees} schedule={schedule} month={month} today={today} />
          </main>
        </m.div>

        <AnimatePresence>
          {selected && selectedEmployee && (
            <ShiftPopover
              key={selected.id}
              anchor={selected.anchor}
              cell={selected.cell}
              employee={selectedEmployee}
              shifts={schedule[selected.cell.employeeId]}
              onSelect={(dates, shift) => applyShift(selected.cell.employeeId, dates, shift)}
              onClose={closePopover}
            />
          )}
        </AnimatePresence>

        {isRegistering && (
          <RegisterDialog
            employees={editableEmployees}
            defaultDate={today}
            onSubmit={handleRegister}
            onClose={() => setIsRegistering(false)}
          />
        )}
        {editing && (
          <EmployeeDialog
            employee={editing.employee}
            employees={employees}
            shiftCount={Object.values(schedule[editing.employee?.id ?? ''] ?? {}).filter(Boolean).length}
            onSave={handleSaveEmployee}
            onDelete={handleDeleteEmployee}
            onClose={() => setEditing(null)}
          />
        )}
        {isManagingAccess && (
          <AccessDialog me={me} employees={employees} onClose={() => setIsManagingAccess(false)} />
        )}
        <Toast toast={toast} onDone={clearToast} />
      </MotionConfig>
    </LazyMotion>
  )
}
