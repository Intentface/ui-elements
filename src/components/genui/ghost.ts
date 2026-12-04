import { isBinding } from '@intentface/ui/generative'
import { type GenUiCatalog, genUiCatalog } from '@shared/lib/genui/catalog'

type GenUiType = keyof GenUiCatalog['components'] & string

/**
 * What a component is drawn with while it is not ready to draw (its data is
 * loading, or a model is still writing it), so its skeleton is the component
 * itself: laid out for real, its text and marks masked (`Ghost`). The skeleton
 * then takes the space the content will, and nothing moves when it lands. The
 * idea is skullet's (github.com/lochie/skullet): draw what you would render,
 * unseen, and paint the placeholder over it. We do it at the one place every
 * view component passes through, instead of taking the dependency.
 *
 * Every prop already written is drawn as written, so a half-written element
 * waits at the size it has reached. What is missing or not valid yet is
 * stood in for: a bound prop by a value of the right SIZE (a number about as
 * wide as a number, as many rows as last time), a required prop by the
 * plainest value its schema accepts. What a stand-in says is never read.
 */

/**
 * Marks a stand-in's text, so the skeleton masks it and nothing else: what a
 * model has written shows as it is written, and only what is not there yet
 * is a bar. An invisible character, on each word, so a component that splits
 * its text still carries it on every piece.
 */
export const STAND_IN = '\u2063'
const mark = (text: string) => text.replace(/(^|\s)(?=\S)/g, `$1${STAND_IN}`)

const WORD = mark('Loading')
const LINE = mark('Loading the words that go on this line')
const NUMBER = mark('0000')
const SIGNED = mark('+00')
/** Props whose text is a sentence or more, so a stand-in is a line, not a word. */
const SENTENCES = new Set(['text', 'description', 'body', 'summary', 'detail', 'quote', 'message', 'note'])

const filler = (n: number, of: (i: number) => unknown) =>
  Array.from({ length: n }, (_, i) => of(i))

interface GhostContext {
  /** The props the view wrote, bindings and all. */
  props: Record<string, unknown>
  /** How many items this prop held last time, if it is remembered. */
  count: (prop: string, fallback: number) => number
}

/**
 * Stand-ins for bound props where the plainest value is the wrong size: a
 * metric's number, a table's rows under its own columns. Any other bound
 * prop is stood in for from its schema.
 */
const STAND_INS: Partial<
  Record<GenUiType, Record<string, (context: GhostContext) => unknown>>
