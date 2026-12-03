import * as React from 'react'
import { WarningCircle } from '@/components/icons'
import {
  type FoundBinding,
  type TreeNode,
  useTree,
} from '@intentface/ui/generative'
import { type GenUiCatalog, genUiCatalog } from '@shared/lib/genui/catalog'
import { cn } from '@/lib/utils'
import { RENDERERS, type RendererProps } from './components'
import { ghostProps, rememberedCount, rememberShape } from './ghost'
import { Ghost } from './ghost-bars'
import { ViewComponentStyles } from './view-component-styles'

type Node = TreeNode<GenUiCatalog>

/** What a node that can't draw yet shows in its place. */
const Pending = {
  /** Its data is loading: a skeleton holds its place. */
  Skeleton: 'skeleton',
  /** Everything is in and it still can't draw: say so. */
  Notice: 'notice',
  /**
   * The spec is still being written: a skeleton in the place of each node,
   * and of each child a container has named but not yet written, so the
   * layout stands before its content arrives.
   */
  Stream: 'stream',
  /** The spec is finished or cut off: nothing, where a node can't draw. */
  Nothing: 'nothing',
} as const
type Pending = (typeof Pending)[keyof typeof Pending]

const PendingContext = React.createContext<Pending>(Pending.Skeleton)
const defaultNodeError = (error: unknown) => console.error(error)
/** Where a node that failed to draw is reported. */
const ErrorContext = React.createContext<
  (error: unknown, info: React.ErrorInfo) => void
>(defaultNodeError)
/** The view's `memoryKey`: what its remembered sizes are filed under. */
const MemoryContext = React.createContext<string | undefined>(undefined)
/**
 * What this render of the spec knows beyond the nodes: the children each
 * element names (written or not), the element still being written, and a
 * signature per node. One stable object, refreshed each render, so reading
 * it does not re-render every node the way a changing context value would.
 */
interface TreeState {
  declared: ReadonlyMap<string, readonly string[]>
  writing: string | undefined
  signatures: ReadonlyMap<string, string>
}
const TreeStateContext = React.createContext<{ current: TreeState }>({
  current: { declared: new Map(), writing: undefined, signatures: new Map() },
})
/** The view has streamed: nodes sit in slots that reveal what lands in them. */
const LiveContext = React.createContext(false)

interface GenUiViewProps {
  /** The view tree (a tool call's input), parsed. A partial one draws what it can. */
  spec: unknown
  /**
   * The values of the steps the spec binds, by step name. `undefined` while
   * they load; a view with no data block passes `{}`.
   */
  data: Record<string, unknown> | undefined
  /**
   * Newer data is on its way: a node whose data isn't in `data` yet waits
   * (skeleton) rather than reporting it missing.
   */
  loading?: boolean
  /**
   * The spec is a tool call's input (a chat answer), not a file. Such a spec
   * can be unfinished, mid-stream or cut off by Stop, so a node that can't
   * draw shows nothing instead of a skeleton or a notice: a half-written
   * element would otherwise flash a placeholder for every element. `true`
   * while the input is still arriving, which also lets each node animate in
   * as it lands; a finished or reloaded answer passes `false` and draws still.
   */
  streaming?: boolean
  /**
   * Draw in the theme of an enclosing ThemeScope (or any ancestor that sets
   * the `--td-*` tokens). Without it the view carries the built-in default
   * theme (`.genui-scope`), light or dark under a `.dark` ancestor.
   */
  inheritTheme?: boolean
  /**
   * What stays the same each time this view is opened (a file's id). With
   * one, the view remembers how many rows each list held and waits at that
   * size the next time. Without one, a waiting component is a typical size.
   */
  memoryKey?: string
  /**
   * Called once per distinct failure when a node's component throws. The
   * node shows a notice in its place either way; this is where a host sends
   * it to its error tracker. Defaults to `console.error`.
   */
  onNodeError?: (error: unknown, info: React.ErrorInfo) => void
  className?: string
}

/**
 * Renders a generative UI view: the spec read against the catalog, each bound
 * prop filled from `data`. Nodes whose data is still loading show a skeleton;
 * a node that cannot draw once data is in (bad props, a binding with no data)
 * shows a small notice in place, so one broken element never blanks the view.
 * The issues themselves are the host's to list.
 */
