import * as React from 'react'
import { ArrowClockwise, BracketsCurly, Check, Copy, SidebarSimple } from '@phosphor-icons/react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
  Tabs,
  TabsList,
  TabsTrigger,
} from '@/components/view'
import { z } from 'zod'
import { cn } from '@/lib/utils'
import { markdown } from '@intentface/ui/generative'
import { genUiCatalog } from '@shared/lib/genui/catalog'
import {
  APP_GROUPS,
  CONTROL_SPECIMENS,
  SpecimenGroup,
} from '@/components/genui/control-specimens'
import {
  ExampleGroup,
  GENUI_EXAMPLE_ORDER,
  GENUI_EXAMPLES,
  type GenUiExample,
} from '@/components/genui/examples'
import { GenUiView } from '@/components/genui/genui-view'
import { APP_SPECIMENS, AppSpecimenGroup } from '@/components/app/specimens'
import { ViewComponentStyles } from '@/components/genui/view-component-styles'
import { useCopy } from '@/hooks/use-copy'
import { Button } from '../ui/controls'
import { LazyMount, type PreviewMode, Surfaces } from './surface'
import { useStreamedSpec } from './use-stream'

const NO_DATA = {}
type CatalogType = (typeof GENUI_EXAMPLE_ORDER)[number]

interface Entry {
  name: string
  group: string
  specimen: boolean
}

/** Which reference is shown: the catalog's, or the app controls'. */
export type ComponentScope = 'genui' | 'app'

/** Every widget outside the catalog: the controls, then the app's frame and records. */
const SPECIMENS = [...CONTROL_SPECIMENS, ...APP_SPECIMENS]
/**
 * What the App UI lists: the controls, then the app's frame and records. The
 * standalone widgets (a day's agenda, one event as a card) are shown with
 * the views instead: they are what a view or a dashboard is made of.
 */
const ALL_APP_GROUPS: readonly string[] = [
  ...APP_GROUPS,
  ...Object.values(AppSpecimenGroup).filter((group) => group !== AppSpecimenGroup.Widgets),
]
const isAppGroup = (group: string) => ALL_APP_GROUPS.includes(group)
/** A catalog component and a widget may share a name (Avatar): the group tells them apart. */
const entryId = (entry: Entry) => `${entry.group}:${entry.name}`

const ENTRIES: Record<ComponentScope, Entry[]> = {
  genui: [
    ...GENUI_EXAMPLE_ORDER.map((name) => ({
      name,
      group: GENUI_EXAMPLES[name].group,
      specimen: false,
    })),
    ...SPECIMENS.filter((s) => !isAppGroup(s.group)).map((s) => ({
      name: s.name,
      group: s.group,
      specimen: true,
    })),
  ],
  app: SPECIMENS.filter((s) => isAppGroup(s.group)).map((s) => ({
    name: s.name,
    group: s.group,
    specimen: true,
  })),
}
// Foundations first: how the levels stack is what every component sits in.
const GROUPS: string[] = [
  SpecimenGroup.Foundations,
  ...Object.values(ExampleGroup),
  SpecimenGroup.Widgets,
  AppSpecimenGroup.Widgets,
  ...ALL_APP_GROUPS,
]
export const CATALOG_COUNT = GENUI_EXAMPLE_ORDER.length

/* ── Replay: draw an example as it arrives, not only as it stands ── */

const REPLAY_WAIT_MS = 900

/** The example with each bindable prop turned into a binding, and its data. */
function asBound(example: GenUiExample) {
  const data: Record<string, unknown> = {}
  const elements: GenUiExample['elements'] = {}
  for (const [id, element] of Object.entries(example.elements)) {
    const definition = genUiCatalog.components[element.type as CatalogType] as {
      bind?: readonly string[]
    }
    const props = { ...element.props }
    for (const prop of definition.bind ?? []) {
      if (props[prop] === undefined) continue
      const ref = `${id}.${prop}`
      data[ref] = props[prop]
      props[prop] = { $data: ref }
    }
    elements[id] = { ...element, props }
  }
  return { spec: { ...example, elements }, data }
}

const Replay = { Still: 'still', Waiting: 'waiting', Arriving: 'arriving' } as const
type Replay = (typeof Replay)[keyof typeof Replay]

const Detail = { Props: 'props', Json: 'json', Markdown: 'markdown' } as const
type Detail = (typeof Detail)[keyof typeof Detail]

