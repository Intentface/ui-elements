// wiki: wiki/server/genui-views.md
/**
 * The layout of a calendar, with no drawing in it: which days a month's grid
 * shows, and which events fall on each. Pure functions over rows and local
 * `Date`s, so the renderer, the Markdown export and the tests read one
 * answer. No dependency: the arithmetic a month, a week or a day needs is
 * small, and each view adds to this file rather than to a library's idea of
 * a view.
 *
 * Days are the reader's own: an event at 23:30 with a `+02:00` offset sits on
 * whichever calendar day that moment is where they are.
 */

/** A moment as a row holds it, read into the reader's time. */
export interface Moment {
  date: Date
  /** Written as a bare day: it has no time to show. */
  allDay: boolean
}

const WRITTEN_DAY = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T ])/
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/

/**
 * `2026-11-12`, `2026-11-12T10:00` (with an optional offset), or the same with
 * a space, as SQLite writes a datetime. Null for anything else, including a
 * day the calendar does not have: `Date` would turn February 30 into March.
 */
export function parseMoment(value: unknown): Moment | null {
  if (typeof value !== 'string') return null
  const text = value.trim()
  const parts = WRITTEN_DAY.exec(text)
  if (!parts) return null
  const [year, month, day] = parts.slice(1).map(Number)
  if (month < 1 || month > 12 || day < 1 || day > daysIn(year, month)) {
    return null
  }
  const allDay = DATE_ONLY.test(text)
  // A bare date is that calendar day wherever the reader is; `new Date` would
  // read it as midnight UTC, the day before anywhere west of Greenwich.
  const date = new Date(allDay ? `${text}T00:00` : text.replace(' ', 'T'))
  return Number.isNaN(date.getTime()) ? null : { date, allDay }
}

/**
 * A local day from its parts, at midnight. Every date this file builds comes
 * from here: `new Date(99, …)` means 1999, and a row may well say year 0099
 * (four digits is all the format asks), so the year is set as given. Parts
 * out of range roll over, as `Date`'s do: month 12 is next January.
 */
export function localDate(year: number, monthIndex: number, day: number): Date {
  const date = new Date(2000, 0, 1)
  date.setFullYear(year, monthIndex, day)
  return date
}

function daysIn(year: number, month: number): number {
  return localDate(year, month, 0).getDate()
}

const pad = (n: number, width = 2) => String(n).padStart(width, '0')

