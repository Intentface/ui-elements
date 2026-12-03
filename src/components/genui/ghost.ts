import { isBinding } from '@intentface/ui/generative'
import type { GenUiCatalog } from '@shared/lib/genui/catalog'

type GenUiType = keyof GenUiCatalog['components'] & string

/**
 * What a component is drawn with while it waits for its data, so its skeleton
 * is the component itself: laid out for real, its text and marks masked
 * (`.td-ghost`). The skeleton then takes the space the content will, and
 * nothing moves when the data lands. The idea is skullet's
 * (github.com/lochie/skullet): draw what you would render, unseen, and paint
 * the placeholder over it. We do it at the one place every view component
 * passes through, with CSS for the mask, instead of taking the dependency.
 *
 * The stand-in values only have to be the right SIZE: a number about as wide
 * as a number, as many rows as last time. What they say is never read.
 */

const WORD = 'Loading'
const LINE = 'Loading the words that go on this line'
const NUMBER = '0000'

const filler = (n: number, of: (i: number) => unknown) =>
  Array.from({ length: n }, (_, i) => of(i))

interface GhostContext {
  /** The props the view wrote, bindings and all. */
  props: Record<string, unknown>
  /** How many items this prop held last time, if it is remembered. */
  count: (prop: string, fallback: number) => number
}

/**
 * A stand-in for each bindable prop, by component. A component left out, or a
 * prop left out, has no ghost and waits as a plain block: charts and sparks
 * are a fixed height already, so a drawn placeholder serves them as well.
 */
const STAND_INS: Partial<
  Record<GenUiType, Record<string, (context: GhostContext) => unknown>>
> = {
  Text: { text: () => LINE },
  Metric: {
    value: () => NUMBER,
    delta: () => '+00',
    deltas: ({ count }) =>
      filler(Math.min(count('deltas', 1), 3), () => ({
        value: '+00',
        label: WORD,
      })),
    // Flat: the line's box is the shape, and a made-up trend would be a lie
    // told for a second.
    spark: () => [0, 0],
  },
  Delta: { value: () => '+00' },
  Chip: { text: () => WORD },
  Code: { text: () => `${LINE}\n${LINE}\n${WORD}` },
  KeyValue: {
    items: ({ count }) =>
      filler(count('items', 3), () => ({ label: WORD, value: `${WORD} it` })),
  },
  DataTable: {
    rows: ({ props, count }) => {
      const columns = Array.isArray(props.columns)
        ? props.columns.map(String)
        : ['One', 'Two', 'Three', 'Four']
      // No more than a page: the table shows a page of them whatever came.
      const page = typeof props.pageSize === 'number' ? props.pageSize : 10
      const group = typeof props.groupBy === 'string' ? props.groupBy : null
      return filler(Math.min(count('rows', 5), page), () => ({
        ...(group ? { [group]: WORD } : {}),
        ...Object.fromEntries(columns.map((column) => [column, WORD])),
      }))
    },
  },
  List: { rows: ({ count }) => filler(count('rows', 4), () => LINE) },
  Timeline: {
    items: ({ count }) =>
      filler(count('items', 3), () => ({ title: LINE, date: WORD })),
  },
  Checklist: {
    items: ({ count }) => filler(count('items', 3), () => ({ text: LINE })),
  },
  Progress: { value: () => 0 },
  Rating: { value: () => 0 },
  Markdown: { text: () => `${LINE}\n${LINE}\n\n${LINE}` },
  Row: { title: () => LINE, detail: () => WORD, value: () => NUMBER },
  Avatar: { name: () => WORD },
  AvatarGroup: {
    names: ({ count }) => filler(Math.min(count('names', 3), 4), () => WORD),
  },
  // The month's grid is the shape; its events arrive into it.
  Calendar: { events: () => [] },
}

/**
 * The props to draw a waiting component with: its own, with each binding
 * replaced by a stand-in. Null when it has a binding nothing stands in for.
 */
export function ghostProps(
  type: GenUiType,
  props: unknown,
  count: GhostContext['count'],
): Record<string, unknown> | null {
  if (!props || typeof props !== 'object') return null
  const standIns = STAND_INS[type]
  if (!standIns) return null
  const own = props as Record<string, unknown>
  const drawn: Record<string, unknown> = {}
  for (const [prop, value] of Object.entries(own)) {
    if (!isBinding(value)) {
      drawn[prop] = value
      continue
    }
    const standIn = standIns[prop]
    if (!standIn) return null
    drawn[prop] = standIn({ props: own, count })
  }
  return drawn
}

/* ── How big it was last time ──────────────────────────────────────────────
   A table of 12 rows waits as 12 rows the next time the view opens. Only the
   COUNT is kept, never a value or a column name, so nothing a view shows is
   written to the device. */

const STORAGE_KEY = 'genui.view.shapes'
/** Beyond this the oldest are dropped: it is a hint, not a record. */
const REMEMBERED = 300

let shapes: Map<string, number> | undefined
let flush: number | undefined

function load(): Map<string, number> {
  if (shapes) return shapes
  shapes = new Map()
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    if (Array.isArray(saved)) {
      for (const entry of saved) {
        if (
          Array.isArray(entry) &&
          typeof entry[0] === 'string' &&
          typeof entry[1] === 'number'
        ) {
          shapes.set(entry[0], entry[1])
        }
      }
    }
  } catch {
    // Storage is off or the entry is damaged: start with nothing remembered.
  }
  return shapes
}

const shapeKey = (view: string, node: string, prop: string) =>
  `${view}:${node}:${prop}`

/** How many items `prop` of this node held last time, or `fallback`. */
export function rememberedCount(
  view: string | undefined,
  node: string,
  prop: string,
  fallback: number,
): number {
  if (!view) return fallback
  return load().get(shapeKey(view, node, prop)) ?? fallback
}

/** Note how many items each list prop of a drawn node holds, for next time. */
export function rememberShape(
  view: string | undefined,
  node: string,
  props: unknown,
): void {
  if (!view || !props || typeof props !== 'object') return
  const known = load()
  let changed = false
  for (const [prop, value] of Object.entries(props)) {
    if (!Array.isArray(value)) continue
    const key = shapeKey(view, node, prop)
    if (known.get(key) === value.length) continue
    // Re-inserted so the most recently seen are the last to be dropped.
    known.delete(key)
    known.set(key, value.length)
    changed = true
  }
  if (!changed || flush !== undefined) return
  flush = window.setTimeout(() => {
    flush = undefined
    try {
      const entries = [...known].slice(-REMEMBERED)
      localStorage.setItem(STORAGE_KEY, JSON.stringify(entries))
    } catch {
      // A full or disabled storage only costs the hint.
    }
  }, 1000)
}

/** Forget every remembered count: for sign-out, and for tests. */
export function forgetShapes(): void {
  // A write still waiting holds the counts being forgotten and would put
  // them back; and while it waits, nothing new can be scheduled.
  if (flush !== undefined) {
    window.clearTimeout(flush)
    flush = undefined
  }
  shapes = new Map()
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Nothing to forget.
  }
}
