/**
 * The arithmetic behind the analytics components (Distribution, Funnel,
 * Treemap, Flow and a ranked line). Shared by the renderers and the Markdown
 * export, so a reader of either gets the same bins, quartiles and stages.
 * Pure: rows in, numbers out.
 */

type Rows = readonly Record<string, unknown>[]

const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value)

const label = (value: unknown): string =>
  value === null || value === undefined ? '' : String(value)

/** The finite numbers a column holds, in the order of the rows. */
export function columnNumbers(data: Rows, key: string): number[] {
  const out: number[] = []
  for (const row of data) {
    const value = row[key]
    if (isNumber(value)) out.push(value)
  }
  return out
}

export interface HistogramBin {
  from: number
  to: number
  count: number
}

/** The most bins a histogram draws: past this a bar is a hairline. */
export const HISTOGRAM_MAX_BINS = 40

/**
 * A round step near `rough`: 1, 2, 2.5 or 5 times a power of ten, whichever
 * is the first at least as large. Bin edges are read as numbers, and 20 to 40
 * reads where 22.63 to 36.25 does not.
 */
function roundStep(rough: number): number {
  const power = 10 ** Math.floor(Math.log10(rough))
  const share = rough / power
  const step = share <= 1 ? 1 : share <= 2 ? 2 : share <= 2.5 ? 2.5 : share <= 5 ? 5 : 10
  return step * power
}

/**
 * Values counted into bins of equal width with round edges, from at or below
 * the lowest value to at or above the highest. `bins` is about how many to
 * aim for: the width is rounded up to a round step, so the count that comes
 * out may be a little lower. Without `bins` the aim follows Sturges' rule
 * (1 + log2 n), which suits the few dozen to few thousand values a view
 * holds. A bin holds its lower edge and not its upper one, except the last,
 * which holds both, so a highest value on the last edge is counted.
 */
export function histogramBins(
  values: readonly number[],
  bins?: number,
): HistogramBin[] {
  if (values.length === 0) return []
  let low = Number.POSITIVE_INFINITY
  let high = Number.NEGATIVE_INFINITY
  for (const value of values) {
    if (value < low) low = value
    if (value > high) high = value
  }
  // Every value the same: one bin, as wide as nothing.
  if (low === high) return [{ from: low, to: high, count: values.length }]
  const wanted = bins ?? Math.ceil(Math.log2(values.length)) + 1
  const aim = Math.min(HISTOGRAM_MAX_BINS, Math.max(1, Math.floor(wanted)))
  let width = roundStep((high - low) / aim)
  let { first, count } = binSpan(low, high, width)
  // Edges sit on whole multiples of the width, so the range can straddle one
  // more bin than it spans: widen to the next round step until it fits.
  while (count > HISTOGRAM_MAX_BINS) {
    width = roundStep(width * 1.01)
    ;({ first, count } = binSpan(low, high, width))
  }
  const edge = (i: number) => roundOff((first + i) * width)
  const out: HistogramBin[] = Array.from({ length: count }, (_, i) => ({
    from: edge(i),
    to: edge(i + 1),
    count: 0,
  }))
  for (const value of values) {
    let i = Math.min(
      count - 1,
      Math.max(0, Math.floor(value / width) - first),
    )
    // The quotient can land a hair off a whole number (0.3 / 0.1 is
    // 2.9999999999999996): the bin's own edges decide.
    while (i > 0 && value < out[i].from) i -= 1
    while (i < count - 1 && value >= out[i].to) i += 1
    out[i].count += 1
  }
  return out
}

/**
 * The multiple of `width` the first bin starts on, and how many bins reach
 * from `low` to `high`. Edges are whole multiples of the width, worked out
 * from the multiple and not by adding the width up: 0.1 added ten times is
 * not 1. Each end is checked against the edge itself, since a division by a
 * decimal width can land one multiple off.
 */
