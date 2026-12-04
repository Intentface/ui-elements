import { scrollRegion } from '@/components/view/scroll-region'
import { funnelStages } from '@shared/lib/genui/analytics'
import {
  type NumberFormat,
  shapeCell,
  sharePercent,
} from '@shared/lib/genui/catalog'

const funnelScroll = scrollRegion('Funnel, scrolls sideways')

interface FunnelProps {
  data: Record<string, unknown>[]
  label: string
  value: string
  format?: NumberFormat
  prefix?: string
  suffix?: string
}

/**
 * What is left at each stage of a process. Drawn as a table, because it is
 * one: a stage, its number and the two shares a reader asks of it (of where
 * it started, and of the stage before). The bar is the picture of the first
 * share, centred so the narrowing reads from both sides.
 */
export function Funnel({ data, label, value, ...style }: FunnelProps) {
  const stages = funnelStages(data, { label, value })
  if (stages.length === 0) return null
  // The widest stage fills the column. It is nearly always the first, but a
  // funnel that widens (a count that grew) must not overflow its cell.
  const widest = Math.max(...stages.map((stage) => stage.value))
  return (
    <div className="td-funnel" ref={funnelScroll}>
      <table>
        <thead>
          <tr>
            <th scope="col">{label}</th>
            <th scope="col">
              <span className="sr-only">Share of the first stage, drawn</span>
            </th>
            <th scope="col">{value}</th>
            <th scope="col">Of first</th>
            <th scope="col">Of previous</th>
          </tr>
        </thead>
        <tbody>
          {stages.map((stage, i) => (
            <tr key={i}>
              <th scope="row">{stage.label}</th>
              <td data-bar aria-hidden="true">
                <i
                  style={{
                    width: `${widest > 0 ? (stage.value / widest) * 100 : 0}%`,
                  }}
                />
              </td>
              <td>{shapeCell(stage.value, style)}</td>
              <td data-share>{sharePercent(stage.ofFirst)}</td>
              <td data-share>{sharePercent(stage.ofPrevious)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
