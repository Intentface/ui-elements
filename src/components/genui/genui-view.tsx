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
  // (a container with every child it names) instead of reflowing on every
  // character.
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
          {live && (root || pending === Pending.Stream) ? (
            // One slot from the first frame, so the view's own arrival is
            // eased like any node's.
            <Slot
              id={root?.id ?? ROOT}
              root
              type={root?.type}
              ready={root !== undefined && landed(root, writing)}
            >
              {root ? (
                <GenUiNode node={root} signature={signatures.get(root.id)} />
              ) : (
                <Placeholder id={ROOT} />
              )}
            </Slot>
          ) : root ? (
            <GenUiNode node={root} signature={signatures.get(root.id)} />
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
   While a model writes the spec, each node holds its place before it is
   drawn: a slot with a skeleton in it, from the moment its container lands.
   The skeleton is as near the size of what is coming as is known: the height
   that slot had the last time, else its kind's shape at the size its props
   so far predict or the last one of its kind landed at. An element lands
   whole, when the next one starts: the node blur-fades in over its skeleton,
   in place. Where the two differ in height, the slot eases what follows it
   from one to the other; its own box is never held at a height that is not
   its content's, so nothing is measured mid-move and no size is ever eased
   from nothing. */

/**
 * How what follows a slot moves when the slot changes height: eased at both
 * ends, and longer the further it has to go, so a tall table landing never
 * covers more than a few pixels a frame.
 */
const RESIZE_EASING = 'cubic-bezier(0.4, 0, 0.2, 1)'
/** The same, for a move redirected mid-way: it is already at speed. */
const FOLLOW_EASING = 'cubic-bezier(0.25, 0.5, 0.2, 1)'
const resizeMs = (distance: number) => between(220 + distance * 0.6, 260, 480)
const RESIZE_ID = 'genui-resize'

/** How long the skeleton takes to leave from over what landed. */
const LEAVE_MS = 250

/** What the view's own slot is remembered under before its root is written. */
const ROOT = ''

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
 * The element still being written waits, so it lands whole: a leaf with all
 * its rows, a container with a slot for every child it names. Landing a
 * container on its first child would grow it once per child after.
 */
function landed(node: Node, writing: string | undefined) {
  return node.status === 'ready' && node.id !== writing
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
 * placeholder for each it names that is not written yet. Of the tabs of a
 * Tabs, only the first waits in a placeholder: the rest are out of sight.
 */
function slotted(node: Node, tree: TreeState, streaming: boolean) {
  const declared = streaming ? tree.declared.get(node.id) : undefined
  const written = new Map(node.children.map((child) => [child.id, child]))
  const named = declared
    ? [...declared, ...node.children.map((child) => child.id).filter((id) => !declared.includes(id))]
    : node.children.map((child) => child.id)
  const ids =
    node.type === 'Tabs' && streaming
      ? // Only the first tab shows, so only it holds a place while it waits:
        // any other would stand as a block under the tabs until it landed.
        named.filter((id, i) => {
          const child = written.get(id)
          return i === 0 || (child !== undefined && landed(child, tree.writing))
        })
      : named.filter((id) => node.type !== 'Tabs' || written.has(id))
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
  const height =
    remembered !== undefined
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

/** The slots whose height is remembered, and what each files it under. */
const remembering = new WeakMap<Element, (height: number) => void>()
let sizes: ResizeObserver | undefined

/**
 * Remembers a landed slot's height whenever it changes, so what is kept is
 * the size it settled at, not one it passed through while its children were
 * still arriving.
 */
function remember(slot: Element, record: (height: number) => void) {
  if (typeof ResizeObserver !== 'function') return undefined
  sizes ??= new ResizeObserver((entries) => {
    for (const entry of entries) {
      const height = entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height
      // A hidden slot (an inactive tab) measures nothing: no guide to its size.
      if (height >= 8) remembering.get(entry.target)?.(height)
    }
  })
  remembering.set(slot, record)
  sizes.observe(slot)
  return () => {
    remembering.delete(slot)
    sizes?.unobserve(slot)
  }
}

const pixels = (value: string) => Number.parseFloat(value) || 0

/**
 * Whether what follows a slot can be eased through the slot's bottom margin.
 * Where its parent centres it or sets it at the end, a margin would move the
 * slot itself, so there its size changes at once.
 */
function flowsOn(slot: HTMLElement) {
  const own = getComputedStyle(slot).alignSelf
  const align =
    (own === 'auto' || own === 'normal') && slot.parentElement
      ? getComputedStyle(slot.parentElement).alignItems
      : own
  return !/center|end/.test(align)
}

/**
 * The height of a slot's own content and its bottom margin, as they are with
 * no move running and nothing stretching it. A grid row or a flex row makes
 * a slot as tall as its tallest neighbour, and a move holds its margin off
 * its resting value, which a stretched slot is taller or shorter for. Read
 * as they stand, a neighbour landing would look like this slot's own change.
 * So both are put back for the moment of reading (`!important` outranks a
 * running animation): the margin at the value it had when last seen at rest.
 */
function measure(slot: HTMLElement, moving: boolean, rest = 0) {
  const held = pixels(getComputedStyle(slot).marginBottom)
  const parent = slot.parentElement ? getComputedStyle(slot.parentElement) : undefined
  const stretched =
    parent !== undefined &&
    (parent.display.includes('grid') ||
      (parent.display.includes('flex') && parent.flexDirection.startsWith('row')))
  if (!moving && !stretched) {
    return { height: slot.getBoundingClientRect().height, held, rest: held }
  }
  if (moving) slot.style.setProperty('margin-bottom', `${rest}px`, 'important')
  if (stretched) slot.style.setProperty('align-self', 'start', 'important')
  const height = slot.getBoundingClientRect().height
  slot.style.removeProperty('margin-bottom')
  slot.style.removeProperty('align-self')
  return { height, held, rest: moving ? rest : held }
}

const moves = (slot: HTMLElement) =>
  slot.getAnimations().filter((animation) => animation.id === RESIZE_ID)

/**
 * Eases a change of a slot's height that has already happened. The slot is
 * its new height at once; its bottom margin starts at the difference and
 * goes to nothing, so what follows it moves smoothly, and while it grows its
 * new extent is uncovered at the same pace. A change that arrives mid-move
 * carries on from where the last one had got to.
 */
function ease(
  slot: HTMLElement,
  change: number,
  { height, held, rest }: ReturnType<typeof measure>,
  running: Animation[],
) {
  if (Math.abs(change) < 1) return
  for (const animation of running) animation.cancel()
  const offset = held - rest + change
  if (Math.abs(offset) < 1 || !flowsOn(slot)) return
  // Sides and top are left open, so a card's shadow is not cut.
  const covered = (px: number) => `inset(-100vmax -100vmax ${px}px -100vmax)`
  const hidden = Math.min(-offset, height)
  const animation = slot.animate(
    [
      { marginBottom: `${rest + offset}px`, ...(hidden > 0 && { clipPath: covered(hidden) }) },
      { marginBottom: `${rest}px`, ...(hidden > 0 && { clipPath: covered(0) }) },
    ],
    {
      duration: resizeMs(Math.abs(offset)),
      easing: running.length > 0 ? FOLLOW_EASING : RESIZE_EASING,
    },
  )
  animation.id = RESIZE_ID
}

/**
 * Holds one node's place. It stands at once, at the size of the skeleton in
 * it. Whenever what it holds changes height (the skeleton takes a kind's
 * shape or gains a row, the component lands), what follows it is eased from
 * the old height to the new. When the component lands, it blur-fades in (CSS,
 * on mount) while a copy of the skeleton it replaces fades out over it, so
 * the slot is never empty in between. Once landed, a slot's later changes of
 * size are its children's, and each of them eases its own. The height is the
 * one thing measured, after layout, which is why this is a layout effect.
 */
function Slot({
  id,
  root = false,
  type,
  ready,
  children,
}: {
  id: string
  /** The view's own slot: also remembered for the frames before its root is written. */
  root?: boolean
  type: Node['type'] | undefined
  ready: boolean
  children: React.ReactNode
}) {
  const memory = React.useContext(MemoryContext)
  const ref = React.useRef<HTMLDivElement | null>(null)
  const phase = ready ? 'ready' : (type ?? '')
  const last = React.useRef<{
    phase: string
    /** Its content's own height, and the height it stood at. */
    height: number
    shown: number
    /** Its bottom margin with no move running. */
    rest: number
    skeleton: HTMLElement | null
  } | null>(null)

  const attach = React.useCallback(
    (slot: HTMLDivElement | null) => {
      ref.current = slot
      if (!slot || !ready) return undefined
      return remember(slot, (height) => {
        heights.set(heightKey(memory, id), height)
        if (root) heights.set(heightKey(memory, ROOT), height)
        if (type && !isContainer(type)) kindHeights.set(type, height)
      })
    },
    [ready, memory, id, root, type],
  )

  React.useLayoutEffect(() => {
    const slot = ref.current
    if (!slot) return
    const animated = typeof slot.animate === 'function' && !reducedMotion()
    const before = last.current
    // Once landed, its later changes of size are its children's.
    if (before && ready && before.phase === phase) return
    const running = animated ? moves(slot) : []
    const shown = slot.getBoundingClientRect().height
    const measured = measure(slot, running.length > 0, before?.rest)
    const { height } = measured
    const content = slot.firstElementChild
    last.current = {
      phase,
      height,
      shown,
      rest: measured.rest,
      // Kept while waiting, to fade out over what lands here.
      skeleton:
        !ready && animated && content instanceof HTMLElement
          ? (content.cloneNode(true) as HTMLElement)
          : null,
    }
    if (!before || !animated) return

    if (ready && before.skeleton) {
      const leaving = before.skeleton
      leaving.classList.add('genui-leave')
      leaving.style.height = `${before.shown}px`
      slot.append(leaving)
      window.setTimeout(() => leaving.remove(), LEAVE_MS)
    }
    ease(slot, before.height - height, measured, running)
  })

  return (
    <div ref={attach} className="genui-slot" data-ready={ready ? '' : undefined}>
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
 * How many rows or lines a skeleton draws: a typical few, and more once the
 * props written so far hold more. Never fewer than it has already shown, so
 * a list waits at one size and only grows: its first row being written does
 * not shrink it to a line.
 */
function predictedCount(type: Node['type'], props: Record<string, unknown> = {}) {
  switch (type) {
    case 'DataTable': {
      const page = typeof props.pageSize === 'number' ? props.pageSize : 10
      return between(lengthOf(props.rows), Math.min(4, page), page)
    }
    case 'List':
      return between(lengthOf(props.rows) || lengthOf(props.items), 3, 12)
    case 'KeyValue':
    case 'Timeline':
    case 'Checklist':
      return between(lengthOf(props.items), 3, 12)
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
