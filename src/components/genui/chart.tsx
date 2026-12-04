import * as React from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  Rectangle,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts'
import type { BarShapeProps } from 'recharts'
import { cn } from '@/lib/utils'
import { rankRows } from '@shared/lib/genui/analytics'
import { ChartKind, ChartMark } from '@shared/lib/genui/catalog'

interface GenUiChartProps {
  kind: ChartKind
  data: Record<string, unknown>[]
  x: string
  y: string | string[]
  stacked?: boolean
  horizontal?: boolean
  highlight?: (string | number)[]
  forecastFrom?: string | number
  normalize?: boolean
  target?: string
  mark?: ChartMark
  ranked?: boolean
  /**
   * Bars that touch, for a histogram: the bins are stretches of one scale,
   * not separate things. Not a catalog prop; `Distribution` sets it.
   */
  tight?: boolean
}

// Series colours from the theme, so a chart stays in the workspace (or brand)
// palette in light and dark. The first series is the accent and the second a
// quiet neutral: the pair in most charts is "the thing, and what to read it
// against", and two steps of one hue side by side are the pair a reader
// cannot tell apart in a legend. Further series alternate the two families.
const SERIES_COLORS = [
  'var(--td-accent)',
  'color-mix(in srgb, var(--td-text-muted) 55%, transparent)',
  'color-mix(in srgb, var(--td-accent) 50%, var(--td-bg))',
  'color-mix(in srgb, var(--td-text) 70%, transparent)',
  'color-mix(in srgb, var(--td-accent) 28%, var(--td-bg))',
  'color-mix(in srgb, var(--td-text-muted) 28%, transparent)',
]

export const color = (i: number) => SERIES_COLORS[i % SERIES_COLORS.length]

// A dashed hairline: the grid is there to read a height against, not to be
// looked at.
const GRID = {
  vertical: false,
  stroke: 'color-mix(in srgb, var(--td-text-muted) 22%, transparent)',
  strokeDasharray: '3 5',
} as const

const compact = new Intl.NumberFormat(undefined, {
  notation: 'compact',
  maximumFractionDigits: 1,
})
const plain = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 })

/** A share of a whole (0 to 1) on the axis of a chart drawn to 100%. */
const percentTick = (value: unknown) =>
  typeof value === 'number' ? `${Math.round(value * 100)}%` : String(value)

/** An axis tick: 12,400 as 12.4K, so the axis stays narrow. */
const tick = (value: unknown) =>
  typeof value === 'number' ? compact.format(value) : String(value)

const AXIS = {
  stroke: 'var(--td-text-muted)',
  tick: { fill: 'var(--td-text-muted)', fontSize: 11 },
  tickLine: false,
  axisLine: false,
  tickMargin: 8,
} as const

const Y_AXIS = {
  ...AXIS,
  width: 40,
  tickCount: 4,
  tickFormatter: tick,
} as const

// How a series draws in: the app's slow duration (`--duration-slow`, 400ms)
// in place of recharts' 1.5s, which keeps a chart moving long after the rest
// of a view has settled. recharts takes numbers, not CSS variables.
export const DRAW = {
  animationDuration: 400,
  animationEasing: 'ease-out',
} as const

/** How a series draws while its data is changing under the reader's hand. */
const FOLLOW = { isAnimationActive: false } as const

/**
 * How a chart draws `data`: eased in, unless it changed again before the last
 * draw could finish (a slider being dragged, a key held down). Then each
 * change would restart the ease from where the marks were, so the chart
 * trails the hand and never arrives; drawn at once, it follows it.
 */
function useDraw(data: unknown) {
  const [seen, setSeen] = React.useState({ data, at: Number.NEGATIVE_INFINITY, live: false })
  if (seen.data !== data) {
    const now = performance.now()
    setSeen({ data, at: now, live: now - seen.at < DRAW.animationDuration })
  }
  return seen.live ? FOLLOW : DRAW
}

// The legend sits above the plot, at its right: it is read before the marks
// it explains. It names series in ink, in the order the view lists them
// (recharts sorts them by name and tints each label with its series colour by
// default, which reverses the order of the bars and makes a pale series hard
// to read).
const LEGEND = {
  verticalAlign: 'top',
  align: 'right',
  height: 28,
  iconType: 'circle',
  iconSize: 7,
  itemSorter: null,
  wrapperStyle: { fontSize: 12, lineHeight: 1 },
  formatter: (value: string) => (
    <span style={{ color: 'var(--td-text-secondary)' }}>{value}</span>
  ),
} as const

