const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']
const pad = (value: number) => String(value).padStart(2, '0')

/** 로컬 시간 기준 YYYY-MM-DD. toISOString()은 UTC라서 한국에서는 하루가 밀릴 수 있다. */
export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function parseDateKey(dateKey: string): Date {
  const [year, month, day] = dateKey.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export const toMonthKey = (dateKey: string) => dateKey.slice(0, 7)

/** 0(일) ~ 6(토) */
export const getWeekday = (dateKey: string) => parseDateKey(dateKey).getDay()

export function addDays(dateKey: string, offset: number): string {
  const date = parseDateKey(dateKey)
  date.setDate(date.getDate() + offset)
  return toDateKey(date)
}

/** end - start (일) */
export const diffDays = (start: string, end: string) =>
  Math.round((parseDateKey(end).getTime() - parseDateKey(start).getTime()) / 86_400_000)

export function addMonths(month: string, offset: number): string {
  const [year, monthNumber] = month.split('-').map(Number)
  return toMonthKey(toDateKey(new Date(year, monthNumber - 1 + offset, 1)))
}

export function formatMonth(month: string): string {
  const [year, monthNumber] = month.split('-').map(Number)
  return `${year}년 ${monthNumber}월`
}

export const formatWeekday = (dateKey: string) => WEEKDAYS[getWeekday(dateKey)]

export function formatDay(dateKey: string): string {
  const [, month, day] = dateKey.split('-').map(Number)
  return `${month}월 ${day}일 (${formatWeekday(dateKey)})`
}