export function GenUiView({
  spec,
  data,
  loading = false,
  streaming,
  inheritTheme,
  memoryKey,
  onNodeError = defaultNodeError,
  className,
}: GenUiViewProps) {
  const resolve = React.useCallback(
    (binding: FoundBinding) => data?.[binding.$data],
    [data],
  )
  const { root } = useTree(spec, genUiCatalog, {
    resolve,
    streaming: streaming === true,
  })
  // Once live, live for the life of this mount: dropping the attribute the
  // moment the stream ends would cut the last nodes' arrival short.
  const [live, setLive] = React.useState(streaming === true)
  if (streaming && !live) setLive(true)
  const pending =
    streaming === true
      ? Pending.Stream
      : streaming === false
        ? Pending.Nothing
        : data !== undefined && !loading
          ? Pending.Notice
          : Pending.Skeleton
  const declared = React.useMemo(() => declaredChildren(spec), [spec])
  // While streaming, the last element in the spec is the one being written:
  // it waits in its skeleton until the next one starts, so it lands whole
  // instead of reflowing on every character.
  const writing = pending === Pending.Stream ? lastElement(spec) : undefined
  // Only a live view is redrawn many times a second; a still one redraws
  // every node on each new spec, which is also what retries a failed one.
  const signatures = React.useMemo(
    () => (root && live ? signaturesOf(root, declared, writing) : new Map<string, string>()),
    [root, live, declared, writing],
  )
  const state = React.useRef<TreeState>({ declared, writing, signatures })
  state.current = { declared, writing, signatures }

  return (
    <div
      className={cn('genui-root', !inheritTheme && 'genui-scope', className)}
      data-live={live ? '' : undefined}
      aria-busy={pending === Pending.Skeleton || undefined}
    >
      <ViewComponentStyles />
      <ErrorContext.Provider value={onNodeError}>
      <MemoryContext.Provider value={memoryKey}>
      <TreeStateContext.Provider value={state}>
      <LiveContext.Provider value={live}>
        <PendingContext.Provider value={pending}>
          {root ? (
            live ? (
              <Slot id={root.id} type={root.type} ready={landed(root, writing)}>
                <GenUiNode node={root} signature={signatures.get(root.id)} />
              </Slot>
            ) : (
              <GenUiNode node={root} signature={signatures.get(root.id)} />
            )
          ) : pending === Pending.Stream ? (
            <Placeholder id="" />
          ) : null}
        </PendingContext.Provider>
      </LiveContext.Provider>
      </TreeStateContext.Provider>
      </MemoryContext.Provider>
      </ErrorContext.Provider>
    </div>
  )
}

/**
 * One node: its component once ready, else a skeleton or a notice.
 *
 * A node that waited behind a skeleton arrives: it fades in when its data
 * lands, in the place its skeleton held, without moving. That is the data
 * answering, not the view opening; a node that could draw at once draws still.
 */
/**
 * A node redraws only when its signature changes: its own props, or anything
 * in the subtree under it. A stream rewrites the spec many times a second,
 * and each read builds new node objects, so without this every component of
 * the view would redraw on every chunk, not just the part being written.
 */
const GenUiNode = React.memo(
  GenUiNodeDrawn,
  (before, after) => before.signature !== undefined && before.signature === after.signature,
)

