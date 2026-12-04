import * as React from 'react'
import { createPortal } from 'react-dom'
import { Count, useThemeHost } from '@/components/view'
import { cn } from '@/lib/utils'

/* ──────────────────────────────────────
   A board of columns whose cards are moved by the pointer. Not the browser's
   drag and drop, so every part of the move can be drawn: the card lifts and
   follows the hand, the others slide out of its way, the board scrolls when
   the card nears an edge, and on release the card settles into the gap. A
   card new to the board arrives from below.

   The board owns the move and nothing else: what a card shows, what pressing
   it opens and what a column's buttons do are the app's (`card`, `onOpen`,
   `actions`). Its look is `.td-kanban-*` in getViewComponentCSS().

   The timings follow transitions.dev: lift 180ms, neighbours 220ms, settle
   260ms, all on one ease-out curve.
   ────────────────────────────────────── */

const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'
const SLIDE_MS = 220
const SETTLE_MS = 260
const ARRIVE_MS = 250
/** How far the pointer travels before a press becomes a drag. */
const DRAG_AFTER = 4
/** How near an edge the pointer scrolls the board, and how fast at the edge. */
const EDGE = 56
const SCROLL_SPEED = 14
/** How far past a card's halfway line the dragged card goes before that card gives way. */
const GIVE = 6

const still = () =>
  typeof window.matchMedia !== 'function' || window.matchMedia('(prefers-reduced-motion: reduce)').matches

export interface KanbanColumn {
  id: string
  label: string
  /** How many cards it should hold: past it, its count is marked. */
  limit?: number
}

export interface KanbanProps<T> {
  columns: readonly KanbanColumn[]
  /** Every card, in order; a card's column is `columnOf` it. */
  items: readonly T[]
  itemKey: (item: T) => string
  columnOf: (item: T) => string
  /** What a card shows. */
  card: (item: T, column: KanbanColumn) => React.ReactNode
  /** What a card is called to a screen reader. */
  cardLabel: (item: T) => string
  /**
   * A card was let go in `column`, above the card keyed `before` (null: at
   * the column's end). Put it there; the board draws it settling in.
   */
  onMove: (key: string, column: string, before: string | null) => void
  /** A card was pressed, by pointer or by Enter or Space. */
  onOpen?: (item: T) => void
  /** The card marked as the open one. */
  activeKey?: string | null
  /** Which cards are drawn; a hidden card still counts in its column. */
  shown?: (item: T) => boolean
  /** Buttons at the end of a column's head: its menu, an add button. */
  actions?: (column: KanbanColumn) => React.ReactNode
  /** Drawn under a column's cards: a field for a new one, say. */
  footer?: (column: KanbanColumn) => React.ReactNode
  /** Said in a column with no card. */
  empty?: React.ReactNode
  className?: string
}

/** Where a dragged card would land: a column, and how many cards stand above it. */
interface Slot {
  column: string
  index: number
}

/** A drag in progress. `settling` is the moment between release and rest. */
interface Drag {
  key: string
  width: number
  height: number
  /** The placed card's corner: the lifted one is drawn outside what set it. */
  radius: string
  slot: Slot
  settling: boolean
}