interface TooltipEntry {
  name?: string | number
  value?: unknown
  color?: string
  payload?: Record<string, unknown>
}

/**
 * The chart library's own hover card is a live region, so a keyboard reader
 * stepping from point to point hears each one. A card of ours has to say so
 * itself, and has to be there before its words change: a region that arrives
 * together with its text is not reliably read. So with the accessibility
 * layer on, the card is always rendered, empty until a point is active (the
 * library hides it then).
 */
/**
 * A chart's name, for a reader who cannot see it: what kind it is, what it
 * measures and against what. The chart library makes the plot a keyboard
 * stop whose arrow keys step through the points, but gives it no name, so
 * without this a screen reader lands on an unnamed "application".
 */
export const chartName = (what: string, measures: readonly string[], by?: string, count?: number) =>
  `${what} of ${measures.join(', ')}${by ? ` by ${by}` : ''}` +
  (count === undefined ? '' : `, ${count} ${count === 1 ? 'point' : 'points'}`) +
  '. Arrow keys read the values.'

export const liveRegion = (on: boolean | undefined) =>
  on ? ({ role: 'status', 'aria-live': 'assertive' } as const) : {}

export const shown = (value: unknown) =>
  typeof value === 'number' ? plain.format(value) : String(value ?? '')

/**
 * The hover card, in the view's own look instead of the chart library's: the
 * label, then one line per series with its swatch, its name and its value in
 * tabular figures, so the numbers line up to compare.
 */
function ChartTooltip({
  active,
  label,
  payload,
  accessibilityLayer,
  ends,
}: {
  active?: boolean
  label?: string | number
  payload?: TooltipEntry[]
  accessibilityLayer?: boolean
  /** A dumbbell is one mark over two columns: each gets its own line. */
  ends?: readonly [string, string]
}) {
  if (ends) {
    const row = active ? payload?.[0]?.payload : undefined
    if (!row && !accessibilityLayer) return null
    return (
      <div className="td-chart-tip" {...liveRegion(accessibilityLayer)}>
        {row && label !== undefined && label !== '' && (
          <div className="td-chart-tip-label">{label}</div>
        )}
        {row &&
          ends.map((key, i) => (
            <div key={key} className="td-chart-tip-row">
              <i style={{ backgroundColor: END_COLORS[i] }} />
              <span>{key}</span>
              <b>{shown(row[key])}</b>
            </div>
          ))}
      </div>
    )
  }
  // A series with a forecast is drawn as two marks under one name, which
  // meet at the last measured point: there it is one line here, not two.
  const named = new Set<unknown>()
  const entries = (active ? (payload ?? []) : []).filter((entry) => {
    if (entry.value === undefined || entry.value === null) return false
    if (named.has(entry.name)) return false
    named.add(entry.name)
    return true
  })
  if (entries.length === 0 && !accessibilityLayer) return null
  return (
    <div className="td-chart-tip" {...liveRegion(accessibilityLayer)}>
      {entries.length > 0 && label !== undefined && label !== '' && (
        <div className="td-chart-tip-label">{label}</div>
      )}
      {entries.map((entry, i) => (
        <div key={i} className="td-chart-tip-row">
          {/* The colour the chart gave the mark (a pie's slice has its own).
              Never read from the row: a column that happened to be called
              "fill" would be written into the page as a style. */}
          <i style={{ backgroundColor: entry.color }} />
          <span>{entry.name}</span>
          <b>{shown(entry.value)}</b>
        </div>
      ))}
    </div>
  )
}

// What follows the pointer: a soft column behind bars, a dashed rule on a
// line or an area.
// Its corners come from the theme's, in CSS (.td-chart-cursor).
const BAR_CURSOR = {
  fill: 'color-mix(in srgb, var(--td-text-muted) 10%, transparent)',
  className: 'td-chart-cursor',
} as const
const LINE_CURSOR = {
  stroke: 'color-mix(in srgb, var(--td-text-muted) 55%, transparent)',
  strokeDasharray: '3 4',
} as const

/** The point under the pointer: the series colour, ringed in the surface. */
const activeDot = (i: number) =>
  ({
    r: 4,
    fill: color(i),
    stroke: 'var(--td-bg)',
    strokeWidth: 2,
  }) as const

