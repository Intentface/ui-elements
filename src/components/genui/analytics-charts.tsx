import { ResponsiveContainer, Sankey, Tooltip, Treemap } from 'recharts'
import type { SankeyLinkProps, SankeyNodeProps, TreemapNode } from 'recharts'
import {
  columnNumbers,
  flowGraph,
  histogramBins,
  treemapGroups,
} from '@shared/lib/genui/analytics'
import {
  binLabels,
  ChartKind,
  type NumberFormat,
  shapeCell,
} from '@shared/lib/genui/catalog'
import { chartName, DRAW, GenUiChart, liveRegion } from './chart'
import { GenUiDataTable } from './data-table'

interface NumberStyle {
  format?: NumberFormat
  prefix?: string
  suffix?: string
}

interface HistogramProps extends NumberStyle {
  data: Record<string, unknown>[]
  value: string
  bins?: number
}

/**
 * Values counted into bins, drawn as the bar chart it is: the bins along the
 * bottom, how many values fell in each up the side. The bars touch, because
 * the bins are stretches of one scale.
 */
export function GenUiHistogram({
  data,
  value,
  bins,
  ...style
}: HistogramProps) {
  const counted = histogramBins(columnNumbers(data, value), bins)
  if (counted.length === 0) return null
  // The count needs a column name the value's own does not already have.
  const count = value === 'Count' ? 'Values' : 'Count'
  const labels = binLabels(counted, style)
  return (
    <GenUiChart
      kind={ChartKind.Bar}
      tight
      x={value}
      y={count}
      data={counted.map((bin, i) => ({
        [value]: labels[i],
        [count]: bin.count,
      }))}
    />
  )
}

/** The hover card of a treemap or a flow: what it is, then its number. */
function PartTooltip({
  active,
  payload,
  style,
  accessibilityLayer,
}: {
  active?: boolean
  payload?: { name?: unknown; value?: unknown }[]
  style: NumberStyle
  accessibilityLayer?: boolean
}) {
  const part = active ? payload?.[0] : undefined
  if (!part && !accessibilityLayer) return null
  return (
    <div className="td-chart-tip" {...liveRegion(accessibilityLayer)}>
      {part && (
        <div className="td-chart-tip-row">
          <span>{String(part.name ?? '')}</span>
          <b>{shapeCell(part.value, style)}</b>
        </div>
      )}
    </div>
  )
}

// A treemap writes each part's name inside it, so its fills are tints the
// ink stays readable on, in light and in dark: the accent and the neutral at
// strengths that stop well short of solid. Groups take them in turn.
const TINTS = [
  ['var(--td-accent)', 46],
  ['var(--td-text-muted)', 34],
  ['var(--td-accent)', 24],
  ['var(--td-text)', 20],
  ['var(--td-accent)', 12],
  ['var(--td-text-muted)', 14],
] as const

const tint = (i: number, strength = 1) => {
  const [ink, share] = TINTS[i % TINTS.length]
  return `color-mix(in srgb, ${ink} ${Math.round(share * strength)}%, var(--td-bg))`
}

/** As much of a label as a width holds, at about 6.5px a letter. */
function fit(text: string, width: number): string {
  const letters = Math.floor(width / 6.5)
  if (letters >= text.length) return text
  return letters < 3 ? '' : `${text.slice(0, letters - 1)}…`
}

interface TreemapProps extends NumberStyle {
  data: Record<string, unknown>[]
  label: string
  value: string
  groupBy?: string
}

/**
 * Parts of a whole as rectangles sized by their number. With groups, a
 * group's parts sit together in its tint; without, the largest part is the
 * strongest and the rest step back with their size.
 */
