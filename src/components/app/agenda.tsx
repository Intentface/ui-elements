import { dayKey, parseMoment, shiftDays } from '@shared/lib/genui/calendar'
import { Size } from '@shared/lib/genui/catalog'
import * as React from 'react'
import { AvatarGroup } from '@/components/genui/row'
import { CaretLeft, CaretRight } from '@/components/icons'
import {
  Button,
  Popover,
  PopoverContent,
  PopoverTrigger,
  ToggleGroup,
  ToggleGroupItem,
} from '@/components/view'
import { cn } from '@/lib/utils'

export const AgendaTone = {
  Neutral: 'neutral',
  Accent: 'accent',
  Secondary: 'secondary',
  Success: 'success',
  Warning: 'warning',
  Danger: 'danger',
} as const
export type AgendaTone = (typeof AgendaTone)[keyof typeof AgendaTone]

export interface AgendaEvent {
  id: string
  title: string
  /** `2026-03-14T09:00`, or a bare day (`2026-03-14`) for one with no time. */
  start: string
  end?: string
  /** Where it happens: a room, a call. */
  place?: string
  /** Its kind, as a colour: the bar and the tint of its row. */
  tone?: AgendaTone
  /** Its kind in words ("Call", "Deadline"), shown with its time: a colour alone says nothing to some readers. */
  kind?: string
  /** Who is in it, by name. */
  people?: string[]
}

export interface AgendaProps {
  events: readonly AgendaEvent[]
  /** The shown day, as `2026-03-14`. Today when neither this nor the default is given. */
  date?: string
  defaultDate?: string
  onDateChange?: (date: string) => void
  /** The days in the strip: the working week, or all seven. */
  days?: 5 | 7
  /** The first day of the week, as a JS weekday (Monday is 1). */
  weekStart?: number
  /** What an event is called in the count: one, and several. */
  noun?: readonly [string, string]
  /** Said on a day with nothing in it. */
  empty?: React.ReactNode
  onEventPress?: (event: AgendaEvent) => void
  /** Draws what opens beside a pressed event: a `Card`, say. */
  detail?: (event: AgendaEvent) => React.ReactNode
  /** The event whose row is marked as the open one. */
  activeEventId?: string
  className?: string
}

const WEEKDAY_LONG = new Intl.DateTimeFormat(undefined, { weekday: 'long' })
const WEEKDAY_SHORT = new Intl.DateTimeFormat(undefined, { weekday: 'short' })
const MONTH_DAY = new Intl.DateTimeFormat(undefined, { month: 'long', day: 'numeric' })
const DAY_FULL = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' })
const TIME = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' })

/** "9:00 – 9:15 AM", "All day" for a bare day, nothing for a date that is not one. */
export function eventTime(event: Pick<AgendaEvent, 'start' | 'end'>): string {
  const from = parseMoment(event.start)
  if (!from) return ''
  if (from.allDay) return 'All day'
  const to = event.end ? parseMoment(event.end) : null
  return to && !to.allDay ? TIME.formatRange(from.date, to.date) : TIME.format(from.date)
}

const startOf = (event: AgendaEvent) => parseMoment(event.start)

/**
 * A small calendar: one day's events under a strip of the week's days. It is
 * an overview to glance at and step through, not a planner; the whole month
 * and the hours of a day are the catalog's `Calendar`.
 *
 *   <Agenda events={events} detail={(event) => <Card>…</Card>} />
 */