const total = (data: Record<string, unknown>[], key: string) =>
  data.reduce(
    (sum, row) => sum + (typeof row[key] === 'number' ? row[key] : 0),
    0,
  )

/**
 * The row a forecast starts on: the first whose `x` reads as `forecastFrom`.
 * -1 when the chart has no forecast, or the data never names that point.
 */
export function forecastStart(
  data: readonly Record<string, unknown>[],
  x: string,
  forecastFrom: string | number | undefined,
): number {
  if (forecastFrom === undefined) return -1
  return data.findIndex((row) => String(row[x]) === String(forecastFrom))
}

// Where a split row keeps each half of its series. Symbols, so that neither
// can be a column of the data: the row's own columns stay exactly as they
// came, whatever they are called and whichever of them is the `x`.
const MEASURED = Symbol('measured')
const FORECAST = Symbol('forecast')

type SplitRow = Record<string, unknown> & {
  [MEASURED]?: Record<string, unknown>
  [FORECAST]?: Record<string, unknown>
}

/**
 * Rows for a line with a forecast: each series split in two, the measured
 * part and the forecast, read back with `measuredValue` and `forecastValue`.
 * Both hold the last measured point, so the dashed line starts where the
 * solid one ends. Without a forecast the rows are returned as they are.
 */
export function splitForecast(
  data: readonly Record<string, unknown>[],
  series: readonly string[],
  start: number,
): SplitRow[] {
  if (start < 0) return [...data]
  return data.map((row, i) => {
    // No prototype: a series may be called anything, and on a plain object
    // "constructor" reads as a function where the half has no value, while
    // writing "__proto__" sets the prototype instead of keeping the value.
    const measured: Record<string, unknown> = Object.create(null)
    const forecast: Record<string, unknown> = Object.create(null)
    for (const key of series) {
      if (i < start) measured[key] = row[key]
      if (i >= start - 1) forecast[key] = row[key]
    }
    return { ...row, [MEASURED]: measured, [FORECAST]: forecast }
  })
}

/** A series' measured value on a row: the row's own where nothing was split. */
export const measuredValue = (row: SplitRow, key: string): unknown =>
  row[MEASURED] ? row[MEASURED][key] : row[key]

/** A series' forecast value on a row; none on a row that was not split. */
export const forecastValue = (row: SplitRow, key: string): unknown =>
  row[FORECAST]?.[key]

/** How strongly a bar or a slice is filled, by where it stands. */
const FILL = { full: 1, dimmed: 0.3, forecast: 0.16, forecastDimmed: 0.07 }

// A dumbbell's two ends: where it comes from is quiet, where it gets to is
// the accent, so the eye lands on the later of the two.
const END_COLORS = [color(1), color(0)] as const

const TARGET_COLOR = 'var(--td-text)'

/**
 * Where a bar's mark ends: the pixel its value reaches (`head`), the pixel it
 * starts from (`foot`) and the middle of its band. A bar below zero grows the
 * other way, so its head is its far end from the baseline, not its top.
 */
function barEnds(
  { x, y, width, height, value }: BarShapeProps,
  horizontal: boolean,
) {
  const [a, b] = horizontal ? [x, x + width] : [y, y + height]
  const sign = Array.isArray(value) ? value[1] - value[0] : value
  // Pixels grow to the right, and down: a positive bar's head is its largest
  // x on its side, and its smallest y upright.
  const far = horizontal === sign >= 0 ? Math.max(a, b) : Math.min(a, b)
  return {
    head: far,
    foot: far === a ? b : a,
    mid: horizontal ? y + height / 2 : x + width / 2,
  }
}

/** A point along a bar (`at`) and across it (`mid`), as an x and a y. */
const place = (horizontal: boolean, at: number, mid: number) =>
  horizontal ? { x: at, y: mid } : { x: mid, y: at }

/**
 * A bar's corners, which CSS draws from the theme's corner (.td-chart-bar-*):
 * an SVG path cannot read a CSS variable, a clip can. `end` is the side the
 * bar grows to, rounded; `foot` rounds its base a little too; `even` rounds
 * every corner a little (a histogram's bins); none of them is a square bar.
 */
interface BarCorners {
  end?: 'top' | 'right'
  foot?: boolean
  even?: boolean
}

