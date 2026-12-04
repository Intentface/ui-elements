import * as React from 'react'
import {
  ArrowUpRight,
  Check,
  Clock,
  LinkSimple,
  MapPin,
  Minus,
  Users,
} from '@/components/icons'
import {
  HTTP_URL,
  ProfileKind,
  SparkKind,
  Tone,
} from '@shared/lib/genui/catalog'
import { CopyButton, initials } from './previews'
import { scrollRegion } from '@/components/view/scroll-region'
import { NewTab } from './said'

const compareScroll = scrollRegion('Comparison, scrolls sideways')
import { ToneBadge } from './tone-badge'

interface PageHeaderProps {
  title: string
  subtitle?: string
  status?: string
  statusTone?: Tone
}

export function PageHeader({ title, subtitle, status, statusTone }: PageHeaderProps) {
  return (
    <header className="td-page-header">
      <div className="min-w-0 flex-1">
        {/* The status sits on the title's line. Beside the whole text block
            it was centred between the title and the subtitle, level with
            neither. */}
        <div className="td-page-header-row">
          <h2 className="td-page-header-title">{title}</h2>
          {status && <ToneBadge tone={statusTone}>{status}</ToneBadge>}
        </div>
        {subtitle && <div className="td-preview-byline">{subtitle}</div>}
      </div>
    </header>
  )
}

/** Where a value sits between the lowest and the highest, as 0 to 100. */
function scale(values: readonly number[]) {
  const low = Math.min(...values)
  const high = Math.max(...values)
  return (value: number) =>
    high === low ? 50 : ((value - low) / (high - low)) * 100
}

interface SparkProps {
  kind: SparkKind
  values: number[]
  highlight?: number[]
  tone?: Tone
  label?: string
}

/**
 * A chart small enough to sit at the foot of a card: no axes, no legend, no
 * tooltip. It shows a shape (which bars stand out, which way a line goes,
 * where one dot sits among the rest); the numbers belong in the text above.
 */
export function Spark({ kind, values, highlight, tone, label }: SparkProps) {
  // Only the line uses it, but a hook is called on every render or on none.
  const gradient = React.useId().replace(/:/g, '')
  if (values.length === 0) return null
  const marked = new Set(highlight)
  const at = scale(values)
  const frame = {
    role: 'img',
    // Unnamed, it says at least what a glance gives: how many, and between what.
    'aria-label':
      label ??
      `${values.length} values, from ${Math.min(...values)} to ${Math.max(...values)}`,
    'data-tone': tone && tone !== Tone.Neutral ? tone : undefined,
    // Its width follows how many values it has, so eight bars sit together
    // rather than spread across a page.
    style: { '--td-spark-n': values.length } as React.CSSProperties,
  } as const

  if (kind === SparkKind.Bars) {
    // Bars rise from zero, so their heights compare; a floor keeps a zero
    // visible as a bar that is there and empty.
    const top = Math.max(...values, 0)
    return (
      <div className="td-spark td-spark-bars" {...frame}>
        {values.map((value, i) => (
          <span
            key={i}
            data-marked={marked.has(i) || undefined}
            style={{
              height: `${top > 0 ? Math.max(8, (value / top) * 100) : 8}%`,
            }}
          />
        ))}
      </div>
    )
  }

  if (kind === SparkKind.Dots) {
    return (
      <div className="td-spark td-spark-dots" {...frame}>
        {values.map((value, i) => (
          <span
            key={i}
            data-marked={marked.has(i) || undefined}
            style={{ left: `${at(value)}%` }}
          />
        ))}
      </div>
    )
  }

  const x = (i: number) =>
    values.length === 1 ? 50 : (i / (values.length - 1)) * 100
  // 12 to 88 of the height, so the stroke and the end mark are not cut.
  const y = (value: number) => 88 - at(value) * 0.76
  const points = values.map((value, i) => [x(i), y(value)] as const)
  const line = smoothPath(points)
  const last = points[points.length - 1]
  return (
    <div className="td-spark td-spark-line" {...frame}>
      {/* Stretched to the box; the stroke keeps its width and the marks are
          drawn outside the svg, where a circle stays round. */}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.22" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        {/* The wash under the line: the trend as a shape, gone by the foot. */}
        <path
          d={`${line} L ${last[0]},100 L ${points[0][0]},100 Z`}
          fill={`url(#${gradient})`}
          stroke="none"
        />
        <path
          d={line}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {/* Where it stands now: the last value always carries a mark. */}
      <span data-end style={{ left: `${last[0]}%`, top: `${last[1]}%` }} />
      {values.map((value, i) =>
        marked.has(i) && i !== values.length - 1 ? (
          <span
            key={i}
            data-marked
            style={{ left: `${x(i)}%`, top: `${y(value)}%` }}
          />
        ) : null,
      )}
    </div>
  )
}

