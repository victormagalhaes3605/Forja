import {
  addDays,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
  subDays,
} from 'date-fns'
import { ptBR } from 'date-fns/locale'

export function toISODate(date: Date): string {
  return format(date, 'yyyy-MM-dd')
}

export function fromISODate(value: string): Date {
  return parseISO(value)
}

export function todayISO(): string {
  return toISODate(new Date())
}

export function formatShortDate(value: string): string {
  return format(parseISO(value), 'dd MMM', { locale: ptBR })
}

export function formatLongDate(value: string): string {
  return format(parseISO(value), "EEEE, dd 'de' MMMM", { locale: ptBR })
}

export function formatMonthYear(date: Date): string {
  return format(date, 'MMMM yyyy', { locale: ptBR })
}

export function formatWeekdayShort(date: Date): string {
  return format(date, 'EEEEEE', { locale: ptBR })
}

export function lastNDates(days: number, end: Date = new Date()): string[] {
  return Array.from({ length: days }, (_, index) => toISODate(subDays(end, days - 1 - index)))
}

export function buildMonthGrid(month: Date): Date[] {
  const start = startOfWeek(startOfMonth(month), { weekStartsOn: 0 })
  const end = endOfWeek(endOfMonth(month), { weekStartsOn: 0 })
  const days: Date[] = []
  let cursor = start
  while (cursor <= end) {
    days.push(cursor)
    cursor = addDays(cursor, 1)
  }
  return days
}

export function isDayInMonth(date: Date, month: Date): boolean {
  return isSameMonth(date, month)
}

export { ptBR }