/**
 * A plain bar, drawn from its geometry and its cell's styles alone. The chart
 * library hands a bar's shape every column of its row as a prop, and its own
 * rectangle writes any that is an SVG attribute into the page: a column
 * called "style" holding text would throw, one called "stroke" would restyle
 * the bar. Every bar has a cell setting each style read here, and the corners
 * come from the chart, never the row.
 */
const plainBar =
  (corners: BarCorners) =>
  (props: BarShapeProps) => (
    <Rectangle
      // Classes, not data attributes: the chart's rectangle drops those.
      className={cn(
        'td-chart-bar',
        corners.end && `td-chart-bar-${corners.end}`,
        corners.foot && 'td-chart-bar-foot',
        corners.even && 'td-chart-bar-even',
      )}
      x={props.x}
      y={props.y}
      width={props.width}
      height={props.height}
      fill={props.fill}
      fillOpacity={props.fillOpacity}
      stroke={props.stroke}
      strokeOpacity={props.strokeOpacity}
      strokeDasharray={props.strokeDasharray}
    />
  )

/**
 * A lollipop: a thin stem to a dot, in place of a bar. The value is read at
 * the dot, and thirty of them do not fill the plot with ink. A forecast is a
 * hollow dot on a dashed stem.
 */
const lollipop = (horizontal: boolean) => (props: BarShapeProps) => {
  const { head, foot, mid } = barEnds(props, horizontal)
  const from = place(horizontal, foot, mid)
  const to = place(horizontal, head, mid)
  const hollow = Boolean(props.strokeDasharray)
  return (
    <g opacity={props.fillOpacity}>
      <line
        x1={from.x}
        y1={from.y}
        x2={to.x}
        y2={to.y}
        stroke={props.fill}
        strokeWidth={1.5}
        strokeOpacity={0.55}
        strokeDasharray={hollow ? '3 3' : undefined}
      />
      <circle
        cx={to.x}
        cy={to.y}
        r={5}
        fill={hollow ? 'var(--td-bg)' : props.fill}
        stroke={props.fill}
        strokeWidth={hollow ? 1.5 : 0}
      />
    </g>
  )
}

/**
 * A dumbbell: two values on one row, joined. The chart library hands a
 * ranged bar over as a rectangle that runs from its first value to its
 * second, with a negative length where the second is the lower: along a bar
 * on its side that is `x` to `x + width`, and upright `y + height` to `y`.
 */
const dumbbell = (horizontal: boolean) => (props: BarShapeProps) => {
  const mid = horizontal
    ? props.y + props.height / 2
    : props.x + props.width / 2
  // A forecast row: hollow ends on a dashed join, as a lollipop draws one.
  const hollow = Boolean(props.strokeDasharray)
  const first = place(
    horizontal,
    horizontal ? props.x : props.y + props.height,
    mid,
  )
  const second = place(
    horizontal,
    horizontal ? props.x + props.width : props.y,
    mid,
  )
  return (
    <g opacity={props.fillOpacity}>
      <line
        x1={first.x}
        y1={first.y}
        x2={second.x}
        y2={second.y}
        stroke="color-mix(in srgb, var(--td-text-muted) 45%, transparent)"
        strokeWidth={2}
        strokeDasharray={hollow ? '3 3' : undefined}
      />
      {[first, second].map((end, i) => (
        <circle
          key={i}
          cx={end.x}
          cy={end.y}
          r={5}
          fill={hollow ? 'var(--td-bg)' : END_COLORS[i]}
          stroke={END_COLORS[i]}
          strokeWidth={hollow ? 1.5 : 0}
        />
      ))}
    </g>
  )
}

/** A target: a tick across the bar at the value to read it against. */
const targetTick = (horizontal: boolean) => (props: BarShapeProps) => {
  const { head } = barEnds(props, horizontal)
  const [a, b] = horizontal
    ? [props.y, props.y + props.height]
    : [props.x, props.x + props.width]
  const from = place(horizontal, head, a)
  const to = place(horizontal, head, b)
  return (
    <line
      x1={from.x}
      y1={from.y}
      x2={to.x}
      y2={to.y}
      stroke={TARGET_COLOR}
      strokeWidth={2.5}
      strokeLinecap="round"
    />
  )
}

const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value)

/** The id of the second category axis a target is laid out on. */
const TARGET_AXIS = 'target'

