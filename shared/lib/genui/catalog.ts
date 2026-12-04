// wiki: wiki/server/genui-views.md
/**
 * The generative UI catalog: every component a view (a model's UI answer) may use,
 * its props (zod, so `@intentface/ui/generative` both validates them and shows
 * them to agents as JSON Schema), the props that may point at data, and how the
 * component reads as Markdown.
 *
 * Lives in shared/ because the server validates views on write (`viewProblems`)
 * and resolves their data, and the client renders them. React-free: the
 * component map is `src/components/genui/`.
 *
 * Props are closed: tones and sizes are enums, never colours or class names, so
 * a view always draws in the host's theme. A prop listed in a
 * component's `bind` accepts `{ "$data": "<ref>" }`, naming a step of a
 * piece of data the host resolves (a tool result's ref); nothing else does.
 */
import { defineCatalog, markdown } from '@intentface/ui/generative'
import { inlineMarkdown } from './inline'
import { z } from 'zod'
import { readEvents } from './calendar'
import {
  boxGroups,
  columnNumbers,
  flowGraph,
  funnelStages,
  histogramBins,
} from './analytics'

/** One table cell or metric value, as a data source returns it. */
const Scalar = z.union([z.string(), z.number(), z.boolean(), z.null()])
type Scalar = z.infer<typeof Scalar>

/** A row as a step returns it (`queryTable`'s rows), or picked to its cells. */
const Row = z.union([z.record(z.string(), z.unknown()), z.array(z.unknown())])

export const Gap = { Small: 'sm', Medium: 'md', Large: 'lg' } as const
export type Gap = (typeof Gap)[keyof typeof Gap]
export const GapEnum = z.enum(Gap)

export const StackDirection = {
  Vertical: 'vertical',
  Horizontal: 'horizontal',
} as const
export type StackDirection =
  (typeof StackDirection)[keyof typeof StackDirection]
export const StackDirectionEnum = z.enum(StackDirection)

export const Tone = {
  Neutral: 'neutral',
  Accent: 'accent',
  Success: 'success',
  Warning: 'warning',
  Danger: 'danger',
} as const
export type Tone = (typeof Tone)[keyof typeof Tone]
export const ToneEnum = z.enum(Tone)

export const ChartKind = {
  Bar: 'bar',
  Line: 'line',
  Area: 'area',
  Pie: 'pie',
} as const
export type ChartKind = (typeof ChartKind)[keyof typeof ChartKind]
export const ChartKindEnum = z.enum(ChartKind)

/** How a bar chart draws each value. */
export const ChartMark = {
  Bar: 'bar',
  Lollipop: 'lollipop',
  Dumbbell: 'dumbbell',
} as const
export type ChartMark = (typeof ChartMark)[keyof typeof ChartMark]
export const ChartMarkEnum = z.enum(ChartMark)

export const DistributionKind = {
  Histogram: 'histogram',
  Box: 'box',
} as const
export type DistributionKind =
  (typeof DistributionKind)[keyof typeof DistributionKind]
export const DistributionKindEnum = z.enum(DistributionKind)

export const NumberFormat = {
  Number: 'number',
  Compact: 'compact',
  Percent: 'percent',
} as const
export type NumberFormat = (typeof NumberFormat)[keyof typeof NumberFormat]
export const NumberFormatEnum = z.enum(NumberFormat)

export const SocialPlatform = {
  LinkedIn: 'linkedin',
  X: 'x',
} as const
export type SocialPlatform =
  (typeof SocialPlatform)[keyof typeof SocialPlatform]
export const SocialPlatformEnum = z.enum(SocialPlatform)

/** What each platform calls itself, and how long a post may be. */
export const SOCIAL_PLATFORMS: Record<
  SocialPlatform,
  { name: string; limit: number }
> = {
  [SocialPlatform.LinkedIn]: { name: 'LinkedIn', limit: 3000 },
  [SocialPlatform.X]: { name: 'X', limit: 280 },
}

/** The team chat a `ChatMessage` is drafted for. */
export const ChatPlatform = {
  Slack: 'slack',
  Teams: 'teams',
} as const
export type ChatPlatform = (typeof ChatPlatform)[keyof typeof ChatPlatform]
export const ChatPlatformEnum = z.enum(ChatPlatform)

/** What each team chat calls itself. */
export const CHAT_PLATFORMS: Record<ChatPlatform, { name: string }> = {
  [ChatPlatform.Slack]: { name: 'Slack' },
  [ChatPlatform.Teams]: { name: 'Microsoft Teams' },
}

/** How a `DataTable` column draws its cells. */
export const CellKind = {
  Text: 'text',
  Badge: 'badge',
  Delta: 'delta',
  Link: 'link',
} as const
export type CellKind = (typeof CellKind)[keyof typeof CellKind]
export const CellKindEnum = z.enum(CellKind)

/** How large a `Statement` is: inside a panel, opening a view, or a page's one claim. */
export const StatementSize = { Body: 'body', Large: 'large', Display: 'display' } as const
export type StatementSize = (typeof StatementSize)[keyof typeof StatementSize]
export const StatementSizeEnum = z.enum(StatementSize)

/** Which child of a `Split` is the narrow rail. */
export const SplitSide = { End: 'end', Start: 'start' } as const
export type SplitSide = (typeof SplitSide)[keyof typeof SplitSide]
export const SplitSideEnum = z.enum(SplitSide)

export const SparkKind = { Bars: 'bars', Line: 'line', Dots: 'dots' } as const
export type SparkKind = (typeof SparkKind)[keyof typeof SparkKind]
export const SparkKindEnum = z.enum(SparkKind)

export const ProfileKind = {
  Person: 'person',
  Company: 'company',
} as const
export type ProfileKind = (typeof ProfileKind)[keyof typeof ProfileKind]
export const ProfileKindEnum = z.enum(ProfileKind)

/** Which days of the week a `Calendar` shows. */
export const CalendarWeek = { Full: 'full', Work: 'work' } as const
export type CalendarWeek = (typeof CalendarWeek)[keyof typeof CalendarWeek]
export const CalendarWeekEnum = z.enum(CalendarWeek)

/** How much of the calendar shows at once. */
export const CalendarView = { Month: 'month', Week: 'week', Day: 'day' } as const
export type CalendarView = (typeof CalendarView)[keyof typeof CalendarView]
export const CalendarViewEnum = z.enum(CalendarView)

/** A day, as a `Calendar` is told which to open on: `2026-11-12`. */
export const YEAR_MONTH_DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/

export const WeekStart = { Monday: 'monday', Sunday: 'sunday' } as const
export type WeekStart = (typeof WeekStart)[keyof typeof WeekStart]
export const WeekStartEnum = z.enum(WeekStart)

/** A month, as a `Calendar` is told which to open on: `2026-11`. */
export const YEAR_MONTH = /^\d{4}-(0[1-9]|1[0-2])$/

/** Which way a change has to go to be good news. */
export const DeltaGood = { Up: 'up', Down: 'down' } as const
export type DeltaGood = (typeof DeltaGood)[keyof typeof DeltaGood]
export const DeltaGoodEnum = z.enum(DeltaGood)

/**
 * What names a `Code`'s language: a short word such as `sql` or `c++`. It is
 * written after a Markdown fence, so nothing in it may end the fence line.
 */