function GenUiNodeDrawn({ node }: { node: Node; signature: string | undefined }) {
  const pending = React.useContext(PendingContext)
  const memory = React.useContext(MemoryContext)
  const onError = React.useContext(ErrorContext)
  const waiting = node.status === 'pending' && pending === Pending.Skeleton
  // Remembered for the life of the node: once it has waited, it arrives.
  const [waited, setWaited] = React.useState(waiting)
  if (waiting && !waited) setWaited(true)

  const live = React.useContext(LiveContext)
  const tree = React.useContext(TreeStateContext).current
  const Renderer = RENDERERS[node.type] as React.ComponentType<RendererProps>
  const children = live
    ? slotted(node, tree, pending === Pending.Stream)
    : node.children.map((child) => (
        <GenUiNode key={child.id} node={child} signature={tree.signatures.get(child.id)} />
      ))

  if (pending === Pending.Stream && !landed(node, tree.writing)) {
    return (
      <Placeholder
        id={node.id}
        type={node.type}
        props={node.props as Record<string, unknown>}
      />
    )
  }
  if (node.status === 'pending') {
    if (pending === Pending.Nothing) return null
    if (pending === Pending.Notice) {
      return <NodeNotice text={`${node.type} can't be shown.`} />
    }
    // The component itself, drawn with stand-in data and masked, so the
    // placeholder is exactly the size of what is coming. Where nothing can
    // stand in for a binding, a drawn placeholder in its rough shape.
    const drawn = ghostProps(node.type, node.props, (prop, fallback) =>
      rememberedCount(memory, node.id, prop, fallback),
    )
    const placeholder = <NodeSkeleton type={node.type} />
    return drawn ? (
      <GhostBoundary fallback={placeholder}>
        <Ghost>
          <Renderer
            node={
              {
                ...node,
                status: 'ready',
                props: drawn,
              } as unknown as RendererProps['node']
            }
          >
            {children}
          </Renderer>
        </Ghost>
      </GhostBoundary>
    ) : (
      placeholder
    )
  }

  rememberShape(memory, node.id, node.props)
  const drawn = (
    <NodeBoundary node={node} onError={onError}>
      <Renderer node={node}>{children}</Renderer>
    </NodeBoundary>
  )
  // A grid, so the component fills the cell its skeleton held (a card in a
  // row of cards keeps the row's height).
  return waited ? <div className="genui-arrive">{drawn}</div> : drawn
}

/* ── Streaming ─────────────────────────────────────────────────────────────
   While a model writes the spec, the layout stands first: a container's
   children each hold a slot from the moment the container names them, with a
   skeleton in it, at the height that slot had the last time if it had one.
   Once a child's kind is known its skeleton takes that kind's shape, at the
   size its props so far predict (as many rows as are written) or the size
   the last one of its kind landed at. A container draws at once, so its own
   layout stands too. As a node lands, its slot cross-fades the skeleton for
   the content and eases its height from one to the other. Every change of a
   slot's size is eased, so nothing below it jumps. */

/** How long a slot takes to change height, and how: quick out, long settle. */
const RESIZE = { duration: 280, easing: 'cubic-bezier(0.2, 0, 0, 1)' } as const
const RESIZE_ID = 'genui-resize'

/** How long the skeleton takes to leave from over what landed. */
const LEAVE_MS = 250

/** Each slot's last height, by view and element, for the next time it waits. */
const heights = new Map<string, number>()
const heightKey = (memory: string | undefined, id: string) => `${memory ?? ''}\u0000${id}`
/**
 * The height the last component of each kind landed at. A view's metrics,
 * charts and sparks are all one size, so after the first, the rest wait at
 * exactly the size they will be.
 */
const kindHeights = new Map<string, number>()

const isContainer = (type: Node['type']) =>
  (genUiCatalog.components[type] as { container?: boolean }).container === true

/**
 * Whether a node of a stream has landed: drawn as itself, not as a skeleton.
 * The element still being written waits, so it lands whole instead of
 * reflowing on every character; a container does not, since what it holds is
 * its children's slots, and the layout should stand as early as it can.
 */
function landed(node: Node, writing: string | undefined) {
  return node.status === 'ready' && (node.id !== writing || isContainer(node.type))
}

/**
 * Starts a skeleton's breathing from the document's clock instead of its own
 * mount, so every skeleton on the page breathes together. Out of step, a
 * page of them shimmers.
 */
function breatheTogether(element: HTMLElement | null) {
  if (!element || typeof element.getAnimations !== 'function') return
  for (const animation of element.getAnimations()) animation.startTime = 0
}