/** A bar, line, area or pie chart over a step's rows. */
export function GenUiChart({
  kind,
  data,
  x,
  y,
  stacked,
  horizontal,
  highlight,
  forecastFrom,
  normalize,
  target,
  mark,
  ranked,
  tight,
}: GenUiChartProps) {
  const series = Array.isArray(y) ? y : [y]
  const draw = useDraw(data)
  // Shares of each bar: only a stack has a whole to be a share of.
  const shares = Boolean(stacked && normalize)
  // A dumbbell is one mark over exactly two columns; the catalog refuses any
  // other count, and a chart handed one anyway draws plain bars.
  const ends =
    mark === ChartMark.Dumbbell && series.length === 2
      ? ([series[0], series[1]] as const)
      : undefined
  // A target is a number on the bars' own scale: a chart of shares has none.
  const goal = kind === ChartKind.Bar && !shares && !ends ? target : undefined
  const legend = (series.length > 1 || goal !== undefined) && !ends && (
    <Legend {...LEGEND} />
  )
  const ranks = Boolean(ranked) && kind === ChartKind.Line
  const marked = highlight?.length ? new Set(highlight.map(String)) : undefined
  const isMarked = (row: Record<string, unknown> | undefined) =>
    Boolean(row && marked?.has(String(row[x])))
  // Stacked areas sit on each other: a series split in two would be stacked
  // twice where the parts meet, so a stacked area has no forecast.
  const start =
    kind === ChartKind.Pie || (kind === ChartKind.Area && stacked) || ranks
      ? -1
      : forecastStart(data, x, forecastFrom)
  // A line marks its highlighted points; the rest of the line has none.
  const markedDot = (i: number) =>
    marked
      ? ({
          cx,
          cy,
          index,
          payload,
        }: {
          cx?: number
          cy?: number
          index?: number
          payload?: Record<string, unknown>
        }) =>
          cx !== undefined && cy !== undefined && isMarked(payload) ? (
            <circle
              key={index}
              cx={cx}
              cy={cy}
              r={4}
              fill={color(i)}
              stroke="var(--td-bg)"
              strokeWidth={2}
            />
          ) : (
            <g key={index} />
          )
      : false
  // The dashed half of a line: the same stroke, no name of its own in the
  // legend (it is the same series).
  const ahead = (key: string, i: number, wash: number) =>
    start >= 0 && (
      <Area
        key={`forecast-${i}`}
        dataKey={(row: SplitRow) => forecastValue(row, key)}
        name={key}
        legendType="none"
        stroke={color(i)}
        strokeWidth={2}
        strokeDasharray="4 5"
        strokeLinecap="round"
        fill={wash > 0 ? `url(#${fade(i)})` : 'none'}
        fillOpacity={wash}
        dot={markedDot(i)}
        activeDot={activeDot(i)}
        type="monotone"
        {...draw}
      />
    )
  // Gradient ids are document-wide; two charts on a page must not share one.
  const id = React.useId().replace(/:/g, '')
  const fade = (i: number) => `${id}-fade-${i}`
  // The wash under a line: the series colour, gone by the baseline.
  const fades = (strength: number) => (
    <defs>
      {series.map((key, i) => (
        <linearGradient key={key} id={fade(i)} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color(i)} stopOpacity={strength} />
          <stop offset="100%" stopColor={color(i)} stopOpacity={0} />
        </linearGradient>
      ))}
    </defs>
  )

  if (kind === ChartKind.Pie) {
    return (
      <div
        className="td-chart td-chart-pie"
        role="group"
        aria-label={chartName('Pie chart', [series[0]], x, data.length)}
      >
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey={series[0]}
              nameKey={x}
              innerRadius="68%"
              outerRadius="92%"
              // A gap between slices, and rounded ends, instead of a stroke
              // in the surface colour: the ring reads as parts, not a wheel.
              paddingAngle={2}
              cornerRadius={5}
              stroke="none"
              startAngle={90}
              endAngle={-270}
              {...draw}
            >
              {data.map((row, i) => (
                <Cell
                  key={i}
                  fill={color(i)}
                  fillOpacity={
                    marked && !isMarked(row) ? FILL.dimmed : FILL.full
                  }
                />
              ))}
            </Pie>
            <Tooltip content={<ChartTooltip />} />
            <Legend {...LEGEND} verticalAlign="bottom" align="center" />
          </PieChart>
        </ResponsiveContainer>
        {/* The whole, in the hole: what the slices are parts of. */}
        <div className="td-chart-total" aria-hidden="true">
          <b>{compact.format(total(data, series[0]))}</b>
          <span>{series[0]}</span>
        </div>
      </div>
    )
  }

  return (
    <div
      className="td-chart"
      role="group"
      aria-label={chartName(`${kind[0].toUpperCase()}${kind.slice(1)} chart`, series, x, data.length)}
      // Bars on their side need a line each: the chart grows with its rows
      // instead of squeezing them into the height of an upright one.
      style={
        horizontal && kind === ChartKind.Bar
          ? {
              height: `max(12rem, ${data.length * (stacked ? 2.25 : 1.25 + series.length)}rem)`,
            }
          : undefined
      }
    >
      <ResponsiveContainer width="100%" height="100%">
        {kind === ChartKind.Line ? (
          <AreaChart
            data={splitForecast(
              ranks ? rankRows(data, series) : data,
              series,
              start,
            )}
            margin={MARGIN}
          >
            {fades(0.16)}
            <CartesianGrid {...GRID} />
            {/* Room at the sides of a ranking, so its end dots are whole. */}
            <XAxis
              dataKey={x}
              {...AXIS}
              padding={ranks ? { left: 10, right: 10 } : undefined}
            />
            {ranks ? (
              // First place at the top, one line of the grid per place.
              <YAxis
                {...Y_AXIS}
                reversed
                allowDecimals={false}
                domain={[1, series.length]}
                ticks={series.map((_, i) => i + 1)}
                padding={{ top: 10, bottom: 10 }}
              />
            ) : (
              <YAxis {...Y_AXIS} />
            )}
            <Tooltip content={<ChartTooltip />} cursor={LINE_CURSOR} />
            {legend}
            {series.flatMap((key, i) => [
              <Area
                key={`measured-${i}`}
                dataKey={(row: SplitRow) => measuredValue(row, key)}
                name={key}
                stroke={color(i)}
                strokeWidth={2}
                strokeLinecap="round"
                // Only the first series carries a wash: under every line they
                // pile into mud. A rank has no amount under it to wash.
                fill={i === 0 && !ranks ? `url(#${fade(i)})` : 'none'}
                fillOpacity={1}
                // A ranking is read place by place: every one gets its dot.
                dot={
                  ranks
                    ? { r: 3.5, fill: color(i), strokeWidth: 0 }
                    : markedDot(i)
                }
                activeDot={activeDot(i)}
                type="monotone"
                {...draw}
              />,
              // What has not happened yet has no wash under it.
              ahead(key, i, 0),
            ])}
          </AreaChart>
        ) : kind === ChartKind.Area ? (
          <AreaChart data={splitForecast(data, series, start)} margin={MARGIN}>
            {fades(0.32)}
            <CartesianGrid {...GRID} />
            <XAxis dataKey={x} {...AXIS} />
            <YAxis {...Y_AXIS} />
            <Tooltip content={<ChartTooltip />} cursor={LINE_CURSOR} />
            {legend}
            {series.flatMap((key, i) => [
              <Area
                key={`measured-${i}`}
                dataKey={(row: SplitRow) => measuredValue(row, key)}
                name={key}
                stroke={color(i)}
                strokeWidth={2}
                strokeLinecap="round"
                fill={`url(#${fade(i)})`}
                fillOpacity={1}
                dot={markedDot(i)}
                activeDot={activeDot(i)}
                type="monotone"
                {...draw}
                stackId={stacked ? 'stack' : undefined}
              />,
              // A thinner wash under the forecast: it is there, and less sure.
              ahead(key, i, 0.45),
            ])}
          </AreaChart>
        ) : (
          <BarChart
            data={data}
            layout={horizontal ? 'vertical' : 'horizontal'}
            margin={MARGIN}
            barCategoryGap={tight ? 1 : '28%'}
            barGap={3}
            stackOffset={shares ? 'expand' : undefined}
          >
            <CartesianGrid
              {...GRID}
              vertical={Boolean(horizontal)}
              horizontal={!horizontal}
            />
            {horizontal ? (
              <>
                <XAxis
                  type="number"
                  {...AXIS}
                  tickCount={shares ? 5 : 4}
                  tickFormatter={shares ? percentTick : tick}
                />
                {/* As wide as its longest label: a ranking is read by name. */}
                <YAxis type="category" dataKey={x} {...AXIS} width="auto" />
                {goal !== undefined && (
                  <YAxis
                    yAxisId={TARGET_AXIS}
                    type="category"
                    dataKey={x}
                    hide
                  />
                )}
              </>
            ) : (
              <>
                <XAxis dataKey={x} {...AXIS} />
                {goal !== undefined && (
                  <XAxis xAxisId={TARGET_AXIS} dataKey={x} hide />
                )}
                <YAxis
                  {...Y_AXIS}
                  // "100%" is a letter wider than the numbers the axis holds.
                  width={shares ? 48 : Y_AXIS.width}
                  tickCount={shares ? 5 : Y_AXIS.tickCount}
                  tickFormatter={shares ? percentTick : tick}
                />
              </>
            )}
            <Tooltip
              content={<ChartTooltip ends={ends} />}
              cursor={BAR_CURSOR}
            />
            {legend}
            {ends && (
              <Legend
                {...LEGEND}
                content={() => (
                  <div className="td-chart-key">
                    {ends.map((key, i) => (
                      <span key={key}>
                        <i style={{ backgroundColor: END_COLORS[i] }} />
                        {key}
                      </span>
                    ))}
                  </div>
                )}
              />
            )}
            {ends && (
              <Bar
                dataKey={(row: Record<string, unknown>) =>
                  isNumber(row[ends[0]]) && isNumber(row[ends[1]])
                    ? [row[ends[0]], row[ends[1]]]
                    : null
                }
                name={`${ends[0]} to ${ends[1]}`}
                fill={END_COLORS[1]}
                maxBarSize={28}
                shape={dumbbell(Boolean(horizontal))}
                {...draw}
              >
                {/* A cell on every row, each prop set even where it is
                    nothing: the chart library copies a row's own columns into
                    the shape's props, and only a cell overrides them, so a
                    column called "strokeDasharray" would hollow the ends. */}
                {data.map((row, r) => (
                  <Cell
                    key={r}
                    fillOpacity={
                      marked && !isMarked(row) ? FILL.dimmed : FILL.full
                    }
                    // Read by the shape: it draws a forecast row hollow.
                    strokeDasharray={
                      start >= 0 && r >= start ? '3 3' : undefined
                    }
                  />
                ))}
              </Bar>
            )}
            {(ends ? [] : series).map((key, i) => (
              <Bar
                key={key}
                dataKey={key}
                fill={color(i)}
                // Slim, with a rounded end: a bar wider than this is a block,
                // and the chart becomes about the blocks. A histogram's bins
                // fill their stretch of the scale instead.
                maxBarSize={tight ? undefined : 28}
                shape={
                  mark === ChartMark.Lollipop && !stacked
                    ? lollipop(Boolean(horizontal))
                    : plainBar(
                        tight
                          ? { even: true }
                          : barCorners(
                              Boolean(horizontal),
                              stacked ? i === series.length - 1 : undefined,
                            ),
                      )
                }
                {...draw}
                stackId={stacked ? 'stack' : undefined}
              >
                {/* A cell on every bar, each style set even where it is
                    nothing, so no column of the row can stand in for one. */}
                {data.map((row, r) => {
                  const dimmed = marked !== undefined && !isMarked(row)
                  const forecast = start >= 0 && r >= start
                  return (
                    <Cell
                      key={r}
                      fill={color(i)}
                      fillOpacity={
                        forecast
                          ? dimmed
                            ? FILL.forecastDimmed
                            : FILL.forecast
                          : dimmed
                            ? FILL.dimmed
                            : FILL.full
                      }
                      // A forecast bar is hollow: an outline of what is
                      // expected, not a block of what happened.
                      stroke={forecast ? color(i) : undefined}
                      strokeOpacity={dimmed ? 0.45 : 1}
                      strokeDasharray={forecast ? '3 3' : undefined}
                    />
                  )
                })}
              </Bar>
            ))}
            {/* Laid out on a category axis of its own, so the tick sits over
                the bars of its row instead of taking a place beside them. */}
            {goal !== undefined && (
              <Bar
                dataKey={goal}
                name={goal}
                fill={TARGET_COLOR}
                maxBarSize={44}
                shape={targetTick(Boolean(horizontal))}
                isAnimationActive={false}
                {...(horizontal
                  ? { yAxisId: TARGET_AXIS }
                  : { xAxisId: TARGET_AXIS })}
              />
            )}
          </BarChart>
        )}
      </ResponsiveContainer>
    </div>
  )
}