export const CODE_LANGUAGE = /^[A-Za-z0-9+#.-]{1,24}$/

/**
 * The only picture a view may show: a file the host knows, named
 * as documents name one (`upload:<id>`). Never a web address: the reader's
 * browser fetches a picture the moment the view draws, so an address a model
 * wrote would carry whatever was put in it out of the app.
 */
export const UPLOAD_REF = /^upload:[A-Za-z0-9_-]+$/

/** The frame a picture is cropped to; left out, it keeps its own shape. */
export const ImageRatio = {
  Wide: 'wide',
  Square: 'square',
  Portrait: 'portrait',
} as const
export type ImageRatio = (typeof ImageRatio)[keyof typeof ImageRatio]
export const ImageRatioEnum = z.enum(ImageRatio)

/** How many stars a `Rating` has unless it says, and the most it may have. */
export const RATING_STARS = 5
/** The mark a rating is drawn in. */
export const RatingShape = {
  Star: 'star',
  Heart: 'heart',
  Circle: 'circle',
} as const
export type RatingShape = (typeof RatingShape)[keyof typeof RatingShape]
export const RATING_MAX_STARS = 10

export const Size = { Small: 'sm', Medium: 'md', Large: 'lg' } as const
export type Size = (typeof Size)[keyof typeof Size]
export const SizeEnum = z.enum(Size)

/**
 * The icons a view may name. A closed set, each a plain idea rather than a
 * brand or a product, so a view reads the same under any theme and the model
 * cannot ask for one that does not exist. The drawings are the renderer's
 * (`src/components/genui/icons.tsx`).
 */
export const IconName = {
  Activity: 'activity',
  Bell: 'bell',
  Book: 'book',
  Calendar: 'calendar',
  Chart: 'chart',
  Chat: 'chat',
  Check: 'check',
  CheckCircle: 'check-circle',
  Clock: 'clock',
  Cloud: 'cloud',
  Code: 'code',
  Database: 'database',
  Document: 'document',
  Flag: 'flag',
  Folder: 'folder',
  Globe: 'globe',
  Home: 'home',
  Image: 'image',
  Info: 'info',
  Key: 'key',
  Lightbulb: 'lightbulb',
  Lightning: 'lightning',
  Link: 'link',
  Lock: 'lock',
  Mail: 'mail',
  Phone: 'phone',
  Pin: 'pin',
  Play: 'play',
  Search: 'search',
  Settings: 'settings',
  Star: 'star',
  Tag: 'tag',
  Target: 'target',
  TrendDown: 'trend-down',
  TrendUp: 'trend-up',
  User: 'user',
  Users: 'users',
  Wallet: 'wallet',
  Warning: 'warning',
} as const
export type IconName = (typeof IconName)[keyof typeof IconName]
export const IconNameEnum = z.enum(IconName)

/**
 * The only links a view may carry: web addresses. Anything else (a
 * `javascript:` or `data:` URL) fails validation, and the renderer checks
 * again before it writes an `href`.
 */
export const HTTP_URL = /^https?:\/\/\S+$/

/**
 * One row of a `List`, and the whole of a `Row`: what leads it (an icon, a
 * person's or company's initials, or a short text such as a time), what it
 * says, and what trails it (a value, a status).
 */
const RowItem = z.object({
  title: Scalar,
  detail: Scalar.optional(),
  icon: IconNameEnum.optional(),
  avatar: Scalar.optional(),
  lead: Scalar.optional(),
  value: Scalar.optional(),
  badge: Scalar.optional(),
  badgeTone: ToneEnum.optional(),
  url: z.string().regex(HTTP_URL).optional(),
})
export type RowItem = z.infer<typeof RowItem>

/** Whether a row carries more than its words, so it draws as a row, not a bullet. */
export function isRichRow(row: unknown): row is RowItem {
  if (!row || typeof row !== 'object') return false
  const item = row as RowItem
  return [item.icon, item.avatar, item.lead, item.value, item.badge, item.url].some(
    (part) => part !== undefined && part !== null && part !== '',
  )
}

/**
 * One change: how much (`value`, a number or text with a sign and a unit),
 * against what (`label`), and which direction is the good one.
 */
const DeltaItem = z.object({
  value: z.union([z.number(), z.string()]),
  label: z.string().optional(),
  good: DeltaGoodEnum.optional(),
})
export type DeltaItem = z.infer<typeof DeltaItem>

/**
 * The changes a `Metric` shows: its `deltas` when it has any, else its one
 * `delta`. Never both: `deltas` is written in place of `delta`, and a view
 * that carries the two would otherwise show one change twice over. Read by
 * the renderer and the Markdown export, so a copy lists what is drawn.
 */
export function metricChanges(props: {
  delta?: number | string
  deltas?: readonly DeltaItem[]
}): readonly DeltaItem[] {
  if (props.deltas?.length) return props.deltas
  return props.delta === undefined ? [] : [{ value: props.delta }]
}

/** A change as one piece of Markdown: the amount, then what it is against. */
const deltaMarkdown = (delta: DeltaItem): string =>
  markdown.text(
    [String(delta.value), delta.label].filter(Boolean).join(' '),
  )

/**
 * A calendar day (`2026-11-12`) or a moment on one (`2026-11-12T10:00`, with
 * an optional `Z` or `+02:00`). A fixed format rather than free text, so the
 * event card can draw the day and the time range without guessing.
 */
export const ISO_MOMENT =
  /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2})?(Z|[+-]\d{2}:\d{2})?)?$/

/** A cell as plain text; `markdown.table` escapes it. */
const cellText = (value: unknown): string =>
  value === null || value === undefined
    ? ''
    : typeof value === 'object'
      ? JSON.stringify(value)
      : String(value)

/** Column keys of object rows: the given ones, else the first row's. */
export function rowKeys(
  rows: readonly unknown[],
  columns?: readonly string[],
): string[] {
  if (columns?.length) return [...columns]
  const first = rows.find((row) => row && typeof row === 'object')
  if (!first || Array.isArray(first)) {
    const width = Math.max(0, ...rows.map((r) => (Array.isArray(r) ? r.length : 0)))
    return Array.from({ length: width }, (_, i) => `Column ${i + 1}`)
  }
  return Object.keys(first)
}

/** A row's cells in column order, whether it is an object or already picked. */
export function rowCells(row: unknown, keys: readonly string[]): unknown[] {
  if (Array.isArray(row)) return keys.map((_, i) => row[i] ?? null)
  if (row && typeof row === 'object') {
    const record = row as Record<string, unknown>
    return keys.map((key) => record[key] ?? null)
  }
  return keys.map((_, i) => (i === 0 ? row : null))
}

function tableMarkdown(rows: readonly unknown[], columns?: readonly string[]) {
  const keys = rowKeys(rows, columns)
  if (keys.length === 0) return ''
  return markdown.table(
    keys,
    rows.map((row) => rowCells(row, keys).map(cellText)),
  )
}

/**
 * A number in the reader's locale; anything else as its text. Without a
 * format a number still gets its digit grouping, so only call this where the
 * author asked for a number to be shaped: a year or an id must stay as it is.
 */
export function formatNumber(
  value: unknown,
  format?: NumberFormat,
  /** Decimals the value needs, where two would merge neighbours (a bin edge). */
  digits = 2,
): string {
  if (typeof value !== 'number') {
    return value === null || value === undefined ? '' : String(value)
  }
  if (format === NumberFormat.Percent) {
    return new Intl.NumberFormat(undefined, {
      style: 'percent',
      // A percent spends two of the value's decimals.
      maximumFractionDigits: Math.max(1, digits - 2),
    }).format(value)
  }
  return new Intl.NumberFormat(undefined, {
    notation: format === NumberFormat.Compact ? 'compact' : 'standard',
    maximumFractionDigits: Math.max(2, digits),
  }).format(value)
}

/** How one `DataTable` column draws its cells (`cells.<key>`). */
export interface CellStyle {
  as?: CellKind
  tones?: Record<string, Tone>
  toneBy?: string
  urlBy?: string
  noteBy?: string
  good?: DeltaGood
  format?: NumberFormat
  prefix?: string
  suffix?: string
}

/**
 * Which columns a `DataTable` reads and which of them it shows. Shared by the
 * renderer and the Markdown export, so a copied table has the columns the
 * drawn one has.
 *
 * Read but not shown: the group column (its value is the heading the rows sit
 * under) and the ones that only carry another cell's tone, address or note. A
 * column that names itself stays. The filter column is read too, and shown
 * only if the table lists it.
 */
export function tableColumns(
  rows: readonly unknown[],
  options: {
    columns?: readonly string[]
    groupBy?: string
    filterBy?: string
    cells?: Record<string, CellStyle>
  },
): { allKeys: string[]; shown: number[] } {
  const keys = rowKeys(rows, options.columns)
  const styles = Object.entries(options.cells ?? {})
  const lookupsOf = (style: CellStyle) =>
    [style.toneBy, style.urlBy, style.noteBy].filter((key): key is string =>
      Boolean(key),
    )
  const selfReferenced = new Set(
    styles
      .filter(([key, style]) => lookupsOf(style).includes(key))
      .map(([key]) => key),
  )
  const lookups = styles.flatMap(([, style]) => lookupsOf(style))
  const hidden = new Set(
    [
      options.groupBy,
      ...lookups.filter((key) => !selfReferenced.has(key)),
    ].filter((key): key is string => Boolean(key)),
  )
  const allKeys = [
    ...new Set([
      ...keys,
      ...hidden,
      ...lookups,
      ...(options.filterBy ? [options.filterBy] : []),
    ]),
  ]
  return {
    allKeys,
    shown: keys
      .map((key) => allKeys.indexOf(key))
      .filter((i) => !hidden.has(allKeys[i])),
  }
}