export function Agenda({
  events,
  date,
  defaultDate,
  onDateChange,
  days = 5,
  weekStart = 1,
  noun = ['event', 'events'],
  empty = 'Nothing planned',
  onEventPress,
  detail,
  activeEventId,
  className,
}: AgendaProps) {
  const [own, setOwn] = React.useState(() => defaultDate ?? dayKey(new Date()))
  const shownKey = date ?? own
  const shown = parseMoment(shownKey)?.date ?? new Date()
  const pick = (next: Date) => {
    const key = dayKey(next)
    if (date === undefined) setOwn(key)
    onDateChange?.(key)
  }

  // A weekend day is outside a working week's strip: that week shows whole.
  const offset = (shown.getDay() - weekStart + 7) % 7
  const span = days === 5 && offset > 4 ? 7 : days
  const first = shiftDays(shown, -offset)
  const week = Array.from({ length: span }, (_, i) => shiftDays(first, i))

  const byDay = new Map<string, AgendaEvent[]>()
  for (const event of events) {
    const at = startOf(event)
    if (!at) continue
    const key = dayKey(at.date)
    byDay.set(key, [...(byDay.get(key) ?? []), event])
  }
  const todays = [...(byDay.get(dayKey(shown)) ?? [])].sort(
    (a, b) => (startOf(a)?.date.getTime() ?? 0) - (startOf(b)?.date.getTime() ?? 0),
  )
  const today = dayKey(new Date())

  return (
    <section className={cn('td-agenda', className)} data-td-component="agenda" aria-label="Agenda">
      <header className="td-agenda-head">
        <div>
          <h3 className="td-agenda-title">{WEEKDAY_LONG.format(shown)}</h3>
          <p className="td-agenda-sub">
            {MONTH_DAY.format(shown)}
            {todays.length > 0 && ` · ${todays.length} ${noun[todays.length === 1 ? 0 : 1]}`}
          </p>
        </div>
        <div className="td-agenda-nav">
          <Button variant="ghost" size="icon" aria-label="Previous week" onClick={() => pick(shiftDays(shown, -7))}>
            <CaretLeft size={14} aria-hidden="true" />
          </Button>
          <Button variant="ghost" size="icon" aria-label="Next week" onClick={() => pick(shiftDays(shown, 7))}>
            <CaretRight size={14} aria-hidden="true" />
          </Button>
        </div>
      </header>
      {/* The days are a single-pick toggle group: its face slides to the pick. */}
      <ToggleGroup
        type="single"
        aria-label="Day"
        className="td-agenda-week"
        value={dayKey(shown)}
        onValueChange={(key) => {
          const next = typeof key === 'string' ? parseMoment(key)?.date : undefined
          if (next) pick(next)
        }}
      >
        {week.map((day) => {
          const key = dayKey(day)
          const count = byDay.get(key)?.length ?? 0
          return (
            <ToggleGroupItem
              key={key}
              value={key}
              className="td-agenda-day"
              aria-label={`${DAY_FULL.format(day)}${key === today ? ', today' : ''}${count ? `, ${count} ${noun[count === 1 ? 0 : 1]}` : ''}`}
              data-today={key === today ? '' : undefined}
            >
              <span className="td-agenda-weekday td-ink">{WEEKDAY_SHORT.format(day)}</span>
              <span className="td-agenda-daynum td-ink">{day.getDate()}</span>
            </ToggleGroupItem>
          )
        })}
      </ToggleGroup>
      {todays.length === 0 ? (
        <p className="td-agenda-empty">{empty}</p>
      ) : (
        <ul className="td-agenda-events">
          {todays.map((event) => (
            <li key={event.id}>
              <AgendaRow
                event={event}
                active={event.id === activeEventId}
                onPress={onEventPress}
                detail={detail}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

interface RowProps {
  event: AgendaEvent
  active: boolean
  onPress?: (event: AgendaEvent) => void
  detail?: (event: AgendaEvent) => React.ReactNode
}

/** One event: a button when a press does something, a plain row when not. */
function AgendaRow({ event, active, onPress, detail }: RowProps) {
  const meta = [eventTime(event), event.kind, event.place].filter(Boolean).join(' · ')
  const body = (
    <>
      <span className="td-agenda-event-text">
        <span className="td-agenda-event-title">{event.title}</span>
        {meta && <span className="td-agenda-event-meta">{meta}</span>}
      </span>
      {event.people && event.people.length > 0 && (
        <AvatarGroup names={event.people} max={3} size={Size.Small} />
      )}
    </>
  )
  const shared = {
    className: 'td-agenda-event',
    'data-tone': event.tone ?? AgendaTone.Neutral,
    'data-active': active ? '' : undefined,
    'aria-current': active ? ('true' as const) : undefined,
  }
  if (!detail && !onPress) return <div {...shared}>{body}</div>
  const button = <button type="button" {...shared} onClick={() => onPress?.(event)} />
  if (!detail) return React.cloneElement(button, undefined, body)
  return (
    <Popover>
      <PopoverTrigger render={button}>{body}</PopoverTrigger>
      <PopoverContent className="td-agenda-detail" side="right" sideOffset={8} aria-label={event.title}>
        {detail(event)}
      </PopoverContent>
    </Popover>
  )
}