/**
 * A bar's corners: round at the end it grows to, nearly square at its foot.
 * In a stack only the last series (`top`) has the round end.
 */
function barCorners(horizontal: boolean, top: boolean | undefined): BarCorners {
  if (top === false) return {}
  return { end: horizontal ? 'right' : 'top', foot: top === undefined }
}

interface GenUiScatterProps {
  data: Record<string, unknown>[]
  x: string
  y: string
  labelBy?: string
  sizeBy?: string
  groupBy?: string
}

/**
 * The points a scatter can place, by group in the order the data first names
 * each. A row without a number on both axes has nowhere to go and is left out.
 */
export function scatterGroups(
  data: readonly Record<string, unknown>[],
  keys: { x: string; y: string; groupBy?: string },
): [name: string, rows: Record<string, unknown>[]][] {
  const groups = new Map<string, Record<string, unknown>[]>()
  for (const row of data) {
    if (!isNumber(row[keys.x]) || !isNumber(row[keys.y])) continue
    const name = keys.groupBy ? String(row[keys.groupBy] ?? '') : ''
    const rows = groups.get(name)
    if (rows) rows.push(row)
    else groups.set(name, [row])
  }
  return [...groups]
}

/** The point under the pointer: what it is, then its numbers by name. */
function ScatterTooltip({
  active,
  payload,
  labelBy,
  keys,
  accessibilityLayer,
}: {
  active?: boolean
  payload?: TooltipEntry[]
  labelBy?: string
  keys: readonly string[]
  accessibilityLayer?: boolean
}) {
  const row = active ? payload?.[0]?.payload : undefined
  if (!row && !accessibilityLayer) return null
  const label = row && labelBy ? String(row[labelBy] ?? '') : ''
  return (
    <div className="td-chart-tip" {...liveRegion(accessibilityLayer)}>
      {label && <div className="td-chart-tip-label">{label}</div>}
      {row &&
        keys.map((key) => (
          <div key={key} className="td-chart-tip-row">
            <span>{key}</span>
            <b>{shown(row[key])}</b>
          </div>
        ))}
    </div>
  )
}