function binSpan(
  low: number,
  high: number,
  width: number,
): { first: number; count: number } {
  const edge = (k: number) => roundOff(k * width)
  let first = Math.floor(low / width)
  let last = Math.ceil(high / width)
  if (edge(first) > low) first -= 1
  else if (edge(first + 1) <= low) first += 1
  if (edge(last) < high) last += 1
  else if (last - 1 > first && edge(last - 1) >= high) last -= 1
  return { first, count: Math.max(1, last - first) }
}

/** A product of a round step, without the float dust (0.30000000000000004). */
const roundOff = (n: number) => Number(n.toPrecision(12))

export interface BoxStats {
  count: number
  /** The lowest value within 1.5 times the box's height below it. */
  low: number
  q1: number
  median: number
  q3: number
  /** The highest value within 1.5 times the box's height above it. */
  high: number
  /** Values past the whiskers, lowest first. */
  outliers: number[]
}

/** A quantile by linear interpolation between the two nearest values. */
function quantile(sorted: readonly number[], q: number): number {
  const at = (sorted.length - 1) * q
  const below = Math.floor(at)
  const above = Math.ceil(at)
  return sorted[below] + (sorted[above] - sorted[below]) * (at - below)
}

/**
 * The five numbers of a box plot, with Tukey's whiskers: each reaches the
 * furthest value within 1.5 times the interquartile range of the box, and
 * what lies beyond is an outlier. `undefined` when there is no value.
 */
export function boxStats(values: readonly number[]): BoxStats | undefined {
  if (values.length === 0) return undefined
  const sorted = [...values].sort((a, b) => a - b)
  const q1 = quantile(sorted, 0.25)
  const q3 = quantile(sorted, 0.75)
  const reach = (q3 - q1) * 1.5
  const inside = sorted.filter((v) => v >= q1 - reach && v <= q3 + reach)
  return {
    count: sorted.length,
    low: inside[0],
    q1,
    median: quantile(sorted, 0.5),
    q3,
    high: inside[inside.length - 1],
    outliers: sorted.filter((v) => v < q1 - reach || v > q3 + reach),
  }
}

/**
 * One box per group, in the order the data first names each group; one box
 * for all the values when there is no `groupBy`.
 */
export function boxGroups(
  data: Rows,
  keys: { value: string; groupBy?: string },
): [name: string, stats: BoxStats][] {
  const groups = new Map<string, number[]>()
  for (const row of data) {
    const value = row[keys.value]
    if (!isNumber(value)) continue
    const name = keys.groupBy ? label(row[keys.groupBy]) : ''
    const values = groups.get(name)
    if (values) values.push(value)
    else groups.set(name, [value])
  }
  const out: [string, BoxStats][] = []
  for (const [name, values] of groups) {
    const stats = boxStats(values)
    if (stats) out.push([name, stats])
  }
  return out
}

export interface FunnelStage {
  label: string
  value: number
  /** This stage as a share of the first (0 to 1); none when the first is 0. */
  ofFirst?: number
  /** This stage as a share of the one before; none on the first stage. */
  ofPrevious?: number
}

/**
 * The stages of a funnel in the order of the rows, each with what is left of
 * the first stage and of the one before it. A row without a number of zero or
 * more is not a stage and is left out.
 */
export function funnelStages(
  data: Rows,
  keys: { label: string; value: string },
): FunnelStage[] {
  const out: FunnelStage[] = []
  for (const row of data) {
    const value = row[keys.value]
    if (!isNumber(value) || value < 0) continue
    // The first stage is its own first: all of it, unless it is nothing.
    const first = out[0]?.value ?? value
    const previous = out[out.length - 1]?.value
    out.push({
      label: label(row[keys.label]),
      value,
      ofFirst: first > 0 ? value / first : undefined,
      ofPrevious:
        previous !== undefined && previous > 0 ? value / previous : undefined,
    })
  }
  return out
}

export interface TreemapLeaf {
  name: string
  value: number
}

/**
 * The rectangles of a treemap by group, in the order the data first names
 * each group (one unnamed group without `groupBy`). Only a number above zero
 * has an area. Two rows naming the same thing in a group are added up: a
 * treemap shows parts of a whole, and both are part of it.
 */