> = {
  Text: { text: () => LINE },
  Metric: {
    value: () => NUMBER,
    delta: () => SIGNED,
    deltas: ({ count }) =>
      filler(Math.min(count('deltas', 1), 3), () => ({
        value: SIGNED,
        label: WORD,
      })),
    // Flat: the line's box is the shape, and a made-up trend would be a lie
    // told for a second.
    spark: () => [0, 0],
  },
  Delta: { value: () => SIGNED },
  Chip: { text: () => WORD },
  Code: { text: () => `${LINE}\n${LINE}\n${WORD}` },
  KeyValue: {
    items: ({ count }) =>
      filler(count('items', 3), () => ({ label: WORD, value: mark('Loading it') })),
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
 * Drawings of data. Until their data is written, a drawing of stand-in data
 * would be a made-up chart: they wait in their drawn shape instead, and draw
 * themselves from the first rows that arrive.
 */
/**
 * Numbers that count up when their element lands. While it is being written
 * they wait as stand-ins, not typed out a digit at a time: "3", "31", "31%".
 */
const COUNTED: Partial<Record<GenUiType, readonly string[]>> = {
  Metric: ['value', 'delta', 'deltas'],
  Delta: ['value'],
  Progress: ['value'],
  Rating: ['value'],
}

export const DRAWN_FROM: Partial<Record<GenUiType, string>> = {
  Chart: 'data',
  Scatter: 'data',
  Heatmap: 'data',
  Distribution: 'data',
  Funnel: 'data',
  Treemap: 'data',
  Flow: 'data',
  Spark: 'values',
}

/* ── The plainest value a schema accepts ───────────────────────────────── */

interface ZodLike {
  _zod?: {
    def?: { type?: string; checks?: ZodLike[] } & Record<string, unknown>
    optin?: string
  }
  safeParse?: (value: unknown) =>
    | { success: true; data: unknown }
    | { success: false; error: { issues: { path: PropertyKey[] }[] } }
}

const zodOf = (schema: unknown) => (schema as ZodLike | undefined)?._zod
const isOptional = (schema: unknown) => zodOf(schema)?.optin === 'optional'
const shapeOf = (schema: unknown) =>
  (zodOf(schema)?.def?.shape ?? {}) as Record<string, unknown>
/** What a schema's checks hold: its least and greatest, and its patterns. */
function limitsOf(schema: unknown) {
  const limits: { least?: number; most?: number; patterns: RegExp[] } = { patterns: [] }
  for (const check of zodOf(schema)?.def?.checks ?? []) {
    const def = zodOf(check)?.def as Record<string, unknown> | undefined
    if (!def) continue
    if (def.check === 'greater_than' && typeof def.value === 'number') {
      limits.least = def.inclusive ? def.value : def.value + 1
    } else if (def.check === 'less_than' && typeof def.value === 'number') {
      limits.most = def.inclusive ? def.value : def.value - 1
    } else if (def.check === 'min_length' && typeof def.minimum === 'number') {
      limits.least = def.minimum
    } else if (def.check === 'string_format' && def.pattern instanceof RegExp) {
      limits.patterns.push(def.pattern)
    }
  }
  return limits
}
/** Values a patterned string (an upload, a moment, a link) is tried with. */
const PATTERNED = ['upload:ghost', '2026-01-01T10:00', '2026-01-01', 'https://example.com', '#']

/**
 * The plainest value `schema` accepts: a word for a string (a line for a
 * sentence-sized one), the least number allowed, the first of an enum, as
 * few items as a list may have, and an object's required props only.
 */
function plainest(schema: unknown, key: string, items = 0, depth = 0): unknown {
  const zod = zodOf(schema)
  const def = zod?.def
  if (!def || depth > 8) return undefined
  const { least, most, patterns } = limitsOf(schema)
  switch (def.type) {
    case 'string': {
      if (patterns.length === 0) return SENTENCES.has(key) ? LINE : WORD
      return PATTERNED.find((value) => patterns.every((pattern) => pattern.test(value)))
    }
    case 'number':
      return Math.min(least ?? 0, most ?? Infinity)
    case 'boolean':
      return false
    case 'enum':
      return Object.values(def.entries as Record<string, unknown>)[0]
    case 'literal':
      return (def.values as unknown[])[0]
    case 'array':
      return filler(Math.max(least ?? 0, items), () => plainest(def.element, key, 0, depth + 1))
    case 'tuple':
      return (def.items as unknown[]).map((item) => plainest(item, key, 0, depth + 1))
    case 'object':
      return Object.fromEntries(
        Object.entries(shapeOf(schema))
          .filter(([, prop]) => !isOptional(prop))
          .map(([name, prop]) => [name, plainest(prop, name, 0, depth + 1)]),
      )
    case 'union':
      return plainest((def.options as unknown[])[0], key, items, depth + 1)
    case 'pipe':
      return plainest(def.in, key, items, depth + 1)
    case 'lazy':
      return plainest((def.getter as () => unknown)(), key, items, depth + 1)
    case 'record':
      return {}
    case 'optional':
    case 'nullable':
    case 'default':
    case 'prefault':
    case 'readonly':
    case 'catch':
    case 'nonoptional':
      return plainest(def.innerType, key, items, depth + 1)
    default:
      return undefined
  }
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/**
 * The props to draw a component with while it is not ready: what was written,
 * with each binding stood in for, each missing required prop filled with the
 * plainest value, and whatever does not validate yet (a word cut off mid-way
 * in an enum, a row half written) dropped back to the last valid shape. Null
 * when no such props can be found: the caller draws a plain placeholder.
 */
export function ghostProps(
  type: GenUiType,
  props: unknown,
  count: GhostContext['count'],
  /** It is being written: its numbers wait, to count up when it lands. */
  { writing = false }: { writing?: boolean } = {},
): Record<string, unknown> | null {
  const schema = (genUiCatalog.components[type] as { props?: unknown } | undefined)?.props as
    | ZodLike
    | undefined
  if (!schema?.safeParse) return null
  const shape = shapeOf(schema)
  const own = props && typeof props === 'object' ? (props as Record<string, unknown>) : {}
  const context: GhostContext = { props: own, count }
  const standIn = (prop: string) =>
    STAND_INS[type]?.[prop]?.(context) ??
    plainest(shape[prop], prop, Array.isArray(own[prop]) ? 0 : count(prop, 3))

  const drawnFrom = DRAWN_FROM[type]
  if (drawnFrom && (own[drawnFrom] === undefined || isBinding(own[drawnFrom]))) return null
  const draft: Record<string, unknown> = {}
  for (const [prop, value] of Object.entries(own)) {
    if (!(prop in shape)) continue
    const waits = isBinding(value) || (writing && COUNTED[type]?.includes(prop))
    draft[prop] = waits ? standIn(prop) : value
  }
  const fill = (prop: string) => plainest(shape[prop], prop)
  for (const [prop, propSchema] of Object.entries(shape)) {
    if (draft[prop] === undefined && !isOptional(propSchema)) draft[prop] = fill(prop)
  }

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const result = schema.safeParse(draft)
    if (result.success) return result.data as Record<string, unknown>
    const mended = new Set<string>()
    for (const { path } of result.error.issues) {
      const [prop, index] = path
      // A rule over the props as a whole: nothing to drop to mend it.
      if (typeof prop !== 'string') return null
      if (mended.has(prop)) continue
      mended.add(prop)
      const value = draft[prop]
      if (Array.isArray(value) && typeof index === 'number') {
        // The rows before the broken one stand; the list only grows from here.
        draft[prop] = value.slice(0, index)
      } else if (isOptional(shape[prop])) {
        delete draft[prop]
      } else {
        const plain = fill(prop)
        if (same(plain, value)) return null
        draft[prop] = plain
      }
    }
  }
  return null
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