/** One mark per row, placed by two of its numbers. */
export function GenUiScatter({
  data,
  x,
  y,
  labelBy,
  sizeBy,
  groupBy,
}: GenUiScatterProps) {
  const groups = scatterGroups(data, { x, y, groupBy })
  const draw = useDraw(data)
  const keys = [...new Set([x, y, ...(sizeBy ? [sizeBy] : [])])]
  return (
    <div
      className="td-chart td-chart-scatter"
      role="group"
      aria-label={chartName('Scatter plot', [y], x, data.length)}
    >
      {/* Each axis is named in words: two unnamed number lines say nothing
          about which measure is which. */}
      <div className="td-chart-axis" data-axis="y">
        {y}
      </div>
      <div className="td-chart-plot">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={MARGIN}>
            <CartesianGrid {...GRID} />
            <XAxis
              type="number"
              dataKey={x}
              name={x}
              domain={['auto', 'auto']}
              {...AXIS}
              tickCount={5}
              tickFormatter={tick}
            />
            <YAxis
              type="number"
              dataKey={y}
              name={y}
              domain={['auto', 'auto']}
              {...Y_AXIS}
            />
            {/* Area, so a point twice the value covers twice the ink. */}
            {sizeBy ? (
              <ZAxis
                type="number"
                dataKey={sizeBy}
                name={sizeBy}
                range={[36, 420]}
              />
            ) : (
              <ZAxis range={[56, 56]} />
            )}
            <Tooltip
              content={<ScatterTooltip labelBy={labelBy} keys={keys} />}
              cursor={LINE_CURSOR}
            />
            {groups.length > 1 && <Legend {...LEGEND} />}
            {groups.map(([name, rows], i) => (
              <Scatter
                key={name}
                name={name}
                data={rows}
                fill={color(i)}
                // See-through, so points that overlap show as a darker patch.
                fillOpacity={0.72}
                {...draw}
              />
            ))}
          </ScatterChart>
        </ResponsiveContainer>
      </div>
      <div className="td-chart-axis" data-axis="x">
        {x}
      </div>
    </div>
  )
}

// Room for the top tick's label and the line's stroke; none wasted at the
// sides, so the plot lines up with the text around it.
const MARGIN = { top: 8, right: 8, bottom: 0, left: 0 } as const