/**
 * A curve through the points instead of a broken line, that never says more
 * than the values do: a monotone cubic (Fritsch and Carlson's, with harmonic
 * mean tangents). Between two points it only rises or only falls, so it stays
 * between them, a flat stretch is drawn flat, and the line never dips under
 * the lowest value or over the highest on its way round a corner. Points are
 * taken left to right.
 */
export function smoothPath(
  points: readonly (readonly [number, number])[],
): string {
  if (points.length === 0) return ''
  const [first] = points
  let path = `M ${first[0]},${first[1]}`
  if (points.length === 1) return path
  const last = points.length - 1
  const slope = (i: number) => {
    const run = points[i + 1][0] - points[i][0]
    return run === 0 ? 0 : (points[i + 1][1] - points[i][1]) / run
  }
  // The direction the curve leaves a point in: level where the line turns or
  // either side is flat, else the harmonic mean of the slopes either side,
  // which leans to the gentler one.
  const tangent = (i: number) => {
    if (i === 0) return slope(0)
    if (i === last) return slope(last - 1)
    const before = slope(i - 1)
    const after = slope(i)
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after)
  }
  for (let i = 0; i < last; i++) {
    const [x0, y0] = points[i]
    const [x1, y1] = points[i + 1]
    const third = (x1 - x0) / 3
    path += ` C ${round(x0 + third)},${round(y0 + tangent(i) * third)} ${round(x1 - third)},${round(y1 - tangent(i + 1) * third)} ${round(x1)},${round(y1)}`
  }
  return path
}

const round = (n: number) => Math.round(n * 100) / 100

/**
 * The things knowledge work is about, each drawn as one object: a quote, a
 * checklist, options compared, a person or company, a link, an event. They
 * show state and never pretend to act: a checklist cannot be ticked and an
 * event cannot be accepted, because a view writes nothing.
 */

const text = (value: unknown) =>
  value === null || value === undefined ? '' : String(value)

interface QuoteProps {
  text: string
  source?: string
  detail?: string
}

export function Quote({ text: words, source, detail }: QuoteProps) {
  return (
    <figure className="td-cite">
      <blockquote className="td-cite-text">{words}</blockquote>
      {(source || detail) && (
        <figcaption className="td-cite-from">
          {source && <span className="td-cite-source">{source}</span>}
          {source && detail && ', '}
          {detail}
        </figcaption>
      )}
    </figure>
  )
}

interface ChecklistProps {
  items: { text: unknown; done?: boolean | number | null }[]
}