export function Kanban<T>({
  columns,
  items,
  itemKey,
  columnOf,
  card,
  cardLabel,
  onMove,
  onOpen,
  activeKey,
  shown = () => true,
  actions,
  footer,
  empty = 'Nothing here yet.',
  className,
}: KanbanProps<T>) {
  const [drag, setDrag] = React.useState<Drag | null>(null)
  const board = React.useRef<HTMLDivElement>(null)
  const lifted = React.useRef<HTMLDivElement>(null)
  const [setOrigin, host] = useThemeHost()
  // What the pointer handlers read: they outlive the render they were made in.
  const live = React.useRef({ items, drag, shown, onMove })
  live.current = { items, drag, shown, onMove }
  const pointer = React.useRef({ x: 0, y: 0, dx: 0, dy: 0 })
  const dragged = React.useRef(false)
  const dragging = drag ? items.find((item) => itemKey(item) === drag.key) : undefined
  const root = React.useCallback(
    (element: HTMLDivElement | null) => {
      board.current = element
      setOrigin(element)
    },
    [setOrigin],
  )

  /* The others slide: each card's place is remembered after every render, and
     one that has moved starts from where it stood (or from where it had got
     to, mid-slide) and eases to its new place. A card the board has never
     held arrives instead. */
  const places = React.useRef<Map<string, { parent: Element | null; top: number }> | null>(null)
  const known = React.useRef(new Set<string>())
  React.useLayoutEffect(() => {
    const element = board.current
    if (!element) return
    const first = places.current === null
    const next = new Map<string, { parent: Element | null; top: number }>()
    for (const el of element.querySelectorAll<HTMLElement>('[data-kanban-card]')) {
      const key = el.dataset.kanbanCard ?? ''
      const now = { parent: el.parentElement, top: el.offsetTop }
      next.set(key, now)
      if (still()) continue
      if (!first && !known.current.has(key)) {
        el.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], {
          duration: ARRIVE_MS,
          easing: EASE,
        })
        continue
      }
      const before = places.current?.get(key)
      if (!before || before.parent !== now.parent) continue
      // Where it is drawn right now, counting a slide still under way.
      const offset = new DOMMatrixReadOnly(getComputedStyle(el).transform).m42
      const delta = before.top + offset - now.top
      if (Math.abs(delta) < 0.5) continue
      for (const animation of el.getAnimations()) animation.cancel()
      el.animate([{ transform: `translateY(${delta}px)` }, { transform: 'none' }], {
        duration: SLIDE_MS,
        easing: EASE,
      })
    }
    for (const item of items) known.current.add(itemKey(item))
    places.current = next
  })

  /**
   * Where the card in the hand would land. Its column is the one its middle
   * is over. In that column a card gives way as soon as the dragged card's
   * leading edge passes its halfway line: one below the gap moves up when
   * the dragged card's foot crosses it, one above moves down when its head
   * does. `GIVE` past the line keeps a card from flickering back.
   */
  const slotAt = (): Slot | null => {
    const element = board.current
    const current = live.current.drag
    if (!element || !current) return null
    const head = pointer.current.y - pointer.current.dy
    const foot = head + current.height
    const middle = pointer.current.x - pointer.current.dx + current.width / 2
    const lists = [...element.querySelectorAll<HTMLElement>('[data-kanban-list]')]
    let list = lists[0]
    let nearest = Infinity
    for (const candidate of lists) {
      const box = candidate.getBoundingClientRect()
      const distance = middle < box.left ? box.left - middle : middle > box.right ? middle - box.right : 0
      if (distance < nearest) {
        nearest = distance
        list = candidate
      }
    }
    if (!list) return null
    const column = list.dataset.kanbanList ?? ''
    const top = list.getBoundingClientRect().top - list.scrollTop
    // From where each card sits in the layout, not where a slide has it drawn.
    const cards = [...list.querySelectorAll<HTMLElement>('[data-kanban-card]')].filter(
      (el) => el.dataset.kanbanCard !== current.key,
    )
    const gapAt = current.slot.column === column ? current.slot.index : null
    const index = cards.filter((el, i) => {
      const half = top + el.offsetTop + el.offsetHeight / 2
      // A column the card has just come over has no gap yet: its middle decides.
      if (gapAt === null) return half < (head + foot) / 2
      return i < gapAt ? half - GIVE < head : half + GIVE < foot
    }).length
    return { column, index }
  }

  const follow = () => {
    const { x, y, dx, dy } = pointer.current
    if (lifted.current) lifted.current.style.translate = `${x - dx}px ${y - dy}px`
    const slot = slotAt()
    const current = live.current.drag
    if (slot && current && (slot.column !== current.slot.column || slot.index !== current.slot.index)) {
      const next = { ...current, slot }
      live.current.drag = next
      setDrag(next)
    }
  }

  /** Near an edge, the board scrolls under the card; faster the nearer. */
  const scrollEdges = () => {
    const element = board.current
    if (!element) return
    const { x, y } = pointer.current
    const pull = (from: number, to: number, at: number) =>
      at < from + EDGE ? -(1 - Math.max(0, at - from) / EDGE) : at > to - EDGE ? 1 - Math.max(0, to - at) / EDGE : 0
    const frame = element.getBoundingClientRect()
    element.scrollLeft += pull(frame.left, frame.right, x) * SCROLL_SPEED
    const column = live.current.drag?.slot.column
    const list = [...element.querySelectorAll<HTMLElement>('[data-kanban-list]')].find(
      (el) => el.dataset.kanbanList === column,
    )
    if (list) {
      const box = list.getBoundingClientRect()
      list.scrollTop += pull(box.top, box.bottom, y) * SCROLL_SPEED
    }
  }

  const press = (e: React.PointerEvent<HTMLElement>, item: T) => {
    // A touch scrolls the board; a card moves between columns from what it opens.
    if (e.button !== 0 || e.pointerType === 'touch' || live.current.drag) return
    if ((e.target as HTMLElement).closest('button, input, a')) return
    const el = e.currentTarget
    const box = el.getBoundingClientRect()
    const start = { x: e.clientX, y: e.clientY }
    let frame = 0
    dragged.current = false

    const tick = () => {
      scrollEdges()
      follow()
      frame = requestAnimationFrame(tick)
    }
    const move = (event: PointerEvent) => {
      pointer.current = { ...pointer.current, x: event.clientX, y: event.clientY }
      if (dragged.current) return
      if (Math.hypot(event.clientX - start.x, event.clientY - start.y) < DRAG_AFTER) return
      dragged.current = true
      pointer.current = { x: event.clientX, y: event.clientY, dx: start.x - box.left, dy: start.y - box.top }
      const list = el.closest<HTMLElement>('[data-kanban-list]')
      const siblings = [...(list?.querySelectorAll<HTMLElement>('[data-kanban-card]') ?? [])]
      const next: Drag = {
        key: itemKey(item),
        width: box.width,
        height: box.height,
        radius: getComputedStyle(el).borderRadius,
        slot: { column: columnOf(item), index: siblings.indexOf(el) },
        settling: false,
      }
      live.current.drag = next
      setDrag(next)
      document.body.style.userSelect = 'none'
      document.body.style.cursor = 'grabbing'
      frame = requestAnimationFrame(tick)
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      cancelAnimationFrame(frame)
      document.body.style.userSelect = ''
      document.body.style.cursor = ''
      const current = live.current.drag
      if (!dragged.current || !current) return
      // The card takes its place at once, unseen; the lifted copy flies to it.
      const { items: all, shown: visible } = live.current
      const below = all.filter(
        (other) => itemKey(other) !== current.key && columnOf(other) === current.slot.column && visible(other),
      )[current.slot.index]
      live.current.onMove(current.key, current.slot.column, below ? itemKey(below) : null)
      const next = { ...current, settling: true }
      live.current.drag = next
      setDrag(next)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }

  /* Settle: once the card stands in its place, the lifted copy eases onto it. */
  React.useLayoutEffect(() => {
    if (!drag?.settling) return
    const copy = lifted.current
    const home = [...(board.current?.querySelectorAll<HTMLElement>('[data-kanban-card]') ?? [])].find(
      (el) => el.dataset.kanbanCard === drag.key,
    )
    const done = () => {
      live.current.drag = null
      setDrag(null)
    }
    if (!copy || !home || still()) {
      done()
      return
    }
    const box = home.getBoundingClientRect()
    copy.dataset.settling = ''
    const flight = copy.animate([{ translate: copy.style.translate }, { translate: `${box.left}px ${box.top}px` }], {
      duration: SETTLE_MS,
      easing: EASE,
      fill: 'forwards',
    })
    flight.onfinish = done
    return () => flight.cancel()
  }, [drag?.settling, drag?.key])

  const open = (item: T) => onOpen?.(item)
  const inAir = drag !== null && !drag.settling

  return (
    <div ref={root} className={cn('td-kanban', className)} data-td-component="kanban">
      {columns.map((column) => {
        const all = items.filter((item) => columnOf(item) === column.id)
        // The dragged card leaves its column while it is in the air.
        const cards = all.filter((item) => shown(item) && !(inAir && itemKey(item) === drag.key))
        const gapAt = inAir && drag.slot.column === column.id ? drag.slot.index : -1
        // What the column would hold if the card were let go now.
        const count = all.filter((item) => !(inAir && itemKey(item) === drag.key)).length + (gapAt === -1 ? 0 : 1)
        const over = column.limit !== undefined && count > column.limit
        const gap = <div key="gap" aria-hidden className="td-kanban-gap" style={{ height: drag?.height }} />
        const end = footer?.(column)
        return (
          <section
            key={column.id}
            className="td-kanban-column"
            aria-label={column.label}
            data-target={gapAt === -1 ? undefined : ''}
          >
            <div className="td-kanban-head">
              <h3 className="td-kanban-title">{column.label}</h3>
              <span className="td-kanban-count" data-over={over ? '' : undefined}>
                <Count>{column.limit === undefined ? String(count) : `${count}/${column.limit}`}</Count>
              </span>
              {actions && <div className="td-kanban-actions">{actions(column)}</div>}
            </div>
            <div data-kanban-list={column.id} className="td-kanban-list">
              {cards.flatMap((item, i) => {
                const key = itemKey(item)
                return [
                  i === gapAt ? gap : null,
                  <article
                    key={key}
                    data-kanban-card={key}
                    role="button"
                    tabIndex={0}
                    aria-label={cardLabel(item)}
                    aria-current={activeKey === key ? 'true' : undefined}
                    onPointerDown={(e) => press(e, item)}
                    onClick={() => {
                      // The click that ends a drag is not a press.
                      if (!dragged.current) open(item)
                    }}
                    onKeyDown={(e) => {
                      if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return
                      e.preventDefault()
                      open(item)
                    }}
                    className="td-kanban-card"
                    // In its place, unseen, while the lifted copy flies to it.
                    data-landing={drag?.settling && drag.key === key ? '' : undefined}
                  >
                    {card(item, column)}
                  </article>,
                ]
              })}
              {gapAt >= cards.length && gap}
              {end}
              {cards.length === 0 && gapAt === -1 && !end && <p className="td-kanban-empty">{empty}</p>}
            </div>
          </section>
        )
      })}

      {/* The card in the hand, drawn over everything in the theme it was lifted from. */}
      {drag &&
        dragging &&
        createPortal(
          <div
            ref={lifted}
            className="td-kanban-lifted"
            style={{
              width: drag.width,
              translate: `${pointer.current.x - pointer.current.dx}px ${pointer.current.y - pointer.current.dy}px`,
            }}
          >
            <div className="td-kanban-card" style={{ height: drag.height, borderRadius: drag.radius }}>
              {card(dragging, columns.find((column) => column.id === columnOf(dragging)) ?? columns[0])}
            </div>
          </div>,
          host ?? document.body,
        )}
    </div>
  )
}