export function GenUiTreemap({
  data,
  label,
  value,
  groupBy,
  ...style
}: TreemapProps) {
  const groups = treemapGroups(data, { label, value, groupBy })
  if (groups.length === 0) return null
  const largest = Math.max(
    ...groups.flatMap(([, leaves]) => leaves.map((leaf) => leaf.value)),
  )
  const tree = groups.map(([group, leaves], g) => ({
    name: group,
    children: leaves.map((leaf) => ({
      ...leaf,
      // Without groups the tint says how large a part is, down to a third.
      fill: groupBy ? tint(g) : tint(0, 0.34 + 0.66 * (leaf.value / largest)),
    })),
  }))
  return (
    <div
      className="td-chart td-chart-treemap"
      role="group"
      aria-label={chartName('Treemap', [value], label)}
    >
      <ResponsiveContainer width="100%" height="100%">
        <Treemap
          data={tree}
          dataKey="value"
          nameKey="name"
          // Wider than tall, so a name has a line to sit on.
          aspectRatio={1.6}
          content={(node: TreemapNode) => (
            <TreemapPart node={node} style={style} />
          )}
          {...DRAW}
        >
          <Tooltip content={<PartTooltip style={style} />} />
        </Treemap>
      </ResponsiveContainer>
      {groupBy && (
        <div className="td-chart-key">
          {groups.map(([group], g) => (
            <span key={group}>
              <i style={{ backgroundColor: tint(g) }} />
              {group}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

/** One rectangle: only a part itself is drawn, not the group around it. */
function TreemapPart({
  node,
  style,
}: {
  node: TreemapNode
  style: NumberStyle
}) {
  const { x, y, width, height, name, value, children } = node
  if (children || width <= 0 || height <= 0) return <g />
  const text = fit(String(name ?? ''), width - 16)
  const number = fit(shapeCell(value, style), width - 16)
  return (
    <g>
      {/* A gap in the ground's own colour, in place of a border. */}
      <rect
        x={x + 1}
        y={y + 1}
        width={Math.max(0, width - 2)}
        height={Math.max(0, height - 2)}
        className="td-treemap-tile"
        fill={typeof node.fill === 'string' ? node.fill : tint(0)}
      />
      {text && height >= 26 && (
        <text x={x + 9} y={y + 18} className="td-treemap-name">
          {text}
        </text>
      )}
      {text && number && height >= 44 && (
        <text x={x + 9} y={y + 34} className="td-treemap-value">
          {number}
        </text>
      )}
    </g>
  )
}

interface FlowProps extends NumberStyle {
  data: Record<string, unknown>[]
  from: string
  to: string
  value: string
}

const NODE_WIDTH = 8

/**
 * How a quantity moves between stages: a band per link, as wide as what it
 * carries. A flow that returns to where it started has no first column and
 * cannot be laid out, so its links are listed instead.
 */
export function GenUiFlow({ data, from, to, value, ...style }: FlowProps) {
  const graph = flowGraph(data, { from, to, value })
  if (graph.links.length === 0) return null
  if (!graph.acyclic) {
    return (
      <div className="td-heatmap">
        <p className="td-heatmap-note">
          This flow returns to where it started, so it cannot be drawn as bands.
          Its links are listed.
        </p>
        <GenUiDataTable
          rows={graph.links.map((link) => [
            graph.nodes[link.source],
            graph.nodes[link.target],
            shapeCell(link.value, style),
          ])}
          columns={[from, to, value]}
        />
      </div>
    )
  }
  return (
    <div
      className="td-chart td-chart-flow"
      role="group"
      aria-label={chartName('Flow diagram', [value], `${from} to ${to}`)}
    >
      <ResponsiveContainer width="100%" height="100%">
        <Sankey
          data={{
            nodes: graph.nodes.map((name) => ({ name })),
            links: graph.links,
          }}
          nodeWidth={NODE_WIDTH}
          nodePadding={18}
          linkCurvature={0.5}
          margin={{ top: 8, right: 0, bottom: 8, left: 0 }}
          node={FlowNode}
          link={FlowLink}
        >
          <Tooltip content={<PartTooltip style={style} />} />
        </Sankey>
      </ResponsiveContainer>
    </div>
  )
}

/**
 * A node and its name. The name sits inside the plot: to the right of a node
 * that sends something on, to the left of one where the flow ends, so no
 * margin has to be guessed for the longest label.
 */
function FlowNode({ x, y, width, height, payload }: SankeyNodeProps) {
  // The chart library names a node's links by where they lead: its
  // `targetLinks` are the ones that go on from it.
  const ends = payload.targetLinks.length === 0
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={width}
        height={Math.max(height, 1)}
        className="td-flow-node"
        fill="var(--td-accent)"
      />
      <text
        x={ends ? x - 8 : x + width + 8}
        y={y + height / 2}
        textAnchor={ends ? 'end' : 'start'}
        dominantBaseline="central"
        className="td-flow-name"
      >
        {payload.name}
      </text>
    </g>
  )
}

/** A band: see-through, so two that cross both stay visible. */
function FlowLink({
  sourceX,
  sourceY,
  sourceControlX,
  targetX,
  targetY,
  targetControlX,
  linkWidth,
}: SankeyLinkProps) {
  return (
    <path
      d={`M${sourceX},${sourceY}C${sourceControlX},${sourceY} ${targetControlX},${targetY} ${targetX},${targetY}`}
      fill="none"
      stroke="var(--td-accent)"
      strokeOpacity={0.24}
      strokeWidth={Math.max(linkWidth, 1)}
    />
  )
}
