import * as React from 'react'
import {
  BracketsCurly,
  Check,
  Copy,
} from '@phosphor-icons/react'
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
} from '@/components/genui/examples'
import { GenUiView } from '@/components/genui/genui-view'
import { Ghost } from '@/components/genui/ghost-bars'
import { arrive } from '@/components/genui/arrive'
import { type GenUiExample } from '@/components/genui/examples'
import { APP_SPECIMENS, AppSpecimenGroup, type SpecimenPart } from '@/components/app/specimens'
import { COMPONENT_PROPS, type ComponentName } from '@/components/component-props'
import { ViewComponentStyles } from '@/components/genui/view-component-styles'
import { useCopy } from '@/hooks/use-copy'
import { Button } from '../ui/controls'
import { jumpTo, LazyMount, type PreviewMode, ScrollRootContext, Surfaces } from './surface'
import { Replay, ReplayButtons, Replayed, TileAction, useReplay } from './app-replay'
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

/**
 * A widget specimen named as a catalog component is that component, composed
 * by hand from its parts (the event `Card`). It is shown in the catalog
 * component's tile, not as a second entry of the same name.
 */
const COMPOSED = new Map(
  APP_SPECIMENS.filter(
    (s) => s.group === AppSpecimenGroup.Widgets && s.name in GENUI_EXAMPLES,
  ).map((s) => [s.name, s.render]),
)
const isComposed = (s: { name: string; group: string }) =>
  s.group === AppSpecimenGroup.Widgets && COMPOSED.has(s.name)

