import { useCallback, useEffect, useRef, useState } from 'react'
import { EMPLOYEES } from '../data/employees'
import { createMockSchedule } from '../data/schedules'
import {
  fetchData,
  initializeData,
  RejectedError,
  sendChange,
  type CellEdit,
  type Change,
  type ScheduleData,
} from '../lib/api'
import { toDateKey, toMonthKey } from '../lib/dates'
import { resolveMove, type RunMove } from '../lib/runs'
import { loadBrowserData } from '../lib/storage'
import type { CellChange, Employee, Schedule, ShiftType } from '../types'

/** 다른 사람의 변경을 확인하는 간격 */
const POLL_INTERVAL = 10_000
/** 저장이나 불러오기에 실패했을 때 다시 시도하는 간격 */
const RETRY_INTERVAL = 3_000

export type SaveStatus = 'saved' | 'saving' | 'error'

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function applyCells(schedule: Schedule, cells: CellEdit[]): Schedule {
  const next = { ...schedule }
  for (const id of new Set(cells.map(({ employeeId }) => employeeId))) next[id] = { ...next[id] }
  for (const { employeeId, date, to } of cells) {
    if (to) next[employeeId][date] = to
    else delete next[employeeId][date]
  }
  return next
}

/** 화면에 먼저 반영하고, 바뀐 내용만 순서대로 서버에 보낸다. */
export function useSchedule() {
  const [data, setData] = useState<ScheduleData | null>(null)
  const [lastChange, setLastChange] = useState<CellChange | null>(null)
  const [status, setStatus] = useState<SaveStatus>('saved')
  const [loadFailed, setLoadFailed] = useState(false)
  /** 서버가 거절한 변경에 대한 안내. id가 바뀔 때마다 새 안내다. */
  const [rejection, setRejection] = useState<{ id: number; text: string } | null>(null)

  // 콜백을 다시 만들지 않고 최신 값을 읽어 행 memo를 유지한다.
  const latest = useRef<ScheduleData | null>(null)
  const queue = useRef<Change[]>([])
  const isSending = useRef(false)

  const replace = useCallback((next: ScheduleData) => {
    latest.current = next
    setData(next)
  }, [])

  /** 저장 대기 중인 내용이 없을 때만 서버 내용으로 바꾼다. */
  const refresh = useCallback(async () => {
    if (!latest.current || queue.current.length > 0) return
    const result = await fetchData(latest.current.version)
    if (typeof result !== 'string' && queue.current.length === 0) replace(result)
  }, [replace])

  const flush = useCallback(async () => {
    if (isSending.current) return
    isSending.current = true
    setStatus('saving')
    while (queue.current.length > 0) {
      try {
        const version = await sendChange(queue.current[0])
        queue.current.shift()
        // 사이에 다른 사람의 변경이 있었다면 버전을 올리지 않아, 다음 확인 때 불러온다.
        if (latest.current && version === latest.current.version + 1) latest.current.version = version
        setStatus('saving')
      } catch (error) {
        if (error instanceof RejectedError) {
          // 뒤에 쌓인 변경도 어긋난 화면을 기준으로 한 것이므로 함께 취소하고 서버 내용을 보여준다.
          queue.current = []
          latest.current!.version = 0
          setRejection({ id: Date.now(), text: `${error.message} 최신 내용을 불러왔습니다.` })
        } else {
          setStatus('error')
          await wait(RETRY_INTERVAL)
        }
      }
    }
    isSending.current = false
    setStatus('saved')
    if (latest.current?.version === 0) refresh().catch(() => {})
  }, [refresh])

  const commit = useCallback(
    (next: Pick<ScheduleData, 'employees' | 'schedule'>, change: Change) => {
      replace({ ...next, version: latest.current!.version })
      queue.current.push(change)
      void flush()
    },
    [replace, flush],
  )

  useEffect(() => {
    let isActive = true
    const load = async () => {
      while (isActive) {
        try {
          let result = await fetchData(0)
          if (result === 'empty') {
            const month = toMonthKey(toDateKey(new Date()))
            result = await initializeData(
              loadBrowserData() ?? { employees: EMPLOYEES, schedule: createMockSchedule(EMPLOYEES, month) },
            )
          }
          if (isActive && typeof result !== 'string') replace(result)
          return
        } catch {
          if (isActive) setLoadFailed(true)
          await wait(RETRY_INTERVAL)
        }
      }
    }
    void load()

    const poll = () => {
      if (!document.hidden) refresh().catch(() => {})
    }
    const timer = setInterval(poll, POLL_INTERVAL)
    const warnUnsaved = (event: BeforeUnloadEvent) => {
      if (queue.current.length > 0) event.preventDefault()
    }
    window.addEventListener('focus', poll)
    window.addEventListener('beforeunload', warnUnsaved)
    return () => {
      isActive = false
      clearInterval(timer)
      window.removeEventListener('focus', poll)
      window.removeEventListener('beforeunload', warnUnsaved)
    }
  }, [refresh, replace])

  const commitCells = useCallback(
    (cells: CellEdit[], change: Omit<CellChange, 'seq'>) => {
      const { employees, schedule } = latest.current!
      commit({ employees, schedule: applyCells(schedule, cells) }, { type: 'cells', cells })
      setLastChange((previous) => ({ ...change, seq: (previous?.seq ?? 0) + 1 }))
    },
    [commit],
  )

  const setShifts = useCallback(
    (employeeId: string, dates: string[], shift: ShiftType | null) => {
      const shifts = latest.current!.schedule[employeeId]
      const cells = dates
        .map((date) => ({ employeeId, date, from: shifts?.[date] ?? null, to: shift }))
        .filter(({ from, to }) => from !== to)
      if (cells.length === 0) return
      commitCells(cells, { employeeId, dates: cells.map(({ date }) => date), kind: 'set' })
    },
    [commitCells],
  )

  /** 옮길 수 없으면 아무것도 바꾸지 않고 null을, 옮기면 새 날짜 목록을 반환한다. */
  const moveRun = useCallback(
    (move: RunMove): string[] | null => {
      const { schedule } = latest.current!
      const shift = schedule[move.fromEmployeeId]?.[move.dates[0]]
      const { targets, isAllowed } = resolveMove(schedule, move)
      if (!shift || !isAllowed) return null
      const isSameRow = move.fromEmployeeId === move.toEmployeeId
      const cells: CellEdit[] = [
        ...move.dates
          .filter((date) => !(isSameRow && targets.includes(date)))
          .map((date) => ({ employeeId: move.fromEmployeeId, date, from: shift, to: null })),
        ...targets
          .filter((date) => !(isSameRow && move.dates.includes(date)))
          .map((date) => ({ employeeId: move.toEmployeeId, date, from: null, to: shift })),
      ]
      commitCells(cells, { employeeId: move.toEmployeeId, dates: targets, kind: 'drop' })
      return targets
    },
    [commitCells],
  )

  /** 같은 id가 있으면 수정하고 없으면 맨 아래에 추가한다. */
  const saveEmployee = useCallback(
    (employee: Employee) => {
      const { employees, schedule } = latest.current!
      const isNew = !employees.some(({ id }) => id === employee.id)
      const next = isNew
        ? [...employees, employee]
        : employees.map((item) => (item.id === employee.id ? employee : item))
      commit({ employees: next, schedule }, { type: 'saveEmployee', employee, isNew })
    },
    [commit],
  )

  /** 직원과 해당 직원의 모든 일정을 삭제한다. */
  const removeEmployee = useCallback(
    (employeeId: string) => {
      const { employees, schedule } = latest.current!
      const { [employeeId]: _removed, ...rest } = schedule
      commit(
        { employees: employees.filter(({ id }) => id !== employeeId), schedule: rest },
        { type: 'removeEmployee', employeeId },
      )
    },
    [commit],
  )

  return { data, loadFailed, lastChange, status, rejection, setShifts, moveRun, saveEmployee, removeEmployee }
}

export type ScheduleStore = ReturnType<typeof useSchedule>