const TILE_ACTION = 'size-6! rounded-full! text-pg-ink-2 hover:text-pg-ink'

function CatalogArticle({
  type,
  mode,
  onDetail,
}: {
  type: CatalogType
  mode: PreviewMode
  onDetail: (type: CatalogType) => void
}) {
  const { example } = GENUI_EXAMPLES[type]
  const bound = React.useMemo(() => asBound(example), [example])
  const binds = Object.keys(bound.data).length > 0
  const [run, setRun] = React.useState(0)
  const [replay, setReplay] = React.useState<Replay>(Replay.Still)
  const stream = useStreamedSpec(example)
  const timer = React.useRef<number | undefined>(undefined)
  React.useEffect(() => () => window.clearTimeout(timer.current), [])

  const play = () => {
    window.clearTimeout(timer.current)
    setRun((n) => n + 1)
    if (!binds) {
      setReplay(Replay.Arriving)
      stream.play()
      return
    }
    setReplay(Replay.Waiting)
    timer.current = window.setTimeout(() => setReplay(Replay.Arriving), REPLAY_WAIT_MS)
  }

  const view = () =>
    replay === Replay.Still ? (
      <GenUiView spec={example} data={NO_DATA} inheritTheme />
    ) : binds ? (
      <GenUiView
        key={run}
        spec={bound.spec}
        data={replay === Replay.Waiting ? undefined : bound.data}
        inheritTheme
      />
    ) : (
      <GenUiView
        key={stream.key}
        spec={stream.spec}
        data={NO_DATA}
        streaming={stream.streaming || undefined}
        inheritTheme
      />
    )

  return (
    <Tile
      name={type}
      mode={mode}
      actions={
        <>
          <Button
            size="icon"
            className={TILE_ACTION}
            onClick={play}
            title="Replay loading in"
            aria-label={`Replay ${type} loading in`}
          >
            <ArrowClockwise size={13} />
          </Button>
          <Button
            size="icon"
            className={TILE_ACTION}
            onClick={() => onDetail(type)}
            title="Props, JSON and Markdown"
            aria-label={`Props, JSON and Markdown of ${type}`}
          >
            <BracketsCurly size={13} />
          </Button>
        </>
      }
    >
      {view}
    </Tile>
  )
}

function SpecimenArticle({ name, mode }: { name: string; mode: PreviewMode }) {
  const specimen = SPECIMENS.find((s) => s.name === name)
  if (!specimen) return null
  return (
    <Tile name={name} mode={mode}>
      {() => specimen.render()}
    </Tile>
  )
}

/**
 * A tile: the component on a block of the theme's page, and nothing else.
 * Its name and what can be done with it lie over the top edge, and show
 * when the tile is pointed at or focused; where nothing hovers they stay.
 */
function Tile({
  name,
  mode,
  actions,
  children,
}: {
  name: string
  mode: PreviewMode
  actions?: React.ReactNode
  children: (mode: 'light' | 'dark') => React.ReactNode
}) {
  return (
    <article className="pg-tile group/tile relative">
      <Surfaces mode={mode} surfaceClassName="flex min-h-36 flex-col justify-center p-10">
        {children}
      </Surfaces>
      <div className="pointer-events-none absolute inset-x-2 top-2 flex items-center justify-between gap-2 opacity-0 transition-opacity duration-150 group-focus-within/tile:opacity-100 group-hover/tile:opacity-100 [@media(hover:none)]:opacity-100">
        <h3 className="truncate rounded-full bg-pg-panel px-2 py-0.5 font-pg-mono text-2xs font-medium text-pg-ink-2">
          {name}
        </h3>
        {actions && (
          <div className="pointer-events-auto flex gap-0.5 rounded-full bg-pg-panel p-0.5">{actions}</div>
        )}
      </div>
    </article>
  )
}

interface JsonSchema {
  type?: string | string[]
  enum?: unknown[]
  const?: unknown
  items?: JsonSchema
  anyOf?: JsonSchema[]
  properties?: Record<string, JsonSchema>
  required?: string[]
  description?: string
}