function reducedMotion() {
  return typeof window === 'undefined' || typeof window.matchMedia !== 'function'
    ? true
    : window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** The id of the last element in the spec as written so far. */
function lastElement(spec: unknown): string | undefined {
  const elements =
    spec && typeof spec === 'object' ? (spec as { elements?: unknown }).elements : undefined
  if (!elements || typeof elements !== 'object') return undefined
  const ids = Object.keys(elements)
  return ids[ids.length - 1]
}

/** FNV-1a: a short, stable fingerprint of a string. */
function fingerprint(text: string) {
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(36)
}

/**
 * A signature per node, from its type, status, props, the children it names,
 * whether it is the one being written, and its children's signatures: equal
 * signatures draw the same subtree.
 */
function signaturesOf(
  root: Node,
  declared: ReadonlyMap<string, readonly string[]>,
  writing: string | undefined,
) {
  const signatures = new Map<string, string>()
  const visit = (node: Node): string => {
    const kids = node.children.map(visit).join(',')
    let props = ''
    try {
      props = JSON.stringify(node.props) ?? ''
    } catch {
      props = String(Math.random())
    }
    const signature = fingerprint(
      `${node.type}|${node.status}|${node.id === writing ? 'w' : ''}|${props}|${declared.get(node.id)?.join(',') ?? ''}|${kids}`,
    )
    signatures.set(node.id, signature)
    return signature
  }
  visit(root)
  return signatures
}

/** The children each element names, from the spec as written so far. */
function declaredChildren(spec: unknown): ReadonlyMap<string, readonly string[]> {
  const map = new Map<string, readonly string[]>()
  const elements =
    spec && typeof spec === 'object' ? (spec as { elements?: unknown }).elements : undefined
  if (!elements || typeof elements !== 'object') return map
  for (const [id, element] of Object.entries(elements as Record<string, unknown>)) {
    const children = (element as { children?: unknown } | null)?.children
    if (!Array.isArray(children)) continue
    map.set(
      id,
      [...new Set(children.filter((child): child is string => typeof child === 'string'))],
    )
  }
  return map
}

/**
 * A node's children, each in its slot: those written, and while streaming a
 * placeholder for each it names that is not written yet. Tabs list only the
 * tabs that exist: a tab without its label is not a tab yet.
 */
function slotted(node: Node, tree: TreeState, streaming: boolean) {
  const declared = streaming ? tree.declared.get(node.id) : undefined
  const written = new Map(node.children.map((child) => [child.id, child]))
  const ids =
    declared && node.type !== 'Tabs'
      ? [...declared, ...node.children.map((child) => child.id).filter((id) => !declared.includes(id))]
      : node.children.map((child) => child.id)
  return ids.map((id) => {
    const child = written.get(id)
    return (
      <Slot
        key={id}
        id={id}
        type={child?.type}
        ready={child !== undefined && landed(child, tree.writing)}
      >
        {child ? (
          <GenUiNode node={child} signature={tree.signatures.get(id)} />
        ) : (
          <Placeholder id={id} />
        )}
      </Slot>
    )
  })
}

/**
 * Where a node will be: a skeleton in the shape of its kind once that is
 * known, at the height this slot had last time, else the height the last of
 * its kind landed at, else what its props so far predict.
 */
function Placeholder({
  id,
  type,
  props,
}: {
  id: string
  type?: Node['type']
  props?: Record<string, unknown>
}) {
  const memory = React.useContext(MemoryContext)
  const remembered = heights.get(heightKey(memory, id))
  // A hidden slot (an inactive tab) measured nothing: no guide to its size.
  const height =
    remembered !== undefined && remembered >= 8
      ? remembered
      : type && !SIZED_BY_PROPS.has(type)
        ? kindHeights.get(type)
        : undefined
  if (!type) {
    return (
      <div
        ref={breatheTogether}
        className="td-wait"
        data-shape="block"
        style={height === undefined ? undefined : { height }}
        aria-hidden="true"
      />
    )
  }
  return <NodeSkeleton type={type} props={props} height={height} />
}

/**
 * Holds one node's place. Whenever what it holds changes kind (an unnamed
 * skeleton, a skeleton in a component's shape, the component), the slot
 * eases from the height it had to the new one. When the component lands, it
 * fades in (CSS, on mount) while a copy of the skeleton it replaces fades
 * out over it, so the slot is never empty in between. The height is the one
 * thing measured, after layout, which is why this is a layout effect.
 */
function Slot({
  id,
  type,
  ready,
  children,
}: {
  id: string
  type: Node['type'] | undefined
  ready: boolean
  children: React.ReactNode
}) {
  const memory = React.useContext(MemoryContext)
  const ref = React.useRef<HTMLDivElement>(null)
  const phase = ready ? 'ready' : (type ?? '')
  const last = React.useRef<{
    phase: string
    height: number
    skeleton: HTMLElement | null
  } | null>(null)

  React.useLayoutEffect(() => {
    const slot = ref.current
    if (!slot) return
    const animated = typeof slot.animate === 'function' && !reducedMotion()
    const before = last.current
    const changed = before !== null && before.phase !== phase
    // A resize still running holds the slot at a height that is not its own.
    const running =
      typeof slot.getAnimations === 'function'
        ? slot.getAnimations().filter((animation) => animation.id === RESIZE_ID)
        : []
    if (changed) for (const animation of running) animation.cancel()
    const settled = changed || running.length === 0
    const height = settled ? slot.getBoundingClientRect().height : (before?.height ?? 0)
    const content = slot.firstElementChild
    last.current = {
      phase,
      height: settled ? height : (before?.height ?? height),
      // Kept while waiting, to fade out over what lands here.
      skeleton:
        !ready && animated && content instanceof HTMLElement
          ? (content.cloneNode(true) as HTMLElement)
          : null,
    }
    if (ready && settled && height >= 8) {
      heights.set(heightKey(memory, id), height)
      if (type) kindHeights.set(type, height)
    }
    if (!changed || !animated) return

    if (ready && before.skeleton) {
      const leaving = before.skeleton
      leaving.classList.add('genui-leave')
      leaving.style.height = `${before.height}px`
      slot.append(leaving)
      window.setTimeout(() => leaving.remove(), LEAVE_MS)
    }
    if (Math.abs(before.height - height) < 1) return
    slot.style.overflow = 'clip'
    const animation = slot.animate(
      [{ height: `${before.height}px` }, { height: `${height}px` }],
      RESIZE,
    )
    animation.id = RESIZE_ID
    animation.onfinish = animation.oncancel = () => {
      slot.style.overflow = ''
    }
  })

  return (
    <div ref={ref} className="genui-slot" data-ready={ready ? '' : undefined}>
      {children}
    </div>
  )
}

/**
 * A ghost is a component drawn with made-up props. If it cannot draw with
 * them, the plain placeholder stands in: a skeleton must never be the thing
 * that breaks.
 */
class GhostBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

/** The shape a kind of component waits in, so the page does not jump when it lands. */
const SKELETON_SHAPE: Partial<Record<Node['type'], string>> = {
  Metric: 'metric',
  DataTable: 'table',
  Calendar: 'table',
  Chart: 'chart',
  Scatter: 'chart',
  Heatmap: 'table',
  Distribution: 'chart',
  Funnel: 'table',
  Treemap: 'chart',
  Flow: 'chart',
  Code: 'lines',
  Delta: 'line',
  Chip: 'line',
  Spark: 'spark',
  List: 'lines',
  KeyValue: 'lines',
  Timeline: 'lines',
  Checklist: 'lines',
  Text: 'line',
  Statement: 'lines',
  Row: 'row',
  Avatar: 'dot',
  AvatarGroup: 'dot',
  Progress: 'line',
}

const CHART_BARS = [45, 70, 55, 85, 60, 95, 75]

/**
 * The kinds whose size follows what they hold. Their skeleton is sized from
 * the props written so far; every other kind is one size wherever it is, so
 * it waits at the size the last one landed at.
 */
const SIZED_BY_PROPS: ReadonlySet<Node['type']> = new Set([
  'DataTable',
  'Calendar',
  'Heatmap',
  'Funnel',
  'Code',
  'List',
  'KeyValue',
  'Timeline',
  'Checklist',
  'Text',
  'Statement',
])

const LINE_WIDTHS = [90, 75, 82, 68, 86, 72]
/** About how many characters of body text fit a line of a view. */
const CHARS_PER_LINE = 80

const lengthOf = (value: unknown) => (Array.isArray(value) ? value.length : 0)
const between = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value))

