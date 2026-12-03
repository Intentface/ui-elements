import * as React from 'react'
import { CaretLeft, CaretRight } from '@/components/icons'
import {
  type CalendarDay,
  type CalendarEntry,
  dayBlocks,
  dayInMonth,
  dayKey,
  hourRange,
  isUntimed,
  localDate,
  monthGrid,
  monthKey,
  monthOf,
  oneDay,
  openingDay,
  type PlacedEvent,
  readEvents,
  shiftDays,
  shiftMonth,
  type TimedBlock,
  weekDays,
} from '@shared/lib/genui/calendar'
import {
  CalendarView,
  CalendarWeek,
  type IconName,
  type Tone,
  WeekStart,
} from '@shared/lib/genui/catalog'
import { ToggleGroup, ToggleGroupItem, Tooltip } from '@/components/view'
import { cn } from '@/lib/utils'
import { GenUiIcon } from './icons'

interface CalendarProps {
  events: readonly unknown[]
  view?: CalendarView
  month?: string
  date?: string
  startBy?: string
  endBy?: string
  titleBy?: string
  kindBy?: string
  kinds?: Record<string, { tone?: Tone; icon?: IconName }>
  week?: CalendarWeek
  weekStart?: WeekStart
}

/** How many events a day shows before the rest fold into "+N more". */
const DAY_ROOM = 3

/**
 * The reader's own first day of the week, as a JS weekday. `getWeekInfo` is
 * the standard; `weekInfo` is what some browsers shipped first. Monday where
 * neither is there: it is the first day in most of the world.
 */
function localeWeekStart(): number {
  try {
    const locale = new Intl.Locale(navigator.language) as Intl.Locale & {
      getWeekInfo?: () => { firstDay: number }
      weekInfo?: { firstDay: number }
    }
    const firstDay = (locale.getWeekInfo?.() ?? locale.weekInfo)?.firstDay
    // Intl counts Monday as 1 and Sunday as 7.
    return typeof firstDay === 'number' ? firstDay % 7 : 1
  } catch {
    return 1
  }
}

const TIME = new Intl.DateTimeFormat(undefined, {
  hour: 'numeric',
  minute: '2-digit',
})
const MONTH_TITLE = new Intl.DateTimeFormat(undefined, {
  month: 'long',
  year: 'numeric',
})
const WEEKDAY_SHORT = new Intl.DateTimeFormat(undefined, { weekday: 'short' })
const WEEKDAY_LONG = new Intl.DateTimeFormat(undefined, { weekday: 'long' })
const DAY_FULL = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})
const DAY_TITLE = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})
const WEEK_TITLE = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})
const HOUR = new Intl.DateTimeFormat(undefined, { hour: 'numeric' })

/** What each view is called, on its switch and in its paging buttons. */
const VIEW_NAME: Record<CalendarView, string> = {
  [CalendarView.Month]: 'Month',
  [CalendarView.Week]: 'Week',
  [CalendarView.Day]: 'Day',
}
const VIEWS = Object.values(CalendarView)
const isView = (value: unknown): value is CalendarView =>
  VIEWS.includes(value as CalendarView)

/** Any date that falls on a given JS weekday, to name the weekday with. */
const onWeekday = (weekday: number) => new Date(2024, 0, 7 + weekday)

/** What an event shows before its title on a given day: its time, or nothing. */
function eventTime(placed: PlacedEvent): string {
  if (placed.entry.allDay || !placed.first) return ''
  return TIME.format(placed.entry.start)
}

/**
 * The time it is, read again as each minute turns, for as long as the
 * calendar is open: the line that marks now moves down its column, and at
 * midnight today becomes the next day. A timer, cleared when it closes.
 */
function useNow(): Date {
  const [now, setNow] = React.useState(() => new Date())
  React.useEffect(() => {
    let timer: number
    const arm = () => {
      // Just past the turn of the minute, so the clock has certainly moved.
      timer = window.setTimeout(
        () => {
          setNow(new Date())
          arm()
        },
        60_000 - (Date.now() % 60_000) + 50,
      )
    }
    arm()
    return () => window.clearTimeout(timer)
  }, [])
  return now
}

/** Where the reader is: which view, on which day, and how they got there. */
interface Place {
  view: CalendarView
  day: Date
  /**
   * The day was chosen (asked for, or reached in a week or a day), not just
   * the 1st of a month paged to. A chosen day is where a week opens.
   */
  chosen: boolean
}

/**
 * Events as a month, a week or a day. Read-only: the reader can page, switch
 * between the three and open a crowded day, nothing else. The layout (which
 * days, which events on each, where an event sits among the hours) is
 * `shared/lib/genui/calendar.ts`'s; this only draws it.
 *
 * A month is a table, because it is one: weekdays head the columns, so a
 * screen reader says "Tuesday" with each day. A week and a day are hours down
 * a rail with each day's events as a list in start order. In a narrow
 * container a month or a week draws as a list of its days instead, where
 * seven columns would leave no room for a title.
 */