const ENTRIES: Record<ComponentScope, Entry[]> = {
  genui: [
    // A Tab is a page of a Tabs, carrying its label: it is shown, and its
    // props told, in the Tabs tile, not as a second tile of the same tabs.
    ...GENUI_EXAMPLE_ORDER.filter((name) => name !== 'Tab').map((name) => ({
      name,
      group: GENUI_EXAMPLES[name].group,
      specimen: false,
    })),
    ...SPECIMENS.filter((s) => !isAppGroup(s.group) && !isComposed(s)).map((s) => ({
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

/* ── Replay: the three ways a component comes in ────────────────────────
   Being written (a model streams its JSON: it is drawn part drawn and fills
   in), waiting for its data (it stands, its bound props as skeletons, until
   the data lands and arrives), and its content arriving (numbers count up,
   text comes in). Each tile replays any of them. */

/**
 * A replay writes at a model's pace (about 100 tokens a second) and takes at
 * least this long, so each element is seen being written, the smallest
 * included, before it lands.
 */
const REPLAY_PACE = { charsPerSecond: 400, minMs: 1600 }
/** How long a data replay waits before its data lands. */
const DATA_WAIT_MS = 1400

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

/** Plays content arriving as its element mounts (a stable ref). */
const arriveOnMount = (element: HTMLElement | null) => {
  if (element) arrive(element)
}

/** After a replayed stream, the next composed part starts this long after the last. */
const PART_STEP_MS = 360
/** And stands as its skeleton this long before it fills in. */
const PART_FILL_MS = 520
const PART_TICK_MS = 40

/**
 * The widgets composed from a catalog component, coming in after its stream
 * as if written next: one part at a time, each standing as its skeleton at
 * once and then filling in. A part not reached yet takes no place, so the
 * column grows at its foot.
 */
function PartsInTurn({ render }: { render: (each: SpecimenPart) => React.ReactNode }) {
  const [elapsed, setElapsed] = React.useState(0)
  const parts = React.useRef(0)
  const end = () => (parts.current - 1) * PART_STEP_MS + PART_FILL_MS
  React.useEffect(() => {
    const started = performance.now()
    const timer = window.setInterval(() => {
      const now = performance.now() - started
      setElapsed(now)
      if (now >= end()) window.clearInterval(timer)
    }, PART_TICK_MS)
    return () => window.clearInterval(timer)
  }, [])
  parts.current = 0
  return render((part, i) => {
    parts.current = Math.max(parts.current, i + 1)
    const from = i * PART_STEP_MS
    if (elapsed < from) return null
    if (elapsed < from + PART_FILL_MS) return <Ghost whole>{part}</Ghost>
    return (
      <div ref={arriveOnMount} className="grid min-w-0">
        {part}
      </div>
    )
  })
}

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
  const composed = COMPOSED.get(type)
  const stream = useStreamedSpec(example, REPLAY_PACE)
  const bound = React.useMemo(() => asBound(example), [example])
  const binds = Object.keys(bound.data).length > 0
  const [replay, setReplay] = React.useState<{ kind: Replay; run: number }>({
    kind: Replay.Still,
    run: 0,
  })
  const [loaded, setLoaded] = React.useState(true)
  const timer = React.useRef<number | undefined>(undefined)
  React.useEffect(() => () => window.clearTimeout(timer.current), [])
  const start = (kind: Replay) => {
    window.clearTimeout(timer.current)
    setReplay((last) => ({ kind, run: last.run + 1 }))
    setLoaded(kind !== Replay.Data)
    if (kind === Replay.Written) stream.play()
    if (kind === Replay.Data) {
      timer.current = window.setTimeout(() => setLoaded(true), DATA_WAIT_MS)
    }
  }
  /** Made up throughout while the data it is composed with is not in yet. */
  const waiting = replay.kind === Replay.Data && !loaded

  const view = () => {
    switch (replay.kind) {
      case Replay.Written:
        return (
          <GenUiView
            key={stream.key}
            spec={stream.spec}
            data={NO_DATA}
            streaming={stream.streaming || undefined}
            inheritTheme
          />
        )
      case Replay.Data:
        return (
          <GenUiView
            key={`data-${replay.run}`}
            spec={bound.spec}
            data={loaded ? bound.data : undefined}
            inheritTheme
          />
        )
      case Replay.Enter:
        return (
          <GenUiView key={`enter-${replay.run}`} spec={example} data={NO_DATA} enter inheritTheme />
        )
      default:
        return <GenUiView spec={example} data={NO_DATA} inheritTheme />
    }
  }

  return (
    <Tile
      name={type}
      mode={mode}
      stage={stream.stage}
      actions={
        <>
          <ReplayButtons onReplay={start} waits={binds} className={TILE_ACTION} />
          <TileAction label="Props, JSON and Markdown" className={TILE_ACTION} onClick={() => onDetail(type)}>
            <BracketsCurly size={13} />
          </TileAction>
        </>
      }
    >
      {composed
        ? () => (
            <div className="flex flex-col gap-6">
              {view()}
              {/* The widgets composed from it come in with it. Being written,
                  they come after the stream, one part at a time (the stage
                  holds their room meanwhile); waiting for data, they stand as
                  their skeleton; then their content arrives. */}
              {replay.kind === Replay.Written ? (
                stream.streaming ? null : (
                  <PartsInTurn key={`parts-${replay.run}`} render={composed} />
                )
              ) : waiting ? (
                <Ghost whole>{composed()}</Ghost>
              ) : replay.kind === Replay.Still ? (
                composed()
              ) : (
                <div key={`composed-${replay.kind}-${replay.run}`} ref={arriveOnMount} className="grid min-w-0">
                  {composed()}
                </div>
              )}
            </div>
          )
        : view}
    </Tile>
  )
}

/**
 * A widget outside the catalog. What comes in is its data, not a view a
 * model wrote, so its replays stand it as its skeleton and resolve it
 * (preview/app-replay.tsx); where it is drawn from data, the data shows.
 */
function SpecimenArticle({ name, mode }: { name: string; mode: PreviewMode }) {
  const specimen = SPECIMENS.find((s) => s.name === name)
  const data = specimen && 'data' in specimen ? specimen.data : undefined
  const components = specimen?.components ?? NO_COMPONENTS
  const replay = useReplay(data)
  const [showDetail, setShowDetail] = React.useState(false)
  if (!specimen) return null
  const detail =
    components.length > 0
      ? data === undefined
        ? 'Props'
        : 'Props and data'
      : data === undefined
        ? null
        : 'The data it is drawn from'
  return (
    <>
      <Tile
        name={name}
        mode={mode}
        actions={
          <>
            <ReplayButtons onReplay={replay.start} className={TILE_ACTION} />
            {detail && (
              <TileAction label={detail} className={TILE_ACTION} onClick={() => setShowDetail(true)}>
                <BracketsCurly size={13} />
              </TileAction>
            )}
          </>
        }
      >
        {() => <Replayed state={replay.state}>{specimen.render}</Replayed>}
      </Tile>
      {detail && (
        <SpecimenDialog
          title={name}
          components={components}
          data={data}
          open={showDetail}
          onClose={() => setShowDetail(false)}
        />
      )}
    </>
  )
}

const NO_COMPONENTS: readonly ComponentName[] = []

/**
 * What a widget takes and what it is drawn from, over the page: the props of
 * each widget the specimen draws, read from their types, and its data.
 */
function SpecimenDialog({
  title,
  components,
  data,
  open,
  onClose,
}: {
  title: string
  components: readonly ComponentName[]
  data: unknown
  open: boolean
  onClose: () => void
}) {
  const [detail, setDetail] = React.useState<Detail>(Detail.Props)
  const both = components.length > 0 && data !== undefined
  const shown = components.length === 0 ? Detail.Json : both ? detail : Detail.Props
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      {open && (
        <DialogContent className="max-w-3xl!">
          <DialogHeader>
            <DialogTitle className="font-pg-mono!">{title}</DialogTitle>
            <DialogDescription className="max-w-prose">
              {components.length === 1
                ? (COMPONENT_PROPS[components[0]].doc ?? 'What it takes.')
                : components.length > 1
                  ? 'The widgets it is made of, and what each takes.'
                  : 'The data it is drawn from, as an app would hand it over.'}
            </DialogDescription>
          </DialogHeader>
          {both && (
            <Tabs value={detail} onValueChange={(next) => setDetail(next as Detail)}>
              <TabsList>
                <TabsTrigger value={Detail.Props}>Props</TabsTrigger>
                <TabsTrigger value={Detail.Json}>Data</TabsTrigger>
              </TabsList>
            </Tabs>
          )}
          {shown === Detail.Props ? (
            <div className="pg-scroll flex max-h-[60svh] flex-col gap-6 overflow-y-auto">
              {components.map((component) => (
                <WidgetProps key={component} name={component} titled={components.length > 1} />
              ))}
            </div>
          ) : (
            <JsonDetail value={data} />
          )}
        </DialogContent>
      )}
    </Dialog>
  )
}

/** One widget's props, as its types have them. */
function WidgetProps({ name, titled }: { name: ComponentName; titled: boolean }) {
  const { doc, props, native } = COMPONENT_PROPS[name]
  return (
    <section className="text-xs">
      {titled && (
        <>
          <h4 className="font-pg-mono font-medium text-pg-ink">{name}</h4>
          {doc && <p className="mt-1 mb-2 max-w-prose text-pg-ink-3">{doc}</p>}
        </>
      )}
      {props.length > 0 && (
        <PropsTable
          rows={props.map((prop) => ({
            name: prop.name,
            type: prop.type,
            note: prop.required ? 'required' : undefined,
            doc: prop.doc,
          }))}
        />
      )}
      {native ? (
        <p className="border-t border-pg-line py-1.5 text-2xs text-pg-ink-3">
          {props.length > 0 ? 'And the attributes of its element.' : 'It takes the attributes of its element.'}
        </p>
      ) : props.length === 0 ? (
        <p className="text-pg-ink-3">It takes no props.</p>
      ) : null}
    </section>
  )
}

/** The data a widget or a screen is drawn from, over the page. */
export function DataDialog({
  title,
  data,
  open,
  onClose,
}: {
  title: string
  data: unknown
  open: boolean
  onClose: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      {open && (
        <DialogContent className="max-w-3xl!">
          <DialogHeader>
            <DialogTitle className="font-pg-mono!">{title}</DialogTitle>
            <DialogDescription>The data it is drawn from, as an app would hand it over.</DialogDescription>
          </DialogHeader>
          <JsonDetail value={data} />
        </DialogContent>
      )}
    </Dialog>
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
  stage,
  actions,
  children,
}: {
  name: string
  mode: PreviewMode
  /** Where a replay holds the tile's height (`useStreamedSpec`). */
  stage?: React.RefCallback<HTMLElement>
  actions?: React.ReactNode
  children: (mode: 'light' | 'dark') => React.ReactNode
}) {
  return (
    <article className="pg-tile group/tile relative grid grid-cols-[minmax(0,1fr)]">
      <Surfaces mode={mode} surfaceClassName="flex min-h-36 flex-col justify-center px-10 py-8">
        {(surface) =>
          stage ? (
            // The replay holds this box at the height it had, and what it
            // draws starts at its top: the tile stays centred on the same
            // box, so a view growing in it moves nothing else.
            <div ref={stage} className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start">
              {children(surface)}
            </div>
          ) : (
            children(surface)
          )
        }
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
      {type === 'Tabs' && (
        <p className="mb-2 text-pg-ink-3">
          Its children are each a <code className="font-pg-mono">Tab</code>, one per page: a Tab
          takes <code className="font-pg-mono">label</code>, the text of its button, and holds the
          page as its own children.
        </p>
      )}
      {props.length === 0 ? (
        <p className="text-pg-ink-3">It takes no props.</p>
      ) : (
        <PropsTable
          rows={props.map(([name, prop]) => ({
            name,
            type: typeText(prop),
            note: [
              schema.required?.includes(name) ? 'required' : null,
              definition.bind?.includes(name) ? 'takes $data' : null,
            ]
              .filter(Boolean)
              .join(', '),
          }))}
        />
      )}
    </div>
  )
}

interface PropRow {
  name: string
  type: string
  note?: string
  /** What the prop is for, where its type says. */
  doc?: string
}

function PropsTable({ rows }: { rows: PropRow[] }) {
  return (
    <table className="w-full table-fixed border-collapse text-left text-xs">
      <tbody>
        {rows.map((row) => (
          <tr key={row.name} className="border-t border-pg-line align-top">
            <td className="w-36 py-1.5 pr-4 font-pg-mono break-words text-pg-ink">{row.name}</td>
            <td className="py-1.5 pr-4 font-pg-mono text-2xs break-words text-pg-ink-2">
              {row.type}
              {row.doc && <p className="mt-1 font-pg text-pg-ink-3">{row.doc}</p>}
            </td>
            <td className="w-32 py-1.5 text-2xs text-pg-ink-3">{row.note}</td>
          </tr>
        ))}
      </tbody>
    </table>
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
  'Kanban',
])

const COLUMN_MIN = 340
const COLUMN_GAP = 14

/**
 * How tall each tile last stood, kept between visits: a tile that has not
 * mounted yet holds that much room, so the page barely moves as it does.
 */
const HEIGHTS_KEY = 'pg.tileHeights'
const UNSEEN = 200
const remembered: Map<string, number> = (() => {
  try {
    return new Map(Object.entries(JSON.parse(window.localStorage.getItem(HEIGHTS_KEY) ?? '{}')))
  } catch {
    return new Map()
  }
})()
function saveHeights() {
  try {
    window.localStorage.setItem(HEIGHTS_KEY, JSON.stringify(Object.fromEntries(remembered)))
  } catch {
    // Not remembered: unseen tiles wait at a guess.
  }
}

/**
 * Tiles in columns, each as tall as what it holds, every one placed in the
 * shortest column so far from its measured height. The tiles are siblings in
 * one box and only their position changes, so a tile that grows (it mounts,
 * it replays) never remounts another, and nothing above it moves.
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
  children: (item: T, room: number) => React.ReactNode
}) {
  const ref = React.useRef<HTMLDivElement>(null)
  const [width, setWidth] = React.useState(0)
  const [sizes, setSizes] = React.useState<Record<string, number>>({})

  React.useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    setWidth(el.clientWidth)
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // One observer for every tile; each joins and leaves through its ref.
  const [tiles] = React.useState(
    () =>
      new ResizeObserver((entries) => {
        const seen: Record<string, number> = {}
        for (const entry of entries) {
          const key = (entry.target as HTMLElement).dataset.tile
          if (!key) continue
          seen[key] = Math.round(entry.borderBoxSize[0]?.blockSize ?? entry.contentRect.height)
          // Only a mounted tile's height is worth remembering.
          if (entry.target.querySelector('article')) remembered.set(key, seen[key])
        }
        setSizes((before) =>
          Object.keys(seen).some((key) => before[key] !== seen[key]) ? { ...before, ...seen } : before,
        )
      }),
  )
  React.useEffect(() => () => tiles.disconnect(), [tiles])
  const watch = React.useCallback(
    (el: HTMLDivElement | null) => {
      if (!el) return
      tiles.observe(el)
      return () => tiles.unobserve(el)
    },
    [tiles],
  )

  const count = Math.max(1, Math.min(Math.floor((width + COLUMN_GAP) / (min + COLUMN_GAP)), items.length))
  const columnWidth = (width - COLUMN_GAP * (count - 1)) / count
  const tops = Array.from({ length: count }, () => 0)
  const placed = items.map((item) => {
    const key = itemKey(item)
    const room = remembered.get(key) ?? UNSEEN
    const column = tops.indexOf(Math.min(...tops))
    const top = tops[column]
    tops[column] += (sizes[key] ?? room) + COLUMN_GAP
    return { item, key, room, top, left: column * (columnWidth + COLUMN_GAP) }
  })

  return (
    <div ref={ref} className="relative" style={{ height: Math.max(0, Math.max(...tops) - COLUMN_GAP) }}>
      {width > 0 &&
        placed.map(({ item, key, room, top, left }) => (
          <div
            key={key}
            ref={watch}
            data-tile={key}
            className="absolute top-0 left-0"
            style={{ width: columnWidth, transform: `translate(${left}px, ${top}px)` }}
          >
            {children(item, room)}
          </div>
        ))}
    </div>
  )
}

/**
 * A tile across the gallery's width, its height remembered as the columns'
 * are, so on a later visit it waits at the room it will take.
 */
function WideTile({ id, children }: { id: string; children: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => {
      if (!el.querySelector('article')) return
      remembered.set(id, Math.round(entry.borderBoxSize[0]?.blockSize ?? entry.contentRect.height))
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [id])
  return <div ref={ref}>{children}</div>
}

export function ComponentList({
  mode,
  width,
  scope = 'genui',
  indexOpen,
}: {
  mode: PreviewMode
  width: number | null
  scope?: ComponentScope
  /** The index is open; its button stands in the row above the gallery. */
  indexOpen: boolean
}) {
  const [query, setQuery] = React.useState('')
  const [detail, setDetail] = React.useState<CatalogType | null>(null)
  const scrollRoot = React.useContext(ScrollRootContext)
  // Every tile's height, columns and wide, kept for the next visit.
  React.useEffect(() => saveHeights, [])
  const needle = query.trim().toLowerCase()
  const entries = ENTRIES[scope]
  const groups = GROUPS.filter((group) => entries.some((e) => e.group === group))
  const shown = needle ? entries.filter((e) => e.name.toLowerCase().includes(needle)) : entries
  const narrow = shown.filter((e) => !WIDE.has(e.name))
  const wide = shown.filter((e) => WIDE.has(e.name))
  const columnMin = COLUMN_MIN

  const tile = (entry: Entry, room?: number) => (
    <LazyMount id={entryId(entry)} minHeight={room}>
      {entry.specimen ? (
        <SpecimenArticle name={entry.name} mode={mode} />
      ) : (
        <CatalogArticle type={entry.name as CatalogType} mode={mode} onDetail={setDetail} />
      )}
    </LazyMount>
  )

  return (
    <div className="pg-gallery flex min-h-full p-4">
      {/* The specimens draw widgets directly, outside any GenUiView. */}
      <ViewComponentStyles />
      {/* The index waits behind its button in the row above, and opens sideways. */}
      <aside className="sticky top-4 z-10 shrink-0 self-start">
        <div
          id="pg-index"
          inert={!indexOpen}
          className={cn('pg-index', indexOpen && 'pg-index-open')}
        >
          <nav
            aria-label="Components"
            className="pg-scroll mr-3 max-h-[calc(100svh-9rem)] w-40 overflow-y-auto"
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
                            const target = document.getElementById(entryId(entry))
                            const root = scrollRoot?.current
                            if (target && root) jumpTo(target, root)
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
          <WideTile key={entryId(entry)} id={entryId(entry)}>
            {tile(entry, remembered.get(entryId(entry)))}
          </WideTile>
        ))}
      </div>
      <DetailDialog type={detail} onClose={() => setDetail(null)} />
    </div>
  )
}
