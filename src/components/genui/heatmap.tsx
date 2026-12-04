import type * as React from 'react'
import { scrollRegion } from '@/components/view/scroll-region'
import {
  heatmapGrid,
  type NumberFormat,
  shapeCell,
} from '@shared/lib/genui/catalog'
import { GenUiDataTable } from './data-table'

const heatmapScroll = scrollRegion('Heatmap, scrolls sideways')

interface HeatmapProps {
  data: Record<string, unknown>[]
  x: string
  y: string
  value: string
  format?: NumberFormat
  prefix?: string
  suffix?: string
  hideValues?: boolean
}

// How much of the accent the lowest and the highest cell carry. The top stops
// well short of solid, so the number in a cell stays ink on a tint in light
// and in dark, and no cell needs its text turned round to be read.
const SHADE = { low: 6, high: 58 }

/**
 * A grid of numbers shaded by size. Drawn as a table, because it is one: the
 * column and row headers are real headers, so a screen reader reads a cell
 * with what it belongs to, and the shading is only an aid for the eye.
 */
export function Heatmap({
  data,
  x,
  y,
  value,
  hideValues,
  ...style
}: HeatmapProps) {
  const grid = heatmapGrid(data, { x, y, value })
  if (grid.xs.length === 0) return null
  // Too many columns and rows to lay out whole: nearly every cell of such a
  // grid is blank, and there can be a million of them. The numbers that
  // exist are listed instead, in a table that pages.
  if (!grid.dense) {
    return (
      <div className="td-heatmap">
        <p className="td-heatmap-note">
          {grid.ys.length.toLocaleString()} rows by{' '}
          {grid.xs.length.toLocaleString()} columns is too large to draw as a
          grid. Its values are listed.
        </p>
        <GenUiDataTable
          rows={grid.cells.map((cell) => [
            cell.y,
            cell.x,
            shapeCell(cell.value, style),
          ])}
          columns={[y, x, value]}
        />
      </div>
    )
  }
  const span = grid.high - grid.low
  // Where every number is the same there is no low or high: all sit midway.
  const shade = (n: number) =>
    SHADE.low +
    (span === 0 ? 0.5 : (n - grid.low) / span) * (SHADE.high - SHADE.low)

  return (
    <div className="td-heatmap">
      <div className="td-heatmap-scroll" ref={heatmapScroll}>
        <table>
          <thead>
            <tr>
              <th scope="col">
                <span className="sr-only">{y}</span>
              </th>
              {grid.xs.map((column) => (
                <th key={column} scope="col">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grid.ys.map((row) => (
              <tr key={row}>
                <th scope="row">{row}</th>
                {grid.xs.map((column) => {
                  const n = grid.at(row, column)
                  if (n === undefined) {
                    return (
                      <td key={column} data-empty>
                        <span className="sr-only">No value</span>
                      </td>
                    )
                  }
                  const text = shapeCell(n, style)
                  return (
                    <td
                      key={column}
                      style={
                        { '--td-heat': `${shade(n)}%` } as React.CSSProperties
                      }
                      // Without its number a cell still answers a pointer.
                      title={
                        hideValues ? `${row}, ${column}: ${text}` : undefined
                      }
                    >
                      {hideValues ? (
                        <span className="sr-only">{text}</span>
                      ) : (
                        text
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {/* Shading alone has no unit: the two ends of the range give it one. */}
      {hideValues && (
        <div className="td-heatmap-range" aria-hidden="true">
          <span>{shapeCell(grid.low, style)}</span>
          <i />
          <span>{shapeCell(grid.high, style)}</span>
        </div>
      )}
    </div>
  )
}