/**
 * A cell's value as its column shapes it: prefix, number format, suffix. A
 * number is shaped only where the column asks, so a year or an id in a column
 * without `format` stays exactly as the data has it.
 */
export function shapeCell(
  value: unknown,
  style: CellStyle | undefined,
  digits?: number,
): string {
  if (!style) return cellText(value)
  return `${style.prefix ?? ''}${
    typeof value === 'number' && style.format
      ? formatNumber(value, style.format, digits)
      : cellText(value)
  }${style.suffix ?? ''}`
}

/** A change as text: its sign, then the size. */
export function shapeDelta(value: number, style: CellStyle): string {
  const sign = value > 0 ? '+' : value < 0 ? '−' : ''
  return `${sign}${shapeCell(Math.abs(value), style)}`
}

const SUPERSCRIPT = '⁰¹²³⁴⁵⁶⁷⁸⁹'
const superscript = (n: number) =>
  String(n).replace(/\d/g, (digit) => SUPERSCRIPT[Number(digit)])

/** An address inside `[text](…)`: nothing in it may close the link or split a cell. */
const linkTarget = (url: string) =>
  url.replace(/[()|]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)

/**
 * A `DataTable` as Markdown, drawn the way the table draws: the columns it
 * shows, numbers shaped, links as links. A cell's note becomes a numbered mark
 * on the cell and a line under the table, so the reasoning survives a copy.
 */
function dataTableMarkdown(props: {
  rows: readonly unknown[]
  columns?: readonly string[]
  groupBy?: string
  filterBy?: string
  cells?: Record<string, CellStyle>
}): string {
  const { allKeys, shown } = tableColumns(props.rows, props)
  // The group column leads the Markdown table, where there are no headings.
  const groupIndex = props.groupBy ? allKeys.indexOf(props.groupBy) : -1
  const columns = groupIndex === -1 ? shown : [groupIndex, ...shown]
  if (columns.length === 0) return ''

  const notes: string[] = []
  const cell = (row: unknown[], index: number): string => {
    const value = row[index]
    const style = props.cells?.[allKeys[index]]
    if (!style || cellText(value) === '') return markdown.text(cellText(value))
    const read = (key: string) => row[allKeys.indexOf(key)]
    let text = markdown.text(
      style.as === CellKind.Delta && typeof value === 'number'
        ? shapeDelta(value, style)
        : shapeCell(value, style),
    )
    if (style.as === CellKind.Link) {
      const url = cellText(style.urlBy ? read(style.urlBy) : value)
      if (HTTP_URL.test(url)) text = `[${text}](${linkTarget(url)})`
    }
    const note = style.noteBy ? cellText(read(style.noteBy)).trim() : ''
    if (note) {
      // The same reasoning on several cells is written once.
      const known = notes.indexOf(note)
      text += superscript(known === -1 ? notes.push(note) : known + 1)
    }
    return text
  }

  const line = (cells: readonly string[]) => `| ${cells.join(' | ')} |`
  const table = [
    line(columns.map((index) => markdown.text(allKeys[index]))),
    line(columns.map(() => '---')),
    ...props.rows.map((row) => {
      const cells = rowCells(row, allKeys)
      return line(columns.map((index) => cell(cells, index)))
    }),
  ].join('\n')
  if (notes.length === 0) return table
  return `${table}\n\n${notes
    .map((note, i) => `${i + 1}. ${markdown.text(note)}`)
    .join('\n')}`
}

const formatScalar = (value: Scalar | undefined) =>
  value === null || value === undefined ? '' : String(value)

/** A row as one Markdown line, without its list marker. */
function rowMarkdown(row: RowItem): string {
  const title = markdown.text(formatScalar(row.title))
  const lead = formatScalar(row.lead)
  const detail = formatScalar(row.detail)
  const value = formatScalar(row.value)
  const badge = formatScalar(row.badge)
  return [
    lead ? `${markdown.text(lead)}:` : '',
    // A link only where the row draws one: a bound row's address is data.
    row.url && HTTP_URL.test(row.url)
      ? `[${title}](${linkTarget(row.url)})`
      : title,
    detail ? `— ${markdown.text(detail)}` : '',
    value ? `(${markdown.text(value)})` : '',
    badge ? `[${markdown.text(badge)}]` : '',
  ]
    .filter(Boolean)
    .join(' ')
}

/** An uploaded picture as documents write one: `![alt](upload:<id>)`. */
const imageMarkdown = (src: string, alt?: string): string =>
  `![${markdown.text(alt ?? '')}](${src})`

