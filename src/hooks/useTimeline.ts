import { useCallback, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { getDays } from '../lib/calendar'
import { addDays, addMonths, diffDays, toMonthKey } from '../lib/dates'
import { MAX_DATE, MIN_DATE } from '../lib/holidays'

/** 한 화면에 보여줄 일수 */
const DAYS_PER_SCREEN = 31
/** 31일을 넣으면 이보다 좁아지는 작은 화면에서는 COMPACT_DAY_WIDTH로 고정하고 스크롤한다. */
const MIN_DAY_WIDTH = 28
const COMPACT_DAY_WIDTH = 56
const TOTAL_DAYS = diffDays(MIN_DATE, MAX_DATE) + 1
/** 화면 양쪽에 미리 그려 둘 일수 */
const BUFFER = 14
/** 이 일수만큼 스크롤될 때마다 그릴 범위를 갱신한다. */
const CHUNK = 7
const DAYS_BEFORE_TODAY = 7

const toIndex = (date: string) => diffDays(MIN_DATE, date)
const toDate = (index: number) => addDays(MIN_DATE, index)
const clampIndex = (index: number) => Math.max(0, Math.min(index, TOTAL_DAYS - 1))
const getPinnedWidth = (scroller: HTMLElement) => parseFloat(getComputedStyle(scroller).scrollPaddingLeft)

function fitDayWidth(scroller: HTMLElement): number {
  const width = Math.floor((scroller.clientWidth - getPinnedWidth(scroller)) / DAYS_PER_SCREEN)
  return width >= MIN_DAY_WIDTH ? width : COMPACT_DAY_WIDTH
}

/** 전체 기간을 하나의 가로 스크롤로 다루되, 화면 근처의 날짜만 그린다. */
export function useTimeline(scrollerRef: RefObject<HTMLDivElement | null>, today: string) {
  const [position, setPosition] = useState(() => {
    const index = clampIndex(toIndex(today) - DAYS_BEFORE_TODAY)
    return { chunk: Math.floor(index / CHUNK), month: toMonthKey(toDate(index)) }
  })
  const [dayWidth, setDayWidth] = useState(36)
  // 칸 폭이 바뀌어도 왼쪽 끝 날짜를 유지하기 위해 기억한다.
  const firstDate = useRef('')
  // 버튼을 연달아 누르면 스크롤이 끝나기 전에도 다음 달로 이어서 이동한다.
  const pending = useRef({ date: '', until: 0 })

  /** 고정 컬럼 폭과 실제 컬럼 폭의 차이. 업무 컬럼이 고정되지 않는 모바일에서만 0보다 크다. */
  const measure = useCallback(() => {
    const scroller = scrollerRef.current!
    const pinned = getPinnedWidth(scroller)
    const lead = scroller.querySelector<HTMLElement>('.spacer')!.offsetLeft - pinned
    return { scroller, lead, width: scroller.clientWidth - pinned }
  }, [scrollerRef])

  const getFirstDate = useCallback(() => {
    const { scroller, lead } = measure()
    return toDate(clampIndex(Math.floor((scroller.scrollLeft - lead) / dayWidth + 0.5)))
  }, [measure, dayWidth])

  const sync = useCallback(() => {
    const date = getFirstDate()
    firstDate.current = date
    const next = { chunk: Math.floor(toIndex(date) / CHUNK), month: toMonthKey(date) }
    setPosition((previous) =>
      previous.chunk === next.chunk && previous.month === next.month ? previous : next,
    )
  }, [getFirstDate])

  useLayoutEffect(() => {
    const scroller = scrollerRef.current!
    const observer = new ResizeObserver(() => setDayWidth(fitDayWidth(scroller)))
    setDayWidth(fitDayWidth(scroller))
    observer.observe(scroller)
    return () => observer.disconnect()
  }, [scrollerRef])

  /** 해당 날짜를 왼쪽 끝에 맞춘다. */
  const scrollToDate = (date: string, isSmooth = true) => {
    firstDate.current = date
    const { scroller, lead } = measure()
    const isReduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    const left = lead + clampIndex(toIndex(date)) * dayWidth
    if (!isSmooth || isReduced) return scroller.scrollTo({ left, behavior: 'instant' })
    // 먼 거리는 근처까지 바로 이동하고 마지막 구간만 부드럽게 움직인다.
    const distance = left - scroller.scrollLeft
    const maxDistance = scroller.clientWidth
    if (Math.abs(distance) > maxDistance) {
      scroller.scrollTo({ left: left - Math.sign(distance) * maxDistance, behavior: 'instant' })
    }
    scroller.scrollTo({ left, behavior: 'smooth' })
  }

  const scrollToToday = (isSmooth = true) => {
    const fits = (DAYS_BEFORE_TODAY + 1) * dayWidth <= measure().width
    scrollToDate(addDays(today, fits ? -DAYS_BEFORE_TODAY : -2), isSmooth)
  }

  /** 이미 보이는 날짜면 움직이지 않는다. */
  const revealDate = (date: string) => {
    const offset = diffDays(getFirstDate(), date)
    if (offset < 0 || (offset + 1) * dayWidth > measure().width) scrollToDate(addDays(date, -2))
  }

  const moveMonth = (offset: 1 | -1) => {
    const first = pending.current.until > Date.now() ? pending.current.date : getFirstDate()
    const monthStart = `${toMonthKey(first)}-01`
    // 월 중간에서 이전을 누르면 먼저 그 달의 1일로 간다.
    const target =
      offset === -1 && first !== monthStart ? monthStart : `${addMonths(toMonthKey(first), offset)}-01`
    pending.current = { date: target, until: Date.now() + 500 }
    scrollToDate(target)
  }

  useLayoutEffect(() => {
    if (firstDate.current) scrollToDate(firstDate.current, false)
    else scrollToToday(false)
  }, [dayWidth])

  const { chunk, month } = position
  const range = useMemo(() => {
    const start = clampIndex(chunk * CHUNK - BUFFER)
    const end = clampIndex(chunk * CHUNK + CHUNK + Math.ceil(window.innerWidth / dayWidth) + BUFFER)
    return {
      days: getDays(toDate(start), toDate(end)),
      before: start * dayWidth,
      after: (TOTAL_DAYS - 1 - end) * dayWidth,
    }
  }, [chunk, dayWidth])

  return { ...range, dayWidth, month, sync, scrollToToday, revealDate, moveMonth }
}