export function Checklist({ items }: ChecklistProps) {
  return (
    // Named a list again: a list drawn without markers is not announced as
    // one by every screen reader.
    <ul className="td-checklist" role="list">
      {items.map((item, i) => {
        const done = Boolean(item.done)
        return (
          <li key={i} data-done={done || undefined}>
            <span aria-hidden="true" className="td-checklist-box">
              {done && <Check size={10} weight="bold" />}
            </span>
            <span className="td-checklist-text">
              <span className="sr-only">{done ? 'Done: ' : 'To do: '}</span>
              {text(item.text)}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

type ComparisonValue = string | number | boolean | null

interface ComparisonProps {
  criteria: string[]
  options: {
    name: string
    recommended?: boolean
    values: Record<string, ComparisonValue>
  }[]
}

function comparisonCell(value: ComparisonValue | undefined) {
  if (value === true) {
    return <Check size={14} weight="bold" role="img" aria-label="Yes" />
  }
  if (value === false) {
    return (
      <Minus size={14} role="img" aria-label="No" className="td-compare-none" />
    )
  }
  return text(value)
}

export function Comparison({ criteria, options }: ComparisonProps) {
  return (
    <div className="td-compare" ref={compareScroll}>
      <table>
        <thead>
          <tr>
            <td />
            {options.map((option, i) => (
              <th
                key={i}
                scope="col"
                data-recommended={option.recommended || undefined}
              >
                <span className="td-compare-name">
                  {option.name}
                  {option.recommended && (
                    <ToneBadge tone={Tone.Accent}>Recommended</ToneBadge>
                  )}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {criteria.map((criterion) => (
            <tr key={criterion}>
              <th scope="row">{criterion}</th>
              {options.map((option, i) => (
                <td key={i} data-recommended={option.recommended || undefined}>
                  {comparisonCell(option.values[criterion])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

interface ProfileProps {
  kind?: ProfileKind
  name: string
  subtitle?: string
  description?: string
  facts?: { label: string; value: unknown }[]
}

export function Profile({
  kind,
  name,
  subtitle,
  description,
  facts,
}: ProfileProps) {
  return (
    <article
      className="td-object td-profile"
      aria-label={`${kind === ProfileKind.Company ? 'Company' : 'Person'}: ${name}`}
    >
      <header className="td-object-head">
        {/* A person is a circle, a company a tile: the shape says which. */}
        <span
          aria-hidden="true"
          className={
            kind === ProfileKind.Company
              ? 'td-object-tile'
              : 'td-avatar td-preview-avatar'
          }
        >
          {initials(name)}
        </span>
        <div className="min-w-0 flex-1">
          <div className="td-preview-title">{name}</div>
          {subtitle && <div className="td-preview-byline">{subtitle}</div>}
        </div>
      </header>
      {description && <p className="td-object-text">{description}</p>}
      {facts && facts.length > 0 && (
        <dl className="td-object-facts">
          {facts.map((fact, i) => (
            <React.Fragment key={i}>
              <dt>{fact.label}</dt>
              <dd>{text(fact.value)}</dd>
            </React.Fragment>
          ))}
        </dl>
      )}
    </article>
  )
}

/** "https://www.example.com/a/b" → "example.com"; '' when it is no address. */
export function linkHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

interface LinkCardProps {
  url: string
  title: string
  description?: string
  source?: string
}

export function LinkCard({ url, title, description, source }: LinkCardProps) {
  const body = (
    <>
      <span aria-hidden="true" className="td-object-tile">
        <LinkSimple size={16} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="td-preview-title block">{title}</span>
        {description && (
          <span className="td-object-text block">{description}</span>
        )}
        <span className="td-preview-byline block">
          {source || linkHost(url) || url}
        </span>
      </span>
    </>
  )
  // The catalog already refuses anything but http(s); checked again here
  // because this is the line that writes an href.
  if (!HTTP_URL.test(url)) {
    return <div className="td-object td-link">{body}</div>
  }
  return (
    <a
      className="td-object td-link"
      href={url}
      target="_blank"
      rel="noopener noreferrer"
    >
      {body}
      <NewTab />
      <ArrowUpRight size={14} className="td-link-arrow" aria-hidden="true" />
    </a>
  )
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/

function parseMoment(value: string) {
  // Date normalizes February 30 into March. Check the written calendar day
  // before parsing a time/offset, which may legitimately change the local day.
  const parts = /^(\d{4})-(\d{2})-(\d{2})(?:$|T)/.exec(value)
  if (!parts) return null
  const [year, month, day] = parts.slice(1).map(Number)
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  if (month < 1 || month > 12 || day < 1 || day > days[month - 1]) return null
  const allDay = DATE_ONLY.test(value)
  // A bare date is that calendar day wherever the reader is. `new Date` reads
  // one as midnight UTC, which is the day before anywhere west of Greenwich;
  // with a time and no offset it reads local.
  const date = new Date(allDay ? `${value}T00:00` : value)
  return Number.isNaN(date.getTime()) ? null : { date, allDay }
}

export interface EventWhen {
  /** For the date tile: "Nov" and "12". */
  month: string
  day: string
  /** "Thursday, 12 November 2026, 10:00 – 11:30" in the reader's locale. */
  line: string
}

/**
 * An event's start and end as the card shows them; null when `start` is not
 * a real date (the format allows month 13).
 */
export function eventWhen(
  start: string,
  end?: string,
  locale?: string,
): EventWhen | null {
  const from = parseMoment(start)
  if (!from) return null
  const to = end ? parseMoment(end) : null
  const day = new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
  const time = new Intl.DateTimeFormat(locale, {
    hour: 'numeric',
    minute: '2-digit',
  })
  const sameDay = !to || from.date.toDateString() === to.date.toDateString()
  const fromDay = day.format(from.date)
  let line: string
  if (from.allDay) {
    line = sameDay || !to ? fromDay : `${fromDay} – ${day.format(to.date)}`
  } else if (sameDay) {
    line = `${fromDay}, ${time.format(from.date)}${to ? ` – ${time.format(to.date)}` : ''}`
  } else {
    line = `${fromDay}, ${time.format(from.date)} – ${day.format(to.date)}, ${time.format(to.date)}`
  }
  return {
    month: new Intl.DateTimeFormat(locale, { month: 'short' }).format(
      from.date,
    ),
    day: String(from.date.getDate()),
    line,
  }
}

interface CalendarEventProps {
  title: string
  start: string
  end?: string
  location?: string
  attendees?: string[]
  note?: string
}

export function CalendarEvent({
  title,
  start,
  end,
  location,
  attendees,
  note,
}: CalendarEventProps) {
  const when = eventWhen(start, end)
  return (
    <article className="td-object td-event" aria-label={`Event: ${title}`}>
      {when && (
        <div aria-hidden="true" className="td-event-date">
          <span className="td-event-month">{when.month}</span>
          <span className="td-event-day">{when.day}</span>
        </div>
      )}
      <div className="min-w-0 flex-1">
        <div className="td-preview-title">{title}</div>
        <div className="td-event-lines">
          <div className="td-event-line">
            <Clock size={14} aria-hidden="true" />
            {/* Each line's icon says what it is; these say it in words. */}
            <span className="sr-only">When: </span>
            {when ? when.line : start}
          </div>
          {location && (
            <div className="td-event-line">
              <MapPin size={14} aria-hidden="true" />
              <span className="sr-only">Where: </span>
              {location}
            </div>
          )}
          {attendees && attendees.length > 0 && (
            <div className="td-event-line">
              <Users size={14} aria-hidden="true" />
              <span className="sr-only">With: </span>
              {attendees.join(', ')}
            </div>
          )}
        </div>
        {note && <p className="td-object-text td-event-note">{note}</p>}
      </div>
    </article>
  )
}

interface CodeBlockProps {
  text: string | number | boolean | null
  language?: string
  title?: string
}

/**
 * Code as written: the interface's monospace, its line breaks and indentation
 * kept, never wrapped (a wrapped line of code reads as two). A long line
 * scrolls sideways inside the block, and the block scrolls past a screenful.
 */
export function CodeBlock({ text, language, title }: CodeBlockProps) {
  const code = text === null || text === undefined ? '' : String(text)
  return (
    <figure className="td-code">
      <figcaption className="td-code-head">
        {/* One name on the left: what it is, or failing that what it is
            written in. With both, the language steps back beside it. */}
        <span className="td-code-title">{title ?? language}</span>
        {title && language && (
          <span className="td-code-language">{language}</span>
        )}
        <span className="td-preview-actions">
          <CopyButton value={code} what="code" />
        </span>
      </figcaption>
      {/* Focusable, so a keyboard can scroll what a pointer can. */}
      <pre
        className="td-code-body"
        tabIndex={0}
        role="region"
        aria-label={title ?? (language ? `${language} code` : 'Code')}
      >
        <code>{code}</code>
      </pre>
    </figure>
  )
}