/** Code inside a fence longer than any run of backticks it holds. */
function codeMarkdown(text: string, language?: string): string {
  const longest = Math.max(0, ...(text.match(/`+/g) ?? []).map((run) => run.length))
  const fence = '`'.repeat(Math.max(3, longest + 1))
  return `${fence}${language && CODE_LANGUAGE.test(language) ? language : ''}\n${text}\n${fence}`
}

/**
 * A `Heatmap`'s rows as a grid: the column and row labels in the order the
 * data first names them, and the number where a row and a column meet. Shared
 * by the renderer and the Markdown export, so both lay the same cells out.
 *
 * One row of data is one cell. Where two rows name the same cell the later
 * one is shown: adding them up would be wrong for a rate or an average, and
 * the view cannot know which it holds.
 *
 * `dense` says whether the grid is small enough to lay out whole. A thousand
 * rows that each name their own column and row would be a million cells,
 * nearly all blank; past `HEATMAP_GRID_LIMIT` both readers list `cells`, the
 * numbers that exist, instead.
 */
export const HEATMAP_GRID_LIMIT = 2000

export interface HeatmapCell {
  x: string
  y: string
  value: number
}

export function heatmapGrid(
  data: readonly Record<string, unknown>[],
  keys: { x: string; y: string; value: string },
): {
  xs: string[]
  ys: string[]
  at: (y: string, x: string) => number | undefined
  low: number
  high: number
  /** Every cell that holds a number, in the order the data first names it. */
  cells: HeatmapCell[]
  dense: boolean
} {
  const xs = new Set<string>()
  const ys = new Set<string>()
  const cells = new Map<string, HeatmapCell>()
  // A label may hold any character, so the pair is keyed by both lengths.
  const cellKey = (y: string, x: string) => `${y.length}:${y}${x}`
  for (const row of data) {
    const x = cellText(row[keys.x])
    const y = cellText(row[keys.y])
    if (x === '' || y === '') continue
    xs.add(x)
    ys.add(y)
    const value = row[keys.value]
    if (typeof value === 'number' && Number.isFinite(value)) {
      cells.set(cellKey(y, x), { x, y, value })
    }
  }
  // Not `Math.min(...values)`: spreading a long list overflows the stack.
  let low = Number.POSITIVE_INFINITY
  let high = Number.NEGATIVE_INFINITY
  for (const { value } of cells.values()) {
    if (value < low) low = value
    if (value > high) high = value
  }
  return {
    xs: [...xs],
    ys: [...ys],
    at: (y, x) => cells.get(cellKey(y, x))?.value,
    low: cells.size ? low : 0,
    high: cells.size ? high : 0,
    cells: [...cells.values()],
    dense: xs.size * ys.size <= HEATMAP_GRID_LIMIT,
  }
}

/** A share (0 to 1) as a whole percent; nothing where there is no share. */
export const sharePercent = (share: number | undefined): string =>
  share === undefined ? '' : `${Math.round(share * 100)}%`

/**
 * Each bin's range as text: "10 – 20", or the one value all of it holds.
 * Worked out for the bins together, so every edge is written the same way.
 */
export function binLabels(
  bins: readonly { from: number; to: number }[],
  style: CellStyle | undefined,
): string[] {
  if (bins.length === 0) return []
  // Two decimals, or as many as the width needs: bins 0.001 wide would all
  // read "0 – 0" at two.
  const digits = widthDigits(bins[0].to - bins[0].from)
  let shape = (n: number) =>
    style?.format
      ? shapeCell(n, style, digits)
      : shapeCell(roundTo(n, digits), style)
  if (style?.format === NumberFormat.Compact) {
    // Compact notation rounds at its own scale (1,200,000 and 1,202,500 are
    // both "1.2M"): more decimals until the edges come apart, else the
    // numbers written out.
    const edges = [bins[0].from, ...bins.map((bin) => bin.to)]
    const apart = (d: number) =>
      edges.every(
        (n, i) =>
          i === 0 ||
          n === edges[i - 1] ||
          shapeCell(n, style, d) !== shapeCell(edges[i - 1], style, d),
      )
    let d = digits
    while (d < digits + 3 && !apart(d)) d += 1
    const written = { ...style, format: NumberFormat.Number }
    shape = apart(d)
      ? (n) => shapeCell(n, style, d)
      : (n) => shapeCell(n, written, digits)
  }
  return bins.map((bin) =>
    bin.from === bin.to
      ? shape(bin.from)
      : `${shape(bin.from)} – ${shape(bin.to)}`,
  )
}

/** A bin edge is a division: keep two decimals of it, not sixteen. */
const roundTo = (n: number, places: number) => {
  const scale = 10 ** places
  return Math.round(n * scale) / scale
}

/**
 * The fewest decimals, two or more, that hold a bin width whole. Every edge
 * is a multiple of the width, so they then hold every edge too.
 */
function widthDigits(width: number): number {
  let digits = 2
  while (digits < 12 && Math.abs(roundTo(width, digits) - width) > width * 1e-9) {
    digits += 1
  }
  return digits
}

/** A box statistic: an interpolation, so two decimals, unless a format shapes it. */
export const shapeStat = (n: number, style: CellStyle): string =>
  style.format ? shapeCell(n, style) : shapeCell(roundTo(n, 2), style)

function distributionMarkdown(props: {
  kind: DistributionKind
  data: Record<string, unknown>[]
  value: string
  groupBy?: string
  bins?: number
  format?: NumberFormat
  prefix?: string
  suffix?: string
}): string {
  if (props.kind === DistributionKind.Histogram) {
    const bins = histogramBins(columnNumbers(props.data, props.value), props.bins)
    if (bins.length === 0) return ''
    const labels = binLabels(bins, props)
    return markdown.table(
      [props.value, 'Count'],
      bins.map((bin, i) => [labels[i], String(bin.count)]),
    )
  }
  const groups = boxGroups(props.data, props)
  if (groups.length === 0) return ''
  const shape = (n: number) => shapeStat(n, props)
  return markdown.table(
    [
      ...(props.groupBy ? [props.groupBy] : []),
      'Count',
      'Low',
      'Q1',
      'Median',
      'Q3',
      'High',
      'Outliers',
    ],
    groups.map(([name, stats]) => [
      ...(props.groupBy ? [name] : []),
      String(stats.count),
      shape(stats.low),
      shape(stats.q1),
      shape(stats.median),
      shape(stats.q3),
      shape(stats.high),
      stats.outliers.map(shape).join(', '),
    ]),
  )
}

/** The props every analytics component takes to shape its numbers. */
const NUMBER_STYLE = {
  format: NumberFormatEnum.optional(),
  prefix: z.string().optional(),
  suffix: z.string().optional(),
}

export const genUiCatalog = defineCatalog({
  components: {
    Card: {
      description:
        'A titled panel that groups other components. Use one per topic; nest Stack or Grid inside for layout. `tone` marks the panel with its icon by the title: use it for the one panel the reader must not miss. A Metric inside a Card draws as the card\'s own number, without its tile. `badge` is a short status beside the title, coloured by `badgeTone`. `footer` is one quiet line at the foot: when it was updated, where it comes from. `image` (an upload, as for `Image`) heads the card with a picture, described by `imageAlt`. `maxHeight` (`sm`, `md`, `lg`) caps how tall the card\'s content may grow: past it the content fades out above a button that shows the rest. Give every card of a gallery (a Grid of Cards) the same one, so one long card does not stretch its row.',
      container: true,
      props: z.object({
        title: z.string().optional(),
        description: z.string().optional(),
        tone: ToneEnum.optional(),
        badge: z.string().optional(),
        badgeTone: ToneEnum.optional(),
        footer: z.string().optional(),
        image: z.string().regex(UPLOAD_REF).optional(),
        imageAlt: z.string().optional(),
        maxHeight: SizeEnum.optional(),
      }),
      markdown: (props, children) =>
        [
          props.image ? imageMarkdown(props.image, props.imageAlt) : '',
          props.title ? markdown.heading(3, props.title) : '',
          props.badge ? markdown.text(props.badge) : '',
          props.description ? markdown.paragraph(props.description) : '',
          children,
          props.footer ? markdown.paragraph(props.footer) : '',
        ]
          .filter(Boolean)
          .join('\n\n'),
    },
    Stack: {
      description:
        'Lays its children out in a column (default) or a row, with even spacing.',
      container: true,
      props: z.object({
        direction: StackDirectionEnum.optional(),
        gap: GapEnum.optional(),
      }),
    },
    Grid: {
      description:
        'Lays its children out in equal columns that wrap to one column on narrow screens. Good for rows of Metrics or Cards.',
      container: true,
      props: z.object({
        columns: z.number().min(1).max(4).optional(),
        gap: GapEnum.optional(),
      }),
    },
    Split: {
      description:
        'A wide main column beside a narrow rail, for a dashboard: the detail in the main column, a few small Cards in the rail. Takes exactly two children, in reading order; `side` says which one is the rail (`end`, the default, or `start`). Each child is usually a Stack. Falls to one column when narrow.',
      container: true,
      props: z.object({ side: SplitSideEnum.optional() }),
    },
    PageHeader: {
      description:
        "The top of a view: what it is about (`title`) and one line under it (`subtitle`: a category, an owner, a date). Nothing goes beside it: where the view's state is news, say it in the summary under it; where a status truly belongs by the title, put a `Badge` beside the PageHeader in a horizontal `Stack`. For a person or a company as the subject, use a `Profile`.",
      props: z.object({
        title: z.string(),
        subtitle: z.string().optional(),
      }),
      markdown: (props) =>
        [
          markdown.heading(2, props.title),
          props.subtitle ? markdown.text(props.subtitle) : '',
        ]
          .filter(Boolean)
          .join('\n\n'),
    },
    Tabs: {
      description:
        'Switches between its children, which must each be a Tab. Only one Tab shows at a time.',
      container: true,
      props: z.object({}),
    },
    Tab: {
      description: 'One page of a Tabs. Its label is the tab button.',
      container: true,
      props: z.object({ label: z.string() }),
      markdown: (props, children) =>
        [markdown.heading(4, props.label), children].filter(Boolean).join('\n\n'),
    },
    Disclosure: {
      description:
        'A section that opens and closes on click. Use for detail most readers can skip.',
      container: true,
      props: z.object({
        title: z.string(),
        defaultOpen: z.boolean().optional(),
      }),
      markdown: (props, children) =>
        [markdown.heading(4, props.title), children].filter(Boolean).join('\n\n'),
    },
    Divider: {
      description: 'A horizontal rule between groups of components.',
      props: z.object({}),
      markdown: () => '---',
    },
    Heading: {
      description: 'A section heading. Level 1 is the largest.',
      props: z.object({
        text: z.string(),
        level: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
      }),
      markdown: (props) => markdown.heading((props.level ?? 2) + 1, props.text),
    },
    Text: {
      description:
        'A paragraph. Inside it, `**bold**`, `*italic*`, `` `code` `` and `[a link](https://…)` (http or https) are formatted; nothing else of Markdown is, and a backslash keeps a mark literal (`\\*`). Use bold for the one phrase a reader must not miss, not for decoration. `muted` for secondary notes.',
      bind: ['text'],
      props: z.object({
        text: Scalar,
        muted: z.boolean().optional(),
      }),
      markdown: (props) => inlineMarkdown(formatScalar(props.text)),
    },
    Markdown: {
      description:
        'Formatted text with structure of its own, written in Markdown: paragraphs, `**bold**`, `*italic*`, lists (`- ` or `1. `), headings (`### `), `> ` quotes, tables, `` `code` `` and links (http or https). A single line break is kept, so lines of data joined by `\\n` read as lines. Pictures and HTML are not drawn. For a menu, a note, instructions or a description scraped from a page: text whose lines are not items of data. One paragraph is a `Text`; a list of things to show alike is a `List`. Bind `text` to a step holding the text.',
      bind: ['text'],
      props: z.object({
        text: Scalar,
      }),
      markdown: (props) => formatScalar(props.text).trim(),
    },
    Statement: {
      description:
        'A point and its explanation, as one paragraph: `lead` (the point, one short sentence) in full ink, then `text` (why, or what it means) in quiet ink, so the lead alone tells the reader the news. For an overview or a summary: at the top of a view, a panel or a section. `size`: `body` inside a panel, `large` (default) to open a view or a section, `display` once, for a page whose point is a statement. Plain text; no Markdown.',
      props: z.object({
        lead: z.string(),
        text: z.string().optional(),
        size: StatementSizeEnum.optional(),
      }),
      markdown: (props) =>
        [`**${markdown.text(props.lead)}**`, props.text ? markdown.text(props.text) : '']
          .filter(Boolean)
          .join(' '),
    },
    Code: {
      description:
        'Code, a command, a query or a config exactly as written: monospace, line breaks and indentation kept, with a copy button. `language` names what it is written in ("sql", "json", "bash"); `title` says what it is (a file name, "Query"). Not for prose, and not coloured by syntax.',
      bind: ['text'],
      props: z.object({
        text: Scalar,
        language: z.string().regex(CODE_LANGUAGE).optional(),
        title: z.string().optional(),
      }),
      markdown: (props) =>
        [
          props.title ? `**${markdown.text(props.title)}**` : '',
          codeMarkdown(formatScalar(props.text), props.language),
        ]
          .filter(Boolean)
          .join('\n\n'),
    },
    Callout: {
      description:
        'A note set apart from the text, its tone shown by its icon and title: `accent` for information, `success` for a good outcome, `warning` for something to watch, `danger` for a problem.',
      props: z.object({
        title: z.string().optional(),
        text: z.string(),
        tone: ToneEnum.optional(),
      }),
      markdown: (props) =>
        `> ${[props.title ? `**${markdown.text(props.title)}**` : '', markdown.text(props.text)]
          .filter(Boolean)
          .join(' ')}`,
    },
    Badge: {
      description: 'A short label, such as a status.',
      props: z.object({
        text: z.string(),
        tone: ToneEnum.optional(),
      }),
      markdown: (props) => markdown.text(props.text),
    },
    Chip: {
      description:
        'A thing referred to, as a small pill: a person, a date, a document, a tag. Led by an `icon`, or by `avatar` (a name, shown as initials) for a person; `url` (http or https) makes it open that address. `tone` colours the icon, or adds a dot where there is none. For a state ("Won", "At risk") use a `Badge`; a Chip names a thing, it does not judge it.',
      bind: ['text'],
      props: z.object({
        text: Scalar,
        icon: IconNameEnum.optional(),
        avatar: Scalar.optional(),
        tone: ToneEnum.optional(),
        url: z.string().regex(HTTP_URL).optional(),
      }),
      markdown: (props) => {
        const text = markdown.text(formatScalar(props.text))
        return props.url ? `[${text}](${linkTarget(props.url)})` : text
      },
    },
    Image: {
      description:
        'A picture the host provides: `src` is an uploaded file, written `upload:<id>`. Web addresses are refused. `alt` says what it shows, for readers who cannot see it and wherever it cannot load. `caption` is a line under it. `ratio` crops it to a frame (`wide` 16:9, `square`, `portrait` 3:4); left out, it keeps its own shape. Several side by side go in a `Grid`.',
      props: z.object({
        src: z.string().regex(UPLOAD_REF),
        alt: z.string().min(1),
        caption: z.string().optional(),
        ratio: ImageRatioEnum.optional(),
      }),
      markdown: (props) =>
        [
          imageMarkdown(props.src, props.alt),
          props.caption ? markdown.paragraph(props.caption) : '',
        ]
          .filter(Boolean)
          .join('\n\n'),
    },
    Metric: {
      description:
        'One headline number, and optionally its `label` above, its change (`delta`) and a short `note` under it. In a Card, prefer no `label` and a `value` that says it whole ("2 missed SLAs", "18% below commitment"). `tone` colours the number: `success` for a good one, `warning` for one to watch, `danger` for a bad one. `delta` is shown as given, with an arrow by its sign: a number (12, -3), or text with a sign and a unit ("+4%", "-2 pts"); `format` applies to `value` only. `deltas` takes up to three changes in place of `delta`, each { value, label, good }: `label` is what it is against ("vs last month"), and `good: "down"` is for a number where a fall is the good news (churn, cost), so the fall draws green. `spark` is the number\'s recent history, oldest first, drawn as a small line under it. Bind `value` to a step holding a number.',
      bind: ['value', 'delta', 'deltas', 'spark'],
      props: z.object({
        label: z.string().optional(),
        value: Scalar,
        delta: z.union([z.number(), z.string()]).optional(),
        deltas: z.array(DeltaItem).max(3).optional(),
        spark: z.array(z.number()).optional(),
        format: NumberFormatEnum.optional(),
        prefix: z.string().optional(),
        suffix: z.string().optional(),
        note: z.string().optional(),
        tone: ToneEnum.optional(),
      }),
      markdown: (props) => {
        const changes = metricChanges(props).map(deltaMarkdown)
        return `${props.label ? `${markdown.text(props.label)}: ` : ''}${markdown.text(
          `${props.prefix ?? ''}${formatScalar(props.value)}${props.suffix ?? ''}`,
        )}${changes.length > 0 ? ` (${changes.join(', ')})` : ''}${props.note ? ` (${markdown.text(props.note)})` : ''}`
      },
    },
    Delta: {
      description:
        'One change on its own: `value` is shown as given, with an arrow by its sign (a number, or text with a sign and a unit: "+4%", "-2 pts"), and `label` says what it is against ("vs last month"). A rise draws green and a fall red; `good: "down"` turns that round, for a number where a fall is the good news (churn, cost). For a change that belongs to a headline number, use the `delta` of a `Metric` instead.',
      bind: ['value'],
      props: DeltaItem,
      markdown: deltaMarkdown,
    },
    KeyValue: {
      description:
        'Label and value pairs, one per line. `items` is a list of { label, value }, or of [label, value] pairs (bind it with `columns`).',
      bind: ['items'],
      props: z.object({
        items: z.array(
          z.union([
            z.object({ label: Scalar, value: Scalar }),
            z.tuple([Scalar, Scalar]),
          ]),
        ),
      }),
      markdown: (props) =>
        props.items
          .map((item) => {
            const [label, value] = Array.isArray(item)
              ? item
              : [item.label, item.value]
            return `- ${markdown.text(formatScalar(label))}: ${markdown.text(formatScalar(value))}`
          })
          .join('\n'),
    },
    DataTable: {
      description:
        'Rows as a table the reader can search, sort and page. Bind `rows` to a step holding rows; `columns` picks and orders the columns (by key). `groupBy` names a column key: rows with the same value sit under one heading the reader can close, and the table no longer pages. `filterBy` names a column key whose values become filter chips above the table. `cells` maps a column key to how its cells draw: `as: "badge"` for a status, `as: "delta"` for a change (a positive number green with a plus, a negative one red; `good: "down"` turns the colours round for a column where a fall is the good news), `as: "link"` with `urlBy` naming the column that holds the address; `tones` colours a cell by its value, `toneBy` by the tone named in another column of the same row; `format`, `prefix` and `suffix` shape a number; `noteBy` names the column holding where a cell\'s value comes from or how it was worked out, which the reader opens by pointing at the cell. A column used only for another column\'s `toneBy`/`urlBy`/`noteBy` is hidden; self-referenced columns stay visible.',
      bind: ['rows'],
      props: z.object({
        rows: z.array(Row),
        columns: z.array(z.string()).optional(),
        groupBy: z.string().optional(),
        filterBy: z.string().optional(),
        cells: z
          .record(
            z.string(),
            z.object({
              as: CellKindEnum.optional(),
              tones: z.record(z.string(), ToneEnum).optional(),
              toneBy: z.string().optional(),
              urlBy: z.string().optional(),
              noteBy: z.string().optional(),
              good: DeltaGoodEnum.optional(),
              format: NumberFormatEnum.optional(),
              prefix: z.string().optional(),
              suffix: z.string().optional(),
            }),
          )
          .optional(),
        search: z.boolean().optional(),
        sort: z.boolean().optional(),
        pageSize: z.number().min(5).max(100).optional(),
      }),
      markdown: dataTableMarkdown,
    },
    Chart: {
      description:
        'A bar, line, area or pie chart. Bind `data` to a step holding rows (without `columns` on the binding); `x` names the label key and `y` the numeric keys (one per series; pie takes one). `horizontal` lays bars on their side, for long labels or a ranking (bar only). `highlight` lists the `x` values to mark: the other bars or slices step back, and a line gets a point there. `forecastFrom` is the `x` value where the forecast starts: from there bars draw hollow and a line dashed (not pie, not a stacked area). Bar only: `normalize` with `stacked` draws every bar to 100%, its series as shares; `target` names a numeric key drawn as a tick across each bar, for a goal or a budget to read the bar against; `mark: "lollipop"` draws a thin stem with a dot in place of each bar, for many categories, and `mark: "dumbbell"` takes exactly two `y` keys and joins them with a line, to show the gap or the change between them. Line only: `ranked` plots each series\' rank at every `x` (1 at the top) in place of its value, to show who overtook whom; a line over two rows is a slope chart.',
      bind: ['data'],
      props: z.object({
        kind: ChartKindEnum,
        data: z.array(z.record(z.string(), z.unknown())),
        x: z.string(),
        y: z.union([z.string(), z.array(z.string()).min(1)]),
        stacked: z.boolean().optional(),
        horizontal: z.boolean().optional(),
        highlight: z.array(z.union([z.string(), z.number()])).optional(),
        forecastFrom: z.union([z.string(), z.number()]).optional(),
        normalize: z.boolean().optional(),
        target: z.string().optional(),
        mark: ChartMarkEnum.optional(),
        ranked: z.boolean().optional(),
      })
        .superRefine((props, ctx) => {
          if (props.mark !== ChartMark.Dumbbell) return
          if (!Array.isArray(props.y) || props.y.length !== 2) {
            ctx.addIssue({
              code: 'custom',
              path: ['y'],
              message:
                'A dumbbell joins two values: `y` must list exactly two keys.',
            })
          }
        }),
      markdown: (props) => {
        const ys = Array.isArray(props.y) ? props.y : [props.y]
        return tableMarkdown(props.data, [
          ...new Set([props.x, ...ys, ...(props.target ? [props.target] : [])]),
        ])
      },
    },
    Scatter: {
      description:
        'Points placed by two numbers, to show how one moves with the other and which points sit apart. Bind `data` to a step holding rows (without `columns` on the binding); `x` and `y` name the numeric keys. `labelBy` names the key that says what a point is (shown when the reader points at it), `sizeBy` a numeric key that sets its size, `groupBy` a key that sorts points into coloured groups (six at most read well).',
      bind: ['data'],
      props: z.object({
        data: z.array(z.record(z.string(), z.unknown())),
        x: z.string(),
        y: z.string(),
        labelBy: z.string().optional(),
        sizeBy: z.string().optional(),
        groupBy: z.string().optional(),
      }),
      markdown: (props) =>
        tableMarkdown(props.data, [
          ...new Set(
            [props.labelBy, props.groupBy, props.x, props.y, props.sizeBy].filter(
              (key): key is string => Boolean(key),
            ),
          ),
        ]),
    },
    Heatmap: {
      description:
        'A grid of numbers shaded by size, to show where the high and low ones gather: activity by weekday and hour, a score by team and month. Bind `data` to a step holding rows (without `columns` on the binding), one row per cell: `x` names the key for the column, `y` the key for the row and `value` the numeric key. Columns and rows come in the order the data first names them, so sort in the query. `format`, `prefix` and `suffix` shape the numbers; `hideValues` shows the shading alone, with the range under it.',
      bind: ['data'],
      props: z.object({
        data: z.array(z.record(z.string(), z.unknown())),
        x: z.string(),
        y: z.string(),
        value: z.string(),
        format: NumberFormatEnum.optional(),
        prefix: z.string().optional(),
        suffix: z.string().optional(),
        hideValues: z.boolean().optional(),
      }),
      markdown: (props) => {
        const grid = heatmapGrid(props.data, props)
        if (grid.xs.length === 0) return ''
        if (!grid.dense) {
          return markdown.table(
            [props.y, props.x, props.value],
            grid.cells.map((cell) => [
              cell.y,
              cell.x,
              shapeCell(cell.value, props),
            ]),
          )
        }
        return markdown.table(
          [props.y, ...grid.xs],
          grid.ys.map((y) => [
            y,
            ...grid.xs.map((x) => {
              const value = grid.at(y, x)
              return value === undefined ? '' : shapeCell(value, props)
            }),
          ]),
        )
      },
    },
    Distribution: {
      description:
        'How a set of numbers is spread. Bind `data` to a step holding rows (without `columns` on the binding), one row per measurement; `value` names the numeric key. `kind: "histogram"` counts the values into bins of equal width (`bins` is about how many to aim for, as the edges are kept to round numbers; left out, it follows the number of values) and shows where they pile up. `kind: "box"` draws the median, the middle half and the range, with the values far outside as dots; `groupBy` names a key and gives one box per group, to compare them. `format`, `prefix` and `suffix` shape the numbers. Pass the raw rows, not counts: the component does the counting.',
      bind: ['data'],
      props: z.object({
        kind: DistributionKindEnum,
        data: z.array(z.record(z.string(), z.unknown())),
        value: z.string(),
        groupBy: z.string().optional(),
        bins: z.number().min(1).max(40).optional(),
        ...NUMBER_STYLE,
      }),
      markdown: distributionMarkdown,
    },
    Funnel: {
      description:
        'What is left at each stage of a process: visitors, sign-ups, trials, customers. Bind `data` to a step holding rows (without `columns` on the binding), one row per stage in order; `label` names the key for the stage and `value` the numeric key. Each stage shows its number, its share of the first stage and its share of the one before. `format`, `prefix` and `suffix` shape the numbers.',
      bind: ['data'],
      props: z.object({
        data: z.array(z.record(z.string(), z.unknown())),
        label: z.string(),
        value: z.string(),
        ...NUMBER_STYLE,
      }),
      markdown: (props) => {
        const stages = funnelStages(props.data, props)
        if (stages.length === 0) return ''
        return markdown.table(
          [props.label, props.value, 'Of first', 'Of previous'],
          stages.map((stage) => [
            stage.label,
            shapeCell(stage.value, props),
            sharePercent(stage.ofFirst),
            sharePercent(stage.ofPrevious),
          ]),
        )
      },
    },
    Treemap: {
      description:
        'Parts of a whole as rectangles sized by their number, for more parts than a pie can hold. Bind `data` to a step holding rows (without `columns` on the binding); `label` names the key for each part and `value` the numeric key (above zero). `groupBy` names a key that gathers the parts into coloured groups (six at most read well). `format`, `prefix` and `suffix` shape the numbers.',
      bind: ['data'],
      props: z.object({
        data: z.array(z.record(z.string(), z.unknown())),
        label: z.string(),
        value: z.string(),
        groupBy: z.string().optional(),
        ...NUMBER_STYLE,
      }),
      markdown: (props) =>
        tableMarkdown(props.data, [
          ...new Set(
            [props.groupBy, props.label, props.value].filter(
              (key): key is string => Boolean(key),
            ),
          ),
        ]),
    },
    Flow: {
      description:
        'How a quantity moves between stages, as bands as wide as what they carry (a Sankey diagram): where visitors come from and what they do next, how a budget splits. Bind `data` to a step holding rows (without `columns` on the binding), one row per link: `from` and `to` name the keys for the two ends and `value` the numeric key (above zero). A name that appears as a `to` and later as a `from` is one node, so links chain into columns. The flow must not return to where it started. `format`, `prefix` and `suffix` shape the numbers.',
      bind: ['data'],
      props: z.object({
        data: z.array(z.record(z.string(), z.unknown())),
        from: z.string(),
        to: z.string(),
        value: z.string(),
        ...NUMBER_STYLE,
      }),
      markdown: (props) => {
        const graph = flowGraph(props.data, props)
        if (graph.links.length === 0) return ''
        return markdown.table(
          [props.from, props.to, props.value],
          graph.links.map((link) => [
            graph.nodes[link.source],
            graph.nodes[link.target],
            shapeCell(link.value, props),
          ]),
        )
      },
    },
    List: {
      description:
        'A list of items. `rows` is a list of strings (bind it with `column`), or of objects: `title` and an optional `detail` line draw as bullets. Give rows more and they draw as rows instead, one line each: what leads the row (`icon`, or `avatar` with a name to show its initials, or `lead` for a short text such as a time), and what trails it (`value`, and `badge` with `badgeTone` for a status); `url` (http or https) makes the title a link. Use the same parts on every row of a list.',
      bind: ['rows'],
      props: z.object({
        rows: z.array(z.union([Scalar, RowItem])),
        ordered: z.boolean().optional(),
      }),
      markdown: (props) =>
        props.rows
          .map((row, i) => {
            const marker = props.ordered ? `${i + 1}.` : '-'
            return row && typeof row === 'object'
              ? `${marker} ${rowMarkdown(row)}`
              : `${marker} ${markdown.text(formatScalar(row))}`
          })
          .join('\n'),
    },
    Row: {
      description:
        'One line about one thing: a setting, a person, a file, a step. `title` and an optional `detail` under it; what leads it is one of `icon`, `avatar` (a name, shown as initials) or `lead` (a short text such as a time); what trails it is `value` and/or `badge` with `badgeTone`. `url` (http or https) makes the title a link. For several of the same kind use a `List` with these parts on its rows, which also binds to data.',
      bind: ['title', 'detail', 'value'],
      props: RowItem,
      markdown: (props) => rowMarkdown(props),
    },
    Icon: {
      description:
        'One icon from a fixed set, by `name`. `label` says what it means for readers who cannot see it; leave it out only when text beside it already says so. `tone` colours it, `size` is `sm`, `md` (default) or `lg`.',
      props: z.object({
        name: IconNameEnum,
        label: z.string().optional(),
        tone: ToneEnum.optional(),
        size: SizeEnum.optional(),
      }),
      markdown: (props) => (props.label ? markdown.text(props.label) : ''),
    },
    Avatar: {
      description:
        'A person or a company shown as initials: a circle for a `person` (default), a rounded square for a `company`. `name` is who; `size` is `sm`, `md` (default) or `lg`.',
      bind: ['name'],
      props: z.object({
        name: Scalar,
        kind: ProfileKindEnum.optional(),
        size: SizeEnum.optional(),
      }),
      markdown: (props) => markdown.text(formatScalar(props.name)),
    },
    AvatarGroup: {
      description:
        'Several people as overlapping initials, for who is on something. `names` in order (bind it with `column`); past `max` (default 4) the rest show as "+3".',
      bind: ['names'],
      props: z.object({
        names: z.array(Scalar),
        max: z.number().min(1).max(8).optional(),
        size: SizeEnum.optional(),
      }),
      markdown: (props) =>
        markdown.text(props.names.map(formatScalar).filter(Boolean).join(', ')),
    },
    Progress: {
      description:
        'A bar showing progress toward a total (`max`, default 100). Bind `value` to a step holding a number.',
      bind: ['value'],
      props: z.object({
        label: z.string().optional(),
        value: z.number(),
        max: z.number().optional(),
      }),
      markdown: (props) =>
        `${props.label ? `${markdown.text(props.label)}: ` : ''}${props.value} / ${props.max ?? 100}`,
    },
    Rating: {
      description:
        'A score drawn as a row of marks: `value` out of `max` (default 5, at most 10), filled to the fraction (4.4 fills four marks and most of a fifth), with the number beside them. `shape` is the mark: `star` (the default), `heart` or `circle`. `label` names what is rated, before the marks; `count` is how many ratings it rests on, after them (128, or "128 reviews"). For a review score, a grade or a level of confidence; a quantity is a `Metric`. Bind `value` to a step holding a number.',
      bind: ['value', 'count'],
      props: z
        .object({
          value: z.number().min(0),
          max: z.number().int().min(1).max(RATING_MAX_STARS).optional(),
          shape: z.enum(RatingShape).optional(),
          label: z.string().optional(),
          count: Scalar.optional(),
        })
        .superRefine((props, ctx) => {
          if (props.value > (props.max ?? RATING_STARS)) {
            ctx.addIssue({
              code: 'custom',
              path: ['value'],
              message: `A rating cannot be above its max (${props.max ?? RATING_STARS}).`,
            })
          }
        }),
      markdown: (props) => {
        const count = formatScalar(props.count)
        return `${props.label ? `${markdown.text(props.label)}: ` : ''}${formatNumber(props.value)} / ${props.max ?? RATING_STARS}${count ? ` (${markdown.text(count)})` : ''}`
      },
    },
    Spark: {
      description:
        'A small chart without axes, for the foot of a Card or under a Metric: `bars` (one per nonnegative value), `line` (a trend) or `dots` (values placed along a scale, to show where one sits among the rest). `highlight` lists the positions (from 0) to mark, coloured by `tone`. `label` says in words what it shows, for readers who cannot see it.',
      bind: ['values'],
      props: z
        .object({
          kind: SparkKindEnum,
          values: z.array(z.number()),
          highlight: z.array(z.number()).optional(),
          tone: ToneEnum.optional(),
          label: z.string().optional(),
        })
        .superRefine((props, ctx) => {
          if (props.kind !== SparkKind.Bars) return
          props.values.forEach((value, i) => {
            if (value < 0) {
              ctx.addIssue({
                code: 'custom',
                path: ['values', i],
                message:
                  'Bar values must be zero or greater. Use line or dots for signed values.',
              })
            }
          })
        }),
      markdown: (props) =>
        `${props.label ? `${markdown.text(props.label)}: ` : ''}${props.values.join(', ')}`,
    },
    Timeline: {
      description:
        'Events in order, each with a title and optionally a date and a detail line. Use for a plan, a history or the steps of a process. `tone` marks an event: `success` for done, `warning` for at risk, `danger` for a problem, `accent` for the current one.',
      bind: ['items'],
      props: z.object({
        items: z.array(
          z.object({
            title: Scalar,
            date: Scalar.optional(),
            detail: Scalar.optional(),
            tone: ToneEnum.optional(),
          }),
        ),
      }),
      markdown: (props) =>
        props.items
          .map((item) => {
            const date = formatScalar(item.date)
            const detail = formatScalar(item.detail)
            return `- ${date ? `${markdown.text(date)}: ` : ''}${markdown.text(formatScalar(item.title))}${detail ? ` — ${markdown.text(detail)}` : ''}`
          })
          .join('\n'),
    },
    EmailPreview: {
      description:
        'A draft email shown as the recipient would read it: sender, recipients, subject and body (plain text, line breaks kept). The reader can copy it. Use when the answer is an email to send.',
      props: z.object({
        from: z.string().optional(),
        to: z.string().optional(),
        cc: z.string().optional(),
        subject: z.string(),
        body: z.string(),
      }),
      markdown: (props) =>
        [
          [
            props.from ? `**From:** ${markdown.text(props.from)}` : '',
            props.to ? `**To:** ${markdown.text(props.to)}` : '',
            props.cc ? `**Cc:** ${markdown.text(props.cc)}` : '',
            `**Subject:** ${markdown.text(props.subject)}`,
          ]
            .filter(Boolean)
            .join('  \n'),
          markdown.paragraph(props.body),
        ].join('\n\n'),
    },
    SocialPost: {
      description:
        'A draft social post shown as it reads in the feed of `platform` (`linkedin` or `x`); near the platform limit it shows its length against it. The reader can copy it. `byline` is the line under the author: a headline on LinkedIn, the @handle on X.',
      props: z.object({
        platform: SocialPlatformEnum,
        author: z.string(),
        byline: z.string().optional(),
        text: z.string(),
      }),
      markdown: (props) =>
        [
          `**${markdown.text(props.author)}** (${SOCIAL_PLATFORMS[props.platform].name})`,
          markdown.paragraph(props.text),
        ].join('\n\n'),
    },
    ChatMessage: {
      description:
        'A draft message for a team chat, shown as it reads in the channel. The reader can copy it. Set `platform` (`slack` or `teams`) when the draft is for that app: it is then drawn as that app lays a message out and named for it. `channel` is where it goes ("#sales" in Slack, "Sales > General" in Teams), `time` a short time as shown ("10:42"). `subject` is the headline of a Teams channel post; Slack has none.',
      props: z.object({
        platform: ChatPlatformEnum.optional(),
        author: z.string(),
        channel: z.string().optional(),
        time: z.string().optional(),
        subject: z.string().optional(),
        text: z.string(),
      }),
      markdown: (props) => {
        const where = [
          props.platform ? CHAT_PLATFORMS[props.platform].name : '',
          props.channel ? markdown.text(props.channel) : '',
        ].filter(Boolean)
        // As the preview draws it: a Slack message has no headline.
        const subject =
          props.platform === ChatPlatform.Slack ? undefined : props.subject
        return [
          `**${markdown.text(props.author)}**${where.length > 0 ? ` (${where.join(', ')})` : ''}`,
          subject ? `**${markdown.text(subject)}**` : '',
          markdown.paragraph(props.text),
        ]
          .filter(Boolean)
          .join('\n\n')
      },
    },
    Quote: {
      description:
        'Words quoted from a person or a document, with where they come from. `source` is who or what said it, `detail` their role or the place in the document.',
      props: z.object({
        text: z.string(),
        source: z.string().optional(),
        detail: z.string().optional(),
      }),
      markdown: (props) => {
        const from = [props.source, props.detail]
          .filter((part): part is string => Boolean(part))
          .map((part) => markdown.text(part))
          .join(', ')
        return [
          ...props.text.split('\n').map((line) => `> ${markdown.text(line)}`),
          ...(from ? ['>', `> — ${from}`] : []),
        ].join('\n')
      },
    },
    Checklist: {
      description:
        'Things to do, each marked done or not. It shows state; the reader cannot tick it. Bind `items` to rows with `text` and `done`.',
      bind: ['items'],
      props: z.object({
        items: z.array(
          z.object({
            text: Scalar,
            // A table stores a checkbox as 0 or 1.
            done: z.union([z.boolean(), z.number(), z.null()]).optional(),
          }),
        ),
      }),
      markdown: (props) =>
        props.items
          .map(
            (item) =>
              `- [${item.done ? 'x' : ' '}] ${markdown.text(formatScalar(item.text))}`,
          )
          .join('\n'),
    },
    Comparison: {
      description:
        'Two to four options side by side, one row per criterion. `criteria` are the row labels in order; each option has a `name` and `values` keyed by criterion (text, a number, or true/false for has it or not). `recommended` marks the option to pick.',
      props: z.object({
        criteria: z.array(z.string()).min(1),
        options: z
          .array(
            z.object({
              name: z.string(),
              recommended: z.boolean().optional(),
              values: z.record(z.string(), Scalar),
            }),
          )
          .min(2)
          .max(4),
      }),
      markdown: (props) =>
        markdown.table(
          [
            '',
            ...props.options.map(
              (option) =>
                `${option.name}${option.recommended ? ' (recommended)' : ''}`,
            ),
          ],
          props.criteria.map((criterion) => [
            criterion,
            ...props.options.map((option) => {
              const value = option.values[criterion]
              return typeof value === 'boolean'
                ? value
                  ? 'Yes'
                  : 'No'
                : formatScalar(value)
            }),
          ]),
        ),
    },
    Profile: {
      description:
        'A person or a company (`kind`, default `person`) at a glance: name, a `subtitle` (role and employer, or industry and place), a short `description` and a few `facts` as { label, value }.',
      props: z.object({
        kind: ProfileKindEnum.optional(),
        name: z.string(),
        subtitle: z.string().optional(),
        description: z.string().optional(),
        facts: z.array(z.object({ label: z.string(), value: Scalar })).optional(),
      }),
      markdown: (props) =>
        [
          `**${markdown.text(props.name)}**${props.subtitle ? `, ${markdown.text(props.subtitle)}` : ''}`,
          props.description ? markdown.paragraph(props.description) : '',
          (props.facts ?? [])
            .map(
              (fact) =>
                `- ${markdown.text(fact.label)}: ${markdown.text(formatScalar(fact.value))}`,
            )
            .join('\n'),
        ]
          .filter(Boolean)
          .join('\n\n'),
    },
    LinkCard: {
      description:
        'A web page or document to open: its `title`, a one-line `description` and the `url` (http or https). `source` names the site; left out, the address shows.',
      props: z.object({
        url: z.string().regex(HTTP_URL),
        title: z.string(),
        description: z.string().optional(),
        source: z.string().optional(),
      }),
      markdown: (props) =>
        [
          `[${markdown.text(props.title)}](${props.url})`,
          props.description ? markdown.paragraph(props.description) : '',
        ]
          .filter(Boolean)
          .join('\n\n'),
    },
    Calendar: {
      description:
        'A calendar of events, read from rows: each row is one event. Bind `events` to a step holding rows (without `columns` on the binding). `startBy` names the column holding when it starts (default `start`), `endBy` when it ends (default `end`; an event may cover several days), `titleBy` its title (default `title`). Dates are ISO 8601: a day ("2026-11-12") for an all-day event, or a day and time ("2026-11-12T10:00"). `kindBy` names a column that sorts events into kinds, and `kinds` maps a kind to how it draws: a `tone` and an `icon`. `view` is what it opens as: `month` (default) for a plan or a schedule over weeks, `week` or `day` for timed events, which then sit on an hour grid with all-day events above it. `month` ("2026-11") is the month it opens on, `date` ("2026-11-12") the day a week or day view opens on; left out, the first event\'s. `week` is `full` (default) or `work` (Monday to Friday). `weekStart` is `monday` or `sunday`; left out, the reader\'s own. The reader can page, and switch between month, week and day. A row whose start is not a date is left out.',
      bind: ['events'],
      props: z.object({
        events: z.array(z.record(z.string(), z.unknown())),
        view: CalendarViewEnum.optional(),
        month: z.string().regex(YEAR_MONTH).optional(),
        date: z.string().regex(YEAR_MONTH_DAY).optional(),
        startBy: z.string().optional(),
        endBy: z.string().optional(),
        titleBy: z.string().optional(),
        kindBy: z.string().optional(),
        kinds: z
          .record(
            z.string(),
            z.object({
              tone: ToneEnum.optional(),
              icon: IconNameEnum.optional(),
            }),
          )
          .optional(),
        week: CalendarWeekEnum.optional(),
        weekStart: WeekStartEnum.optional(),
      }),
      // Every event, in order, whichever month the reader has paged to: a
      // copy is a record of the calendar, not of one screen of it.
      markdown: (props) =>
        readEvents(props.events, props)
          .events.map((event) => {
            const when = event.written.end
              ? `${event.written.start} to ${event.written.end}`
              : event.written.start
            return `- ${markdown.text(when)}: ${markdown.text(event.title)}${event.kind ? ` (${markdown.text(event.kind)})` : ''}`
          })
          .join('\n'),
    },
    CalendarEvent: {
      description:
        'A meeting or event: `title`, when it starts and ends, where, and who is in it. `start` and `end` are ISO 8601: a day ("2026-11-12") for an all-day event, or a day and time ("2026-11-12T10:00"), read in the reader\'s time zone unless it carries an offset.',
      props: z.object({
        title: z.string(),
        start: z.string().regex(ISO_MOMENT),
        end: z.string().regex(ISO_MOMENT).optional(),
        location: z.string().optional(),
        attendees: z.array(z.string()).optional(),
        note: z.string().optional(),
      }),
      markdown: (props) =>
        [
          `**${markdown.text(props.title)}**`,
          [
            `- When: ${props.start}${props.end ? ` to ${props.end}` : ''}`,
            props.location ? `- Where: ${markdown.text(props.location)}` : '',
            props.attendees?.length
              ? `- With: ${markdown.text(props.attendees.join(', '))}`
              : '',
          ]
            .filter(Boolean)
            .join('\n'),
          props.note ? markdown.paragraph(props.note) : '',
        ]
          .filter(Boolean)
          .join('\n\n'),
    },
  },
})

export type GenUiCatalog = typeof genUiCatalog
