import { useEffect, useState } from 'react'
import { toDateKey } from '../lib/dates'

/** 화면을 켜 둔 채 자정이 지나도 오늘 날짜와 표시 범위가 갱신되도록 한다. */
export function useToday(): string {
  const [today, setToday] = useState(() => toDateKey(new Date()))
  useEffect(() => {
    const refresh = () => setToday(toDateKey(new Date()))
    const timer = setInterval(refresh, 60_000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  return today
}