/**
 * How many rows or lines a skeleton draws: what the props written so far
 * hold, where they hold anything, else a typical few. Never fewer than a
 * couple, so a list whose first row is being written is not one line tall.
 */
function predictedCount(type: Node['type'], props: Record<string, unknown> = {}) {
  switch (type) {
    case 'DataTable': {
      const page = typeof props.pageSize === 'number' ? props.pageSize : 10
      return between(lengthOf(props.rows) || 4, 3, page)
    }
    case 'List':
      return between(lengthOf(props.rows) || lengthOf(props.items) || 3, 2, 12)
    case 'KeyValue':
    case 'Timeline':
    case 'Checklist':
      return between(lengthOf(props.items) || 3, 2, 12)
    case 'Text':
    case 'Statement': {
      const text = typeof props.text === 'string' ? props.text : ''
      return between(Math.ceil(text.length / CHARS_PER_LINE), 1, 8)
    }
    case 'Code': {
      const text = typeof props.text === 'string' ? props.text : ''
      return between(text.split('\n').length, 3, 16)
    }
    default:
      return 3
  }
}

/**
 * A placeholder in the shape of what is coming: a tile for a metric, rows
 * for a table, bars for a chart. Hidden from assistive technology; the view
 * itself says it is busy.
 */
function NodeSkeleton({
  type,
  props,
  height,
}: {
  type: Node['type']
  /** The props written so far, where a stream has any: they size the shape. */
  props?: Record<string, unknown>
  /** A height to wait at, where one is remembered. */
  height?: number
}) {
  const shape = SKELETON_SHAPE[type] ?? 'block'
  const count = predictedCount(type, props)
  return (
    <div
      ref={breatheTogether}
      className="td-wait"
      data-shape={shape}
      style={height === undefined ? undefined : { height }}
      aria-hidden="true"
    >
      {shape === 'metric' && (
        <>
          <i style={{ width: '45%' }} />
          <i data-big style={{ width: '60%' }} />
          <i style={{ width: '30%' }} />
        </>
      )}
      {shape === 'table' &&
        // The header row, then one per row.
        Array.from({ length: count + 1 }, (_, i) => <i key={i} data-row />)}
      {shape === 'chart' &&
        CHART_BARS.map((bar, i) => (
          <i key={i} style={{ height: `${bar}%` }} />
        ))}
      {shape === 'lines' &&
        Array.from({ length: count }, (_, i) => (
          <i key={i} style={{ width: `${LINE_WIDTHS[i % LINE_WIDTHS.length]}%` }} />
        ))}
      {shape === 'line' && <i style={{ width: '70%' }} />}
      {shape === 'row' && (
        <>
          <i data-dot />
          <i style={{ width: '50%' }} />
        </>
      )}
      {shape === 'dot' && <i data-dot />}
    </div>
  )
}