export function Calendar({
  events: rows,
  view: askedView = CalendarView.Month,
  month: askedMonth,
  date: askedDate,
  startBy,
  endBy,
  titleBy,
  kindBy,
  kinds,
  week = CalendarWeek.Full,
  weekStart,
}: CalendarProps) {
  const { events, skipped } = React.useMemo(
    () => readEvents(rows, { startBy, endBy, titleBy, kindBy }),
    [rows, startBy, endBy, titleBy, kindBy],
  )
  const today = useNow()
  const opening = openingDay(
    { date: askedDate, month: askedMonth },
    events,
    today,
  )
  // Where the reader went, kept only while the view opens the same way: an
  // edit to `view`, `month` or `date`, or data arriving with a different
  // first event, is a new calendar and takes them there. It is dropped the
  // moment the opening changes, not merely ignored, so coming back to an
  // earlier opening starts there afresh and does not bring an old visit's
  // paging with it.
  const openingKey = `${askedView}:${dayKey(opening)}`
  const [openedAs, setOpenedAs] = React.useState(openingKey)
  const [kept, setKept] = React.useState<Place | null>(null)
  const [openDay, setOpenDay] = React.useState<string | null>(null)
  if (openedAs !== openingKey) {
    setOpenedAs(openingKey)
    setKept(null)
    setOpenDay(null)
  }
  const gone = openedAs === openingKey ? kept : null
  const place: Place = gone ?? {
    view: askedView,
    day: opening,
    // A month alone names no day: its week is found when asked for.
    chosen: askedDate !== undefined || askedMonth === undefined,
  }
  const { view, day } = place
  const month = monthOf(day)
  const go = (to: Partial<Place>) => {
    setKept({ ...place, ...to })
    setOpenDay(null)
  }

  const layout = {
    events,
    weekStart:
      weekStart === WeekStart.Sunday
        ? 0
        : weekStart === WeekStart.Monday
          ? 1
          : localeWeekStart(),
    workWeek: week === CalendarWeek.Work,
    today,
  }
  const grid =
    view === CalendarView.Month ? monthGrid({ month, ...layout }) : undefined
  // The days a time grid shows; a month has its own table.
  const timed =
    view === CalendarView.Week
      ? weekDays({ day, ...layout })
      : view === CalendarView.Day
        ? [oneDay({ day, events, today })]
        : []
  const shownDays = grid
    ? grid.weeks.flat().filter((shown) => shown.inMonth)
    : timed
  const busy = shownDays.filter((shown) => shown.events.length > 0)
  const title = grid
    ? MONTH_TITLE.format(localDate(month.year, month.month - 1, 1))
    : view === CalendarView.Day
      ? DAY_TITLE.format(day)
      : WEEK_TITLE.formatRange(timed[0].date, timed[timed.length - 1].date)
  const onToday = grid
    ? monthKey(month) === monthKey(monthOf(today))
    : timed.some((shown) => shown.today)

  const step = (by: number) => {
    if (view === CalendarView.Month) {
      const to = shiftMonth(month, by)
      go({ day: localDate(to.year, to.month - 1, 1), chosen: false })
    } else {
      go({
        day: shiftDays(day, view === CalendarView.Week ? by * 7 : by),
        chosen: true,
      })
    }
  }
  const switchTo = (to: CalendarView) => {
    if (to === view) return
    if (to === CalendarView.Month || place.chosen) return go({ view: to })
    go({ view: to, day: dayInMonth(month, events, today), chosen: true })
  }
  const unit = VIEW_NAME[view].toLowerCase()

  return (
    <div className="td-calendar" data-view={view}>
      <div className="td-calendar-head">
        {/* Announced when it changes: paging and switching are all that move. */}
        <h3 className="td-calendar-title" aria-live="polite">
          {title}
        </h3>
        <div className="td-calendar-nav">
          {!onToday && (
            <button
              type="button"
              className="td-calendar-today"
              // Read at the click: the page may have been open since
              // yesterday, and "today" is whatever day it is now.
              onClick={() =>
                go({ day: shiftDays(new Date(), 0), chosen: true })
              }
            >
              Today
            </button>
          )}
          <Tooltip content={`Previous ${unit}`}>
            <button
              type="button"
              className="td-action"
              aria-label={`Previous ${unit}`}
              onClick={() => step(-1)}
            >
              <CaretLeft size={16} aria-hidden="true" />
            </button>
          </Tooltip>
          <Tooltip content={`Next ${unit}`}>
            <button
              type="button"
              className="td-action"
              aria-label={`Next ${unit}`}
              onClick={() => step(1)}
            >
              <CaretRight size={16} aria-hidden="true" />
            </button>
          </Tooltip>
          <ToggleGroup
            className="td-calendar-views"
            value={view}
            // Pressing the view already shown asks for nothing new.
            onValueChange={(value) => isView(value) && switchTo(value)}
          >
            {VIEWS.map((name) => (
              <ToggleGroupItem key={name} value={name}>
                {VIEW_NAME[name]}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
      </div>

      {grid ? (
        <table className="td-calendar-grid">
          <caption className="sr-only">{title}</caption>
          <thead>
            <tr>
              {grid.weekdays.map((weekday) => (
                <th key={weekday} scope="col">
                  <abbr title={WEEKDAY_LONG.format(onWeekday(weekday))}>
                    {WEEKDAY_SHORT.format(onWeekday(weekday))}
                  </abbr>
                </th>
              ))}
            </tr>
          </thead>
          {/* A month the reader paged to settles in; the one the view opens
              on draws still. Keyed by month, so each page is a fresh arrival. */}
          <tbody key={monthKey(month)} data-paged={gone ? '' : undefined}>
            {grid.weeks.map((weekDays) => (
              <tr key={weekDays[0].key}>
                {weekDays.map((shown) => (
                  <DayCell
                    key={shown.key}
                    day={shown}
                    kinds={kinds}
                    open={openDay === shown.key}
                    onOpen={() =>
                      setOpenDay((current) =>
                        current === shown.key ? null : shown.key,
                      )
                    }
                  />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <TimeGrid
          // Keyed by its first day, so each page is a fresh arrival.
          key={timed[0].key}
          days={timed}
          kinds={kinds}
          paged={gone !== null}
          now={today}
          onOpenDay={
            view === CalendarView.Week
              ? (date) =>
                  go({ view: CalendarView.Day, day: date, chosen: true })
              : undefined
          }
        />
      )}

      {/* The same days as a list, for a container too narrow for columns. A
          single day is one column already and needs no other form. */}
      {view !== CalendarView.Day && (
        <ol className="td-calendar-agenda">
          {busy.length === 0 ? (
            <li className="td-calendar-empty">No events this {unit}.</li>
          ) : (
            busy.map((shown) => (
              <li key={shown.key} data-today={shown.today || undefined}>
                <time dateTime={shown.key} className="td-calendar-agenda-day">
                  {DAY_FULL.format(shown.date)}
                </time>
                <ul className="td-calendar-events">
                  {shown.events.map((placed) => (
                    <EventLine
                      key={placed.entry.index}
                      placed={placed}
                      kinds={kinds}
                    />
                  ))}
                </ul>
              </li>
            ))
          )}
        </ol>
      )}

      {skipped > 0 && (
        <p className="td-calendar-note">
          {skipped === 1
            ? '1 row has no date and is not shown.'
            : `${skipped} rows have no date and are not shown.`}
        </p>
      )}
    </div>
  )
}

/** A share of the hours shown, as a percentage of the grid's height. */
const share = (minutes: number, hours: { from: number; to: number }) =>
  `${(minutes / ((hours.to - hours.from) * 60)) * 100}%`

/**
 * Days side by side with the hours down a rail: events without a time in a
 * band on top, timed ones placed by when they start and how long they run.
 * The hours shown are the working day, widened to hold what the days hold.
 */
function TimeGrid({
  days,
  kinds,
  paged,
  now,
  onOpenDay,
}: {
  days: CalendarDay[]
  kinds: CalendarProps['kinds']
  paged: boolean
  now: Date
  /** Given for a week: a day's heading opens that day. */
  onOpenDay?: (date: Date) => void
}) {
  const hours = hourRange(days)
  const marks = Array.from(
    { length: hours.to - hours.from },
    (_, i) => hours.from + i,
  )
  const anyUntimed = days.some((day) => day.events.some(isUntimed))
  const nowMinute = now.getHours() * 60 + now.getMinutes()
  const nowShown = nowMinute >= hours.from * 60 && nowMinute <= hours.to * 60

  return (
    <div
      className="td-calendar-time"
      data-paged={paged ? '' : undefined}
      style={
        {
          '--td-cal-days': days.length,
          '--td-cal-hours': hours.to - hours.from,
        } as React.CSSProperties
      }
    >
      {onOpenDay && (
        <div className="td-calendar-time-row td-calendar-time-head">
          <span />
          {days.map((day) => (
            <button
              key={day.key}
              type="button"
              className="td-calendar-dayhead"
              data-today={day.today || undefined}
              aria-current={day.today ? 'date' : undefined}
              aria-label={`${DAY_FULL.format(day.date)}, open day`}
              onClick={() => onOpenDay(day.date)}
            >
              <span>{WEEKDAY_SHORT.format(day.date)}</span>
              <span className="td-calendar-day">{day.day}</span>
            </button>
          ))}
        </div>
      )}

      {anyUntimed && (
        <div className="td-calendar-time-row td-calendar-allday">
          <span className="td-calendar-rail-label">All day</span>
          {days.map((day) => (
            <ul
              key={day.key}
              className="td-calendar-events"
              aria-label={`${DAY_FULL.format(day.date)}, all day`}
            >
              {day.events.filter(isUntimed).map((placed) => (
                <EventLine
                  key={placed.entry.index}
                  placed={placed}
                  kinds={kinds}
                />
              ))}
            </ul>
          ))}
        </div>
      )}

      <div className="td-calendar-time-row td-calendar-hours">
        {/* The hours are a scale for the eye; each event says its own time. */}
        <div className="td-calendar-rail" aria-hidden="true">
          {marks.map((hour) => (
            <span key={hour}>{HOUR.format(new Date(2024, 0, 1, hour))}</span>
          ))}
        </div>
        {days.map((day) => (
          <ol
            key={day.key}
            className="td-calendar-column"
            data-today={day.today || undefined}
            aria-label={DAY_FULL.format(day.date)}
          >
            {dayBlocks(day).map((block) => (
              <EventLine
                key={block.entry.index}
                placed={{ entry: block.entry, first: true, spans: false }}
                kinds={kinds}
                time={blockTime(block)}
                className="td-calendar-block"
                style={{
                  top: share(block.from - hours.from * 60, hours),
                  height: share(block.to - block.from, hours),
                  left: `${(block.column / block.columns) * 100}%`,
                  width: `${100 / block.columns}%`,
                }}
              />
            ))}
            {day.today && nowShown && (
              <li
                className="td-calendar-now"
                aria-hidden="true"
                style={{ top: share(nowMinute - hours.from * 60, hours) }}
              />
            )}
          </ol>
        ))}
      </div>
    </div>
  )
}

/** When a block runs: from and to, or only from for an event with no end. */
function blockTime({ entry }: TimedBlock): string {
  // `until`, not `end`: an event that runs to midnight ends at 12:00, where
  // `end` is the minute before, kept back so it stays off the next day.
  return entry.until > entry.start
    ? TIME.formatRange(entry.start, entry.until)
    : TIME.format(entry.start)
}

function DayCell({
  day,
  kinds,
  open,
  onOpen,
}: {
  day: CalendarDay
  kinds: CalendarProps['kinds']
  open: boolean
  onOpen: () => void
}) {
  const crowded = day.events.length > DAY_ROOM
  // One short of the room when folding, so "+N more" takes a line, not a fourth.
  const shown =
    open || !crowded ? day.events : day.events.slice(0, DAY_ROOM - 1)
  const hidden = day.events.length - shown.length
  return (
    <td
      data-outside={!day.inMonth || undefined}
      data-today={day.today || undefined}
      aria-current={day.today ? 'date' : undefined}
    >
      <time dateTime={day.key} className="td-calendar-day">
        <span className="sr-only">{DAY_FULL.format(day.date)}</span>
        <span aria-hidden="true">{day.day}</span>
      </time>
      {day.events.length > 0 && (
        <ul className="td-calendar-events">
          {shown.map((placed) => (
            <EventLine key={placed.entry.index} placed={placed} kinds={kinds} />
          ))}
        </ul>
      )}
      {crowded && (
        <button
          type="button"
          className="td-calendar-more"
          aria-expanded={open}
          onClick={onOpen}
        >
          {open ? 'Show fewer' : `+${hidden} more`}
        </button>
      )}
    </td>
  )
}

function EventLine({
  placed,
  kinds,
  time = eventTime(placed),
  className,
  style,
}: {
  placed: PlacedEvent
  kinds: CalendarProps['kinds']
  /** What it shows as its time; a block among the hours shows its range. */
  time?: string
  className?: string
  style?: React.CSSProperties
}) {
  const entry: CalendarEntry = placed.entry
  const kind = kinds?.[entry.kind]
  return (
    <li
      className={cn('td-calendar-event', className)}
      style={style}
      data-tone={kind?.tone}
      // A later day of an event that began earlier: drawn quieter, as the
      // same event carrying on.
      data-continues={(placed.spans && !placed.first) || undefined}
    >
      <span className="td-calendar-event-meta">
        {kind?.icon && <GenUiIcon name={kind.icon} size="sm" />}
        {entry.kind && <span>{entry.kind}</span>}
        {time && <time dateTime={entry.start.toISOString()}>{time}</time>}
      </span>
      <span className="td-calendar-event-title">
        {entry.title || 'Untitled'}
      </span>
    </li>
  )
}
