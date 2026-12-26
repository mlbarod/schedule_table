import { addDays, getWeekday } from './dates'

// 대한민국 관공서 공휴일. 2026년 개정으로 공휴일이 된 노동절과 제헌절을 포함한다.

/** 공휴일 정보를 제공하는 범위. 늘리려면 LUNAR에 연도를 추가한다. */
export const MIN_DATE = '2026-01-01'
export const MAX_DATE = '2035-12-31'

/** 음력 명절의 양력 날짜: [설날, 부처님오신날, 추석] */
const LUNAR: Record<string, [string, string, string]> = {
  2026: ['02-17', '05-24', '09-25'],
  2027: ['02-07', '05-13', '09-15'],
  2028: ['01-27', '05-02', '10-03'],
  2029: ['02-13', '05-20', '09-22'],
  2030: ['02-03', '05-09', '09-12'],
  2031: ['01-23', '05-28', '10-01'],
  2032: ['02-11', '05-16', '09-19'],
  2033: ['01-31', '05-06', '09-08'],
  2034: ['02-19', '05-25', '09-27'],
  2035: ['02-08', '05-15', '09-16'],
}

/** 규칙으로 계산할 수 없는 공휴일. 임시공휴일과 선거일이 확정되면 여기에 추가한다. */
const EXTRA: Record<string, string> = {
  '2026-06-03': '지방선거',
  '2028-04-12': '국회의원선거',
}

/**
 * 대체공휴일 적용 기준
 * - weekend: 토·일요일 또는 다른 공휴일과 겹칠 때
 * - sunday: 일요일 또는 다른 공휴일과 겹칠 때 (설날·추석 연휴)
 * - none: 적용하지 않음
 */
type SubstituteRule = 'weekend' | 'sunday' | 'none'

function buildHolidays(year: string): Map<string, string> {
  const holidays = new Map<string, string>()
  const lunar = LUNAR[year]
  if (!lunar) return holidays

  const [seollal, buddha, chuseok] = lunar.map((monthDay) => `${year}-${monthDay}`)
  const base: [date: string, name: string, rule: SubstituteRule][] = [
    [`${year}-01-01`, '신정', 'none'],
    [addDays(seollal, -1), '설날 연휴', 'sunday'],
    [seollal, '설날', 'sunday'],
    [addDays(seollal, 1), '설날 연휴', 'sunday'],
    [`${year}-03-01`, '삼일절', 'weekend'],
    [`${year}-05-01`, '노동절', 'weekend'],
    [`${year}-05-05`, '어린이날', 'weekend'],
    [buddha, '부처님오신날', 'weekend'],
    [`${year}-06-06`, '현충일', 'none'],
    [`${year}-07-17`, '제헌절', 'weekend'],
    [`${year}-08-15`, '광복절', 'weekend'],
    [addDays(chuseok, -1), '추석 연휴', 'sunday'],
    [chuseok, '추석', 'sunday'],
    [addDays(chuseok, 1), '추석 연휴', 'sunday'],
    [`${year}-10-03`, '개천절', 'weekend'],
    [`${year}-10-09`, '한글날', 'weekend'],
    [`${year}-12-25`, '성탄절', 'weekend'],
  ]

  const needsSubstitute: string[] = []
  for (const [date, name, rule] of base) {
    const weekday = getWeekday(date)
    const overlaps =
      holidays.has(date) || weekday === 0 || (rule === 'weekend' && weekday === 6)
    if (rule !== 'none' && overlaps) needsSubstitute.push(date)
    holidays.set(date, holidays.has(date) ? `${holidays.get(date)}·${name}` : name)
  }
  for (const [date, name] of Object.entries(EXTRA)) {
    if (date.startsWith(year)) holidays.set(date, name)
  }

  // 겹친 날 이후 주말도 공휴일도 아닌 첫 번째 날이 대체공휴일이다.
  for (const date of needsSubstitute.sort()) {
    let next = addDays(date, 1)
    while (holidays.has(next) || getWeekday(next) % 6 === 0) next = addDays(next, 1)
    holidays.set(next, '대체공휴일')
  }
  return holidays
}

const cache = new Map<string, Map<string, string>>()

export function getHolidayName(dateKey: string): string | undefined {
  const year = dateKey.slice(0, 4)
  if (!cache.has(year)) cache.set(year, buildHolidays(year))
  return cache.get(year)!.get(dateKey)
}

/** 주말 또는 공휴일 */
export const isOffDay = (dateKey: string) =>
  getWeekday(dateKey) % 6 === 0 || getHolidayName(dateKey) !== undefined