/**
 * A node whose component throws (a chart given rows it can't plot) shows a
 * notice in its place, and only there. `useTree` builds new nodes whenever the
 * spec or the data changes, so a new node is the cue to try again: fixing the
 * JSON redraws it without remounting the view.
 */
class NodeBoundary extends React.Component<
  {
    node: Node
    onError: (error: unknown, info: React.ErrorInfo) => void
    children: React.ReactNode
  },
  { node: Node; failed: boolean }
> {
  state = { node: this.props.node, failed: false }
  /**
   * The failure already reported. Every keystroke in the Source pane
   * and every data arrival retries the node, so a component that fails the
   * same way each time is reported once, not once per retry, until it draws.
   */
  private reported: string | undefined

  static getDerivedStateFromProps(
    props: { node: Node },
    state: { node: Node },
  ) {
    return props.node === state.node
      ? null
      : { node: props.node, failed: false }
  }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo) {
    const failure = error instanceof Error ? error.message : String(error)
    if (this.reported === failure) return
    this.reported = failure
    this.props.onError(error, info)
  }

  componentDidUpdate() {
    if (!this.state.failed) this.reported = undefined
  }

  render() {
    return this.state.failed ? (
      <NodeNotice text={`${this.props.node.type} failed to draw.`} />
    ) : (
      this.props.children
    )
  }
}

function NodeNotice({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-2 rounded-(--td-corner) border border-dashed border-[color-mix(in_srgb,var(--td-text-muted)_40%,transparent)] px-3 py-2 text-(length:--td-small) text-(--td-text-muted)">
      <WarningCircle size={14} />
      {text}
    </div>
  )
}