/** A local calendar day as `2026-11-12`: the key a day's events are filed under. */
export const dayKey = (date: Date): string =>
  `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

/** A month as the catalog writes it: `2026-11`. */
export interface YearMonth {
  year: number
  /** 1 to 12. */
  month: number
}

export const monthKey = ({ year, month }: YearMonth): string =>
  `${pad(year, 4)}-${pad(month)}`

export function parseMonth(value: unknown): YearMonth | null {
  const parts = typeof value === 'string' ? /^(\d{4})-(\d{2})$/.exec(value) : null
  if (!parts) return null
  const month = Number(parts[2])
  return month >= 1 && month <= 12 ? { year: Number(parts[1]), month } : null
}

export const monthOf = (date: Date): YearMonth => ({
  year: date.getFullYear(),
  month: date.getMonth() + 1,
})

/** The month `by` months away (negative for earlier). */
export function shiftMonth({ year, month }: YearMonth, by: number): YearMonth {
  return monthOf(localDate(year, month - 1 + by, 1))
}

/** Which columns of a row a calendar reads. */
export interface EventColumns {
  startBy?: string
  endBy?: string
  titleBy?: string
  kindBy?: string
}

/** One event, read from a row. */
export interface CalendarEntry {
  /** Its place in the rows it came from: a stable key, and the tie-break. */
  index: number
  title: string
  kind: string
  start: Date
  /** The last moment it covers. The start itself when the row gives no end. */
  end: Date
  /**
   * When it ends, as the row says. `end` is a moment earlier for an event
   * that ends on the stroke of midnight, so that it stays off the next day;
   * this is the midnight itself, which is where it is drawn to.
   */
  until: Date
  allDay: boolean
  /** The start and end as the row wrote them, for the Markdown export. */
  written: { start: string; end: string }
}

const cell = (value: unknown): string =>
  value === null || value === undefined ? '' : String(value)

/**
 * The rows that are events: those whose start reads as a moment. A row that
 * does not is left out rather than guessed at, and counted, so the calendar
 * can say that some rows are missing.
 */
export function readEvents(
  rows: readonly unknown[],
  columns: EventColumns = {},
): { events: CalendarEntry[]; skipped: number } {
  const { startBy = 'start', endBy = 'end', titleBy = 'title', kindBy } = columns
  const events: CalendarEntry[] = []
  let skipped = 0
  rows.forEach((row, index) => {
    const record =
      row && typeof row === 'object' && !Array.isArray(row)
        ? (row as Record<string, unknown>)
        : {}
    const start = parseMoment(record[startBy])
    if (!start) {
      skipped++
      return
    }
    const given = parseMoment(record[endBy])
    // An end before its start is a mistake in the data: show the event where
    // it starts instead of nowhere.
    const end = given && given.date >= start.date ? given : start
    // A timed event that ends on the stroke of midnight ended the day before.
    const last =
      !end.allDay && end.date > start.date && isMidnight(end.date)
        ? new Date(end.date.getTime() - 1)
        : end.date
    events.push({
      index,
      title: cell(record[titleBy]),
      kind: kindBy ? cell(record[kindBy]) : '',
      start: start.date,
      end: last,
      until: end.date,
      allDay: start.allDay,
      written: { start: cell(record[startBy]), end: cell(record[endBy]) },
    })
  })
  events.sort(byStart)
  return { events, skipped }
}

const isMidnight = (date: Date) =>
  date.getHours() === 0 && date.getMinutes() === 0 && date.getSeconds() === 0

const byStart = (a: CalendarEntry, b: CalendarEntry) =>
  a.start.getTime() - b.start.getTime() || a.index - b.index

/** An event on one of the days it covers. */
export interface PlacedEvent {
  entry: CalendarEntry
  /** This is the day it starts on: later days show it as continuing. */
  first: boolean
  /** It covers more than this day. */
  spans: boolean
}

export interface CalendarDay {
  /** `2026-11-12`. */
  key: string
  date: Date
  /** The day of the month, 1 to 31. */
  day: number
  /** In the month shown, not the tail of the one before or the head of the next. */
  inMonth: boolean
  today: boolean
  events: PlacedEvent[]
}

export interface MonthGrid {
  /** The columns, as JS weekdays (0 Sunday to 6 Saturday), in order. */
  weekdays: number[]
  weeks: CalendarDay[][]
}

export interface MonthGridOptions {
  month: YearMonth
  events: readonly CalendarEntry[]
  /** The JS weekday the week starts on: 1 for Monday (the default), 0 for Sunday. */
  weekStart?: number
  /** Monday to Friday only. */
  workWeek?: boolean
  today?: Date
}

/**
 * A month as whole weeks: the days before the 1st and after the last that
 * complete its first and last week are included, marked as outside it. Each
 * day carries the events that cover it: those that span days or have no time
 * first, then by start.
 */
export function monthGrid({
  month,
  events,
  weekStart = 1,
  workWeek = false,
  today = new Date(),
}: MonthGridOptions): MonthGrid {
  const weekdays = Array.from({ length: 7 }, (_, i) => (weekStart + i) % 7).filter(
    (weekday) => !workWeek || (weekday !== 0 && weekday !== 6),
  )
  const first = localDate(month.year, month.month - 1, 1)
  const last = localDate(month.year, month.month, 0)
  const lead = (first.getDay() - weekStart + 7) % 7
  const gridStart = shiftDays(first, -lead)
  // The last week runs on to its seventh day.
  const gridEnd = shiftDays(last, 6 - ((last.getDay() - weekStart + 7) % 7))
  const dayOf = dayReader(events, today, gridStart, gridEnd)

  const weeks: CalendarDay[][] = []
  for (let weekOf = gridStart; weekOf <= last; weekOf = shiftDays(weekOf, 7)) {
    const days = Array.from({ length: 7 }, (_, i) => {
      const date = shiftDays(weekOf, i)
      return dayOf(date, date.getMonth() === month.month - 1)
    }).filter((day) => weekdays.includes(day.date.getDay()))
    // A work week that holds none of the month (it began on a weekend) is
    // a row of other months' days: leave it out.
    if (days.some((day) => day.inMonth)) weeks.push(days)
  }
  return { weekdays, weeks }
}

/**
 * Reads a date between `from` and `to` (the days a view shows) as a
 * `CalendarDay` carrying the events that cover it.
 */
function dayReader(
  events: readonly CalendarEntry[],
  today: Date,
  from: Date,
  to: Date,
) {
  const byDay = eventsByDay(events, from, to)
  const todayKey = dayKey(today)
  return (date: Date, inMonth = true): CalendarDay => {
    const key = dayKey(date)
    return {
      key,
      date,
      day: date.getDate(),
      inMonth,
      today: key === todayKey,
      events: byDay.get(key) ?? [],
    }
  }
}

/** The day `by` days away (negative for earlier), at midnight. */
export function shiftDays(date: Date, by: number): Date {
  return localDate(date.getFullYear(), date.getMonth(), date.getDate() + by)
}

export interface DaysOptions {
  /** Any moment of the day shown, or of a day in the week shown. */
  day: Date
  events: readonly CalendarEntry[]
  weekStart?: number
  workWeek?: boolean
  today?: Date
}

/**
 * The week that holds `day`, as its days in order: seven, or Monday to Friday
 * for a work week (whichever day of that week was asked for).
 */
export function weekDays({
  day,
  events,
  weekStart = 1,
  workWeek = false,
  today = new Date(),
}: DaysOptions): CalendarDay[] {
  const lead = (day.getDay() - weekStart + 7) % 7
  const dayOf = dayReader(
    events,
    today,
    shiftDays(day, -lead),
    shiftDays(day, 6 - lead),
  )
  return Array.from({ length: 7 }, (_, i) => shiftDays(day, i - lead))
    .filter((date) => !workWeek || (date.getDay() !== 0 && date.getDay() !== 6))
    .map((date) => dayOf(date))
}

/** One day, with the events that cover it. */
export function oneDay({
  day,
  events,
  today = new Date(),
}: Pick<DaysOptions, 'day' | 'events' | 'today'>): CalendarDay {
  const date = shiftDays(day, 0)
  return dayReader(events, today, date, date)(date)
}

/**
 * Whether an event sits in the band above the hours instead of among them:
 * it has no time, or it covers more than one day (a timed event that runs
 * past midnight has no single column to be drawn in).
 */
export const isUntimed = (placed: PlacedEvent): boolean =>
  placed.spans || placed.entry.allDay

/** An event among a day's hours. */
export interface TimedBlock {
  entry: CalendarEntry
  /** Minutes from the day's midnight to where it starts and where it is drawn to. */
  from: number
  to: number
  /** Which of the side-by-side columns it takes, from 0, and how many there are. */
  column: number
  columns: number
}

/** The shortest an event is drawn: long enough to hold its title. */
export const MIN_BLOCK_MINUTES = 30
const DAY_MINUTES = 24 * 60

const minuteOf = (date: Date) => date.getHours() * 60 + date.getMinutes()

/**
 * A day's timed events, placed so that none covers another: events that
 * overlap sit side by side, each in the first column free when it starts, and
 * every event of one overlapping run is as wide as the run needs. Runs that
 * do not touch are laid out on their own, so one crowded hour does not narrow
 * the rest of the day.
 */
export function dayBlocks(day: CalendarDay): TimedBlock[] {
  const blocks: TimedBlock[] = []
  let run: TimedBlock[] = []
  // When each column of the run is free again.
  let free: number[] = []
  const close = () => {
    for (const block of run) block.columns = free.length
    run = []
    free = []
  }
  // By the time on the clock, which is what the grid's height measures. A
  // day's events come ordered by the instant they start, and on the day the
  // clocks go back an hour the two orders differ. The sort is stable, so
  // events that start together keep the order the day gave them.
  const timed = day.events
    .filter((placed) => !isUntimed(placed))
    .map(({ entry }) => ({ entry, from: minuteOf(entry.start) }))
    .sort((a, b) => a.from - b.from)
  for (const { entry, from } of timed) {
    // An event here starts and ends on this day, or ends on the stroke of the
    // next midnight: that one runs to the foot of the day, minute 1440.
    const ends =
      dayKey(entry.until) === dayKey(entry.start)
        ? minuteOf(entry.until)
        : DAY_MINUTES
    const to = Math.min(DAY_MINUTES, Math.max(ends, from + MIN_BLOCK_MINUTES))
    if (run.length > 0 && free.every((end) => end <= from)) close()
    let column = free.findIndex((end) => end <= from)
    if (column === -1) column = free.length
    free[column] = to
    const block = { entry, from, to, column, columns: 1 }
    run.push(block)
    blocks.push(block)
  }
  close()
  return blocks
}

/** The working day a time grid shows when its events ask for no more. */
const USUAL_HOURS = { from: 8, to: 18 }

/**
 * The hours a time grid shows, as whole hours: the usual working day, widened
 * to hold every timed event of the days shown. An early flight or a late
 * dinner stretches the grid; an empty week still has a day to look at.
 */
export function hourRange(days: readonly CalendarDay[]): {
  from: number
  to: number
} {
  let { from, to } = USUAL_HOURS
  for (const day of days) {
    for (const block of dayBlocks(day)) {
      from = Math.min(from, Math.floor(block.from / 60))
      to = Math.max(to, Math.ceil(block.to / 60))
    }
  }
  return { from, to }
}

/**
 * Each day from `from` to `to` with the events that cover it. An event is
 * walked only across the days it shares with that range, so the work is
 * bounded by what the view shows: an event that runs for years, or one whose
 * year is a typo, costs no more than one that fills the month.
 */
function eventsByDay(
  events: readonly CalendarEntry[],
  from: Date,
  to: Date,
): Map<string, PlacedEvent[]> {
  const byDay = new Map<string, PlacedEvent[]>()
  for (const entry of events) {
    const startDay = shiftDays(entry.start, 0)
    const endDay = shiftDays(entry.end, 0)
    const startKey = dayKey(startDay)
    const spans = startKey !== dayKey(endDay)
    const last = endDay < to ? endDay : to
    for (
      let day = startDay > from ? startDay : from;
      day <= last;
      day = shiftDays(day, 1)
    ) {
      const key = dayKey(day)
      const placed = byDay.get(key) ?? []
      placed.push({ entry, first: key === startKey, spans })
      byDay.set(key, placed)
    }
  }
  for (const placed of byDay.values()) placed.sort(inDay)
  return byDay
}

const inDay = (a: PlacedEvent, b: PlacedEvent) =>
  Number(isUntimed(b)) - Number(isUntimed(a)) || byStart(a.entry, b.entry)

/** The month a calendar opens on: the one asked for, else its first event's, else this one. */
export function openingMonth(
  asked: unknown,
  events: readonly CalendarEntry[],
  today: Date = new Date(),
): YearMonth {
  return parseMonth(asked) ?? monthOf(events[0]?.start ?? today)
}

/**
 * The day a calendar opens on: the day asked for, else the first of the month
 * asked for, else its first event's day, else today. A month view opens on
 * that day's month.
 */
export function openingDay(
  asked: { date?: unknown; month?: unknown },
  events: readonly CalendarEntry[],
  today: Date = new Date(),
): Date {
  const day = parseMoment(asked.date)
  if (day) return shiftDays(day.date, 0)
  const month = parseMonth(asked.month)
  if (month) return localDate(month.year, month.month - 1, 1)
  return shiftDays(events[0]?.start ?? today, 0)
}

/**
 * The day to land on when the reader leaves a month for one of its weeks or
 * days: today if the month holds it, else the first day of the month with an
 * event, else the 1st. Never a blank week when the month has something.
 */
export function dayInMonth(
  month: YearMonth,
  events: readonly CalendarEntry[],
  today: Date = new Date(),
): Date {
  const key = monthKey(month)
  if (monthKey(monthOf(today)) === key) return shiftDays(today, 0)
  const first = events.find((entry) => monthKey(monthOf(entry.start)) === key)
  return first
    ? shiftDays(first.start, 0)
    : localDate(month.year, month.month - 1, 1)
}