export function treemapGroups(
  data: Rows,
  keys: { label: string; value: string; groupBy?: string },
): [group: string, leaves: TreemapLeaf[]][] {
  const groups = new Map<string, Map<string, number>>()
  for (const row of data) {
    const value = row[keys.value]
    if (!isNumber(value) || value <= 0) continue
    const group = keys.groupBy ? label(row[keys.groupBy]) : ''
    const name = label(row[keys.label])
    const leaves = groups.get(group) ?? new Map<string, number>()
    leaves.set(name, (leaves.get(name) ?? 0) + value)
    groups.set(group, leaves)
  }
  return [...groups].map(([group, leaves]) => [
    group,
    [...leaves].map(([name, value]) => ({ name, value })),
  ])
}

export interface FlowLink {
  source: number
  target: number
  value: number
}

export interface FlowGraph {
  /** Every place a link starts or ends, in the order the data first names it. */
  nodes: string[]
  links: FlowLink[]
  /**
   * Whether the links can be laid out left to right. A flow that returns to
   * where it started has no first column, so it cannot be drawn as bands.
   */
  acyclic: boolean
}

/**
 * The nodes and links of a flow diagram. Only a number above zero moves
 * anything; a link from a node to itself goes nowhere and is left out. Rows
 * naming the same pair are added up, as volumes are.
 */
export function flowGraph(
  data: Rows,
  keys: { from: string; to: string; value: string },
): FlowGraph {
  const index = new Map<string, number>()
  const at = (name: string) => {
    const known = index.get(name)
    if (known !== undefined) return known
    index.set(name, index.size)
    return index.size - 1
  }
  const links = new Map<string, FlowLink>()
  for (const row of data) {
    const value = row[keys.value]
    const from = label(row[keys.from])
    const to = label(row[keys.to])
    if (!isNumber(value) || value <= 0) continue
    if (from === '' || to === '' || from === to) continue
    const source = at(from)
    const target = at(to)
    const key = `${source}>${target}`
    const link = links.get(key)
    if (link) link.value += value
    else links.set(key, { source, target, value })
  }
  const all = [...links.values()]
  return { nodes: [...index.keys()], links: all, acyclic: isAcyclic(index.size, all) }
}

/** Kahn's algorithm: a graph is acyclic when every node can be taken in turn. */
function isAcyclic(nodes: number, links: readonly FlowLink[]): boolean {
  const incoming = new Array<number>(nodes).fill(0)
  const outgoing: number[][] = Array.from({ length: nodes }, () => [])
  for (const link of links) {
    incoming[link.target] += 1
    outgoing[link.source].push(link.target)
  }
  const ready: number[] = []
  incoming.forEach((n, i) => {
    if (n === 0) ready.push(i)
  })
  let taken = 0
  for (let node = ready.pop(); node !== undefined; node = ready.pop()) {
    taken += 1
    for (const next of outgoing[node]) {
      incoming[next] -= 1
      if (incoming[next] === 0) ready.push(next)
    }
  }
  return taken === nodes
}

/**
 * Each row's series turned into their rank on that row: 1 for the highest
 * value. Series with the same value share a rank, and the next one down is
 * counted past them (1, 1, 3). A series without a number on a row has no rank
 * there. Every other column of the row is kept as it came.
 */
export function rankRows(
  data: Rows,
  series: readonly string[],
): Record<string, unknown>[] {
  return data.map((row) => {
    const ranks = series.map((key): [string, number | undefined] => {
      const value = row[key]
      if (!isNumber(value)) return [key, undefined]
      let rank = 1
      for (const other of series) {
        const against = row[other]
        if (isNumber(against) && against > value) rank += 1
      }
      return [key, rank]
    })
    // `fromEntries` defines each key as the row's own, so a series called
    // "__proto__" is kept as a column instead of setting the prototype.
    return Object.fromEntries([...Object.entries(row), ...ranks])
  })
}