function typeText(schema: JsonSchema | undefined, depth = 0): string {
  if (!schema) return 'any'
  if (schema.enum) return schema.enum.map((v) => JSON.stringify(v)).join(' | ')
  if (schema.const !== undefined) return JSON.stringify(schema.const)
  if (schema.anyOf) return [...new Set(schema.anyOf.map((s) => typeText(s, depth)))].join(' | ')
  if (schema.type === 'array') {
    const item = typeText(schema.items, depth)
    return item.includes(' | ') ? `(${item})[]` : `${item}[]`
  }
  if (schema.type === 'object') {
    const keys = Object.keys(schema.properties ?? {})
    if (keys.length === 0 || depth > 0) return 'object'
    return `{ ${keys
      .map((key) => {
        const optional = schema.required?.includes(key) ? '' : '?'
        return `${key}${optional}: ${typeText(schema.properties?.[key], depth + 1)}`
      })
      .join(', ')} }`
  }
  return Array.isArray(schema.type) ? schema.type.join(' | ') : (schema.type ?? 'any')
}

function PropsDetail({ type }: { type: CatalogType }) {
  const definition = genUiCatalog.components[type] as {
    description: string
    props: z.ZodType
    bind?: readonly string[]
  }
  const schema = React.useMemo(
    () => z.toJSONSchema(definition.props, { unrepresentable: 'any' }) as JsonSchema,
    [definition],
  )
  const props = Object.entries(schema.properties ?? {})
  return (
    <div className="text-xs">
      {props.length === 0 ? (
        <p className="text-pg-ink-3">It takes no props.</p>
      ) : (
        <table className="w-full border-collapse text-left">
          <tbody>
            {props.map(([name, prop]) => (
              <tr key={name} className="border-t border-pg-line align-top">
                <td className="w-36 py-1.5 pr-4 font-pg-mono text-pg-ink">{name}</td>
                <td className="py-1.5 pr-4 font-pg-mono text-2xs break-words text-pg-ink-2">
                  {typeText(prop)}
                </td>
                <td className="w-32 py-1.5 text-2xs text-pg-ink-3">
                  {[
                    schema.required?.includes(name) ? 'required' : null,
                    definition.bind?.includes(name) ? 'takes $data' : null,
                  ]
                    .filter(Boolean)
                    .join(', ')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

export function JsonDetail({ value, className }: { value: unknown; className?: string }) {
  const json = React.useMemo(() => JSON.stringify(value, null, 2), [value])
  return <CodeDetail text={json} className={className} />
}

/** Text to read and copy: JSON, Markdown. */
function CodeDetail({ text, className }: { text: string; className?: string }) {
  const { copy, isCopied } = useCopy()
  return (
    <div className={cn('relative', className)}>
      <Button variant="field" size="sm" onClick={() => copy(text)} className="absolute top-2 right-2 z-10">
        {isCopied ? <Check size={12} weight="bold" /> : <Copy size={12} />}
        {isCopied ? 'Copied' : 'Copy'}
      </Button>
      <pre className="td-card td-panel pg-scroll max-h-96 overflow-auto! p-4 font-pg-mono text-2xs leading-relaxed whitespace-pre-wrap text-pg-ink-2">
        {text}
      </pre>
    </div>
  )
}

/** What a component is and how a model writes it, over the page. */
function DetailDialog({ type, onClose }: { type: CatalogType | null; onClose: () => void }) {
  const [detail, setDetail] = React.useState<Detail>(Detail.Props)
  return (
    <Dialog open={type !== null} onOpenChange={(open) => !open && onClose()}>
      {type && (
        <DialogContent className="max-w-3xl!">
          <DialogHeader>
            <DialogTitle className="font-pg-mono!">{type}</DialogTitle>
            <DialogDescription className="max-w-prose">
              {(genUiCatalog.components[type] as { description: string }).description}
            </DialogDescription>
          </DialogHeader>
          <Tabs value={detail} onValueChange={(next) => setDetail(next as Detail)}>
            <TabsList>
              <TabsTrigger value={Detail.Props}>Props</TabsTrigger>
              <TabsTrigger value={Detail.Json}>JSON</TabsTrigger>
              <TabsTrigger value={Detail.Markdown}>Markdown</TabsTrigger>
            </TabsList>
          </Tabs>
          {detail === Detail.Props && <PropsDetail type={type} />}
          {detail === Detail.Json && <JsonDetail value={GENUI_EXAMPLES[type].example} />}
          {detail === Detail.Markdown && (
            // How it reads as text: for a model's context, search, or a client without UI.
            <CodeDetail text={markdown.tree(GENUI_EXAMPLES[type].example as never, genUiCatalog)} />
          )}
        </DialogContent>
      )}
    </Dialog>
  )
}

/* ── The gallery: tiles in columns, each as tall as what it holds ── */

/**
 * Components that need the gallery's whole width: a table, a calendar, an
 * app's frame. They stand under the columns.
 */
const WIDE: ReadonlySet<string> = new Set([
  'Levels',
  'Grid',
  'Split',
  'Tabs',
  'Tab',
  'Metric',
  'DataTable',
  'Chart',
  'Calendar',
  'Flow',
  'Shell',
  'TabStrip',
  'TabPeek',
  'FilterBar',
  'DataGrid',
])

const COLUMN_MIN = 340
const COLUMN_GAP = 14

/** How many columns of at least `min` pixels fit in an element, as it resizes. */
function useColumnCount(ref: React.RefObject<HTMLElement | null>, min: number): number {
  const [count, setCount] = React.useState(1)
  React.useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => {
      const fit = Math.floor((entry.contentRect.width + COLUMN_GAP) / (min + COLUMN_GAP))
      setCount(Math.max(1, fit))
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref, min])
  return count
}

/**
 * How tall each tile last stood, kept between visits. Columns are dealt from
 * it, so they come out near the same length; a tile never seen counts as
 * `UNSEEN`. Heights shift with the theme, but as weights they hold.
 */
const HEIGHTS_KEY = 'pg.tileHeights'
const UNSEEN = 240
const heights: Map<string, number> = (() => {
  try {
    return new Map(Object.entries(JSON.parse(window.localStorage.getItem(HEIGHTS_KEY) ?? '{}')))
  } catch {
    return new Map()
  }
})()
function saveHeights() {
  try {
    window.localStorage.setItem(HEIGHTS_KEY, JSON.stringify(Object.fromEntries(heights)))
  } catch {
    // Not remembered: the next visit deals by turn.
  }
}

/** Each tile to the shortest column so far: reading order, even lengths. */
function deal(keys: readonly string[], count: number): string[][] {
  const columns = Array.from({ length: count }, () => ({ keys: [] as string[], height: 0 }))
  for (const key of keys) {
    const shortest = columns.reduce((a, b) => (b.height < a.height ? b : a))
    shortest.keys.push(key)
    shortest.height += heights.get(key) ?? UNSEEN
  }
  return columns.map((column) => column.keys)
}

/**
 * Tiles in columns, each as tall as what it holds. A column is its own
 * stack, so a tile that grows (it mounts, it replays) moves only what is
 * under it, where CSS columns would rebalance the whole page. The deal is
 * made once per set of tiles and column count: measuring never moves a tile.
 */
function Masonry<T>({
  items,
  min,
  itemKey,
  children,
}: {
  items: readonly T[]
  min: number
  itemKey: (item: T) => string
  children: (item: T) => React.ReactNode
}) {
  const ref = React.useRef<HTMLDivElement>(null)
  const count = Math.min(useColumnCount(ref, min), Math.max(1, items.length))
  const keys = items.map(itemKey).join('\n')
  const columns = React.useMemo(() => deal(keys.split('\n'), count), [keys, count])
  const byKey = new Map(items.map((item) => [itemKey(item), item]))

  React.useEffect(() => {
    const el = ref.current
    if (!el) return
    // A tile still waiting to mount has only its placeholder's height.
    const observer = new ResizeObserver((entries) => {
      for (const { target, contentRect } of entries) {
        const key = (target as HTMLElement).dataset.tile
        if (key && target.childElementCount > 0) heights.set(key, Math.round(contentRect.height))
      }
    })
    for (const tile of el.querySelectorAll('[data-tile]')) observer.observe(tile)
    return () => {
      observer.disconnect()
      saveHeights()
    }
  }, [columns])

  return (
    <div ref={ref} className="flex items-start" style={{ gap: COLUMN_GAP }}>
      {columns.map((column, i) => (
        <div key={i} className="flex min-w-0 flex-1 flex-col" style={{ gap: COLUMN_GAP }}>
          {column.map((key) => {
            const item = byKey.get(key)
            return item === undefined ? null : (
              <div key={key} data-tile={key}>
                {children(item)}
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}

const INDEX_KEY = 'pg.index'

function savedIndexOpen(): boolean {
  try {
    return window.localStorage.getItem(INDEX_KEY) === 'open'
  } catch {
    return false
  }
}

export function ComponentList({
  mode,
  width,
  scope = 'genui',
}: {
  mode: PreviewMode
  width: number | null
  scope?: ComponentScope
}) {
  const [query, setQuery] = React.useState('')
  const [indexOpen, setIndexOpen] = React.useState(savedIndexOpen)
  const [detail, setDetail] = React.useState<CatalogType | null>(null)
  const needle = query.trim().toLowerCase()
  const entries = ENTRIES[scope]
  const groups = GROUPS.filter((group) => entries.some((e) => e.group === group))
  const shown = needle ? entries.filter((e) => e.name.toLowerCase().includes(needle)) : entries
  const narrow = shown.filter((e) => !WIDE.has(e.name))
  const wide = shown.filter((e) => WIDE.has(e.name))
  // Side by side, a tile holds two surfaces, so it takes twice the room.
  const columnMin = mode === 'split' ? COLUMN_MIN * 2 : COLUMN_MIN

  const toggleIndex = () => {
    const next = !indexOpen
    setIndexOpen(next)
    try {
      window.localStorage.setItem(INDEX_KEY, next ? 'open' : 'closed')
    } catch {
      // Not remembered; still applied.
    }
  }

  const tile = (entry: Entry) => (
    <LazyMount id={entryId(entry)}>
      {entry.specimen ? (
        <SpecimenArticle name={entry.name} mode={mode} />
      ) : (
        <CatalogArticle type={entry.name as CatalogType} mode={mode} onDetail={setDetail} />
      )}
    </LazyMount>
  )

  return (
    <div className="pg-gallery flex min-h-full gap-3 p-4">
      {/* The specimens draw widgets directly, outside any GenUiView. */}
      <ViewComponentStyles />
      {/* The index waits behind its button, which keeps its place as it opens. */}
      <aside className="sticky top-4 z-10 shrink-0 self-start">
        <Button
          size="icon"
          aria-label={indexOpen ? 'Hide the index' : 'Show the index'}
          title={indexOpen ? 'Hide the index' : 'Show the index'}
          aria-expanded={indexOpen}
          aria-controls="pg-index"
          onClick={toggleIndex}
        >
          <SidebarSimple size={15} weight={indexOpen ? 'fill' : 'regular'} />
        </Button>
        <div
          id="pg-index"
          inert={!indexOpen}
          className={cn('pg-index', indexOpen && 'pg-index-open')}
        >
          <nav
            aria-label="Components"
            className="pg-scroll max-h-[calc(100svh-11rem)] w-40 overflow-y-auto pt-3"
          >
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter"
              aria-label="Filter components"
              className="mb-4"
            />
            {groups.map((group) => {
              const entries = shown.filter((e) => e.group === group)
              if (entries.length === 0) return null
              return (
                <div key={group} className="mb-4">
                  <div className="mb-1 px-1.5 text-2xs font-medium text-pg-ink-3">{group}</div>
                  <ul>
                    {entries.map((entry) => (
                      <li key={entryId(entry)}>
                        <a
                          href={`#${entryId(entry)}`}
                          onClick={(e) => {
                            e.preventDefault()
                            document.getElementById(entryId(entry))?.scrollIntoView({ block: 'start' })
                          }}
                          className="block truncate rounded px-1.5 py-0.5 text-xs text-pg-ink-2 hover:bg-pg-hover hover:text-pg-ink"
                        >
                          {entry.name}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )
            })}
          </nav>
        </div>
      </aside>

      <div
        className="mx-auto flex min-w-0 flex-1 flex-col"
        style={{ maxWidth: width ?? 1680, gap: COLUMN_GAP }}
      >
        {shown.length === 0 && (
          <p className="text-sm text-pg-ink-2">No component matches “{query}”.</p>
        )}
        {narrow.length > 0 && (
          <Masonry items={narrow} min={columnMin} itemKey={entryId}>
            {tile}
          </Masonry>
        )}
        {wide.map((entry) => (
          <React.Fragment key={entryId(entry)}>{tile(entry)}</React.Fragment>
        ))}
      </div>
      <DetailDialog type={detail} onClose={() => setDetail(null)} />
    </div>
  )
}
