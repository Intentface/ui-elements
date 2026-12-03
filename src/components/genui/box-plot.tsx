import { type BoxStats, boxGroups } from '@shared/lib/genui/analytics'
import { type NumberFormat, shapeStat } from '@shared/lib/genui/catalog'

interface BoxPlotProps {
  data: Record<string, unknown>[]
  value: string
  groupBy?: string
  format?: NumberFormat
  prefix?: string
  suffix?: string
}

/**
 * One box per group on a shared scale: the middle half as a box, the median
 * as a mark in it, whiskers to the furthest values that are not outliers, and
 * the outliers as dots. Laid out in percentages of the scale, so it needs no
 * measuring and reads the same at any width.
 */
export function BoxPlot({ data, value, groupBy, ...style }: BoxPlotProps) {
  const groups = boxGroups(data, { value, groupBy })
  if (groups.length === 0) return null
  // The scale holds everything drawn, outliers too.
  let low = Number.POSITIVE_INFINITY
  let high = Number.NEGATIVE_INFINITY
  for (const [, stats] of groups) {
    low = Math.min(low, stats.low, stats.outliers[0] ?? stats.low)
    high = Math.max(high, stats.high, stats.outliers.at(-1) ?? stats.high)
  }
  const span = high - low
  // Where every value is the same there is no scale: all sit midway.
  const at = (n: number) => (span === 0 ? 50 : ((n - low) / span) * 100)
  const shape = (n: number) => shapeStat(n, style)
  const says = (stats: BoxStats) =>
    `Median ${shape(stats.median)}, middle half ${shape(stats.q1)} to ${shape(stats.q3)}, range ${shape(stats.low)} to ${shape(stats.high)}` +
    (stats.outliers.length > 0
      ? `, ${stats.outliers.length} outside: ${stats.outliers.map(shape).join(', ')}`
      : '') +
    `, ${stats.count} values`

  return (
    <div className="td-box" data-single={groupBy ? undefined : ''}>
      {groups.map(([name, stats]) => (
        <div key={name} className="td-box-row">
          {groupBy && <span className="td-box-name">{name}</span>}
          <div className="td-box-track" title={says(stats)}>
            <span className="sr-only">{says(stats)}</span>
            <i
              data-part="whisker"
              style={{
                left: `${at(stats.low)}%`,
                width: `${at(stats.high) - at(stats.low)}%`,
              }}
            />
            <i data-part="cap" style={{ left: `${at(stats.low)}%` }} />
            <i data-part="cap" style={{ left: `${at(stats.high)}%` }} />
            <i
              data-part="box"
              style={{
                left: `${at(stats.q1)}%`,
                width: `${at(stats.q3) - at(stats.q1)}%`,
              }}
            />
            <i data-part="median" style={{ left: `${at(stats.median)}%` }} />
            {stats.outliers.map((n, i) => (
              <i key={i} data-part="outlier" style={{ left: `${at(n)}%` }} />
            ))}
          </div>
        </div>
      ))}
      {/* The marks have no unit without the ends of the scale they sit on. */}
      <div className="td-box-scale" aria-hidden="true">
        <span>{shape(low)}</span>
        {span > 0 && <span>{shape((low + high) / 2)}</span>}
        {span > 0 && <span>{shape(high)}</span>}
      </div>
    </div>
  )
}
