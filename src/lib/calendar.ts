import { addDays, addMonths, formatWeekday } from './dates'
import { getHolidayName, isOffDay } from './holidays'

export interface CalendarDay {
  /** YYYY-MM-DD */
  date: string
  day: number
  weekday: string
  holiday?: string
  isOff: boolean
  isMonthStart: boolean
}

export function eachDate(start: string, end: string): string[] {
  const dates: string[] = []
  for (let date = start; date <= end; date = addDays(date, 1)) dates.push(date)
  return dates
}

export function getDays(start: string, end: string): CalendarDay[] {
  return eachDate(start, end).map((date) => {
    const day = Number(date.slice(8))
    return {
      date,
      day,
      weekday: formatWeekday(date),
      holiday: getHolidayName(date),
      isOff: isOffDay(date),
      isMonthStart: day === 1,
    }
  })
}

export const getMonthDays = (month: string) =>
  getDays(`${month}-01`, addDays(`${addMonths(month, 1)}-01`, -1))
