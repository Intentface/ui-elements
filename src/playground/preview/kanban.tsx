import * as React from 'react'
import { createPortal } from 'react-dom'
import { CaretRight, Check, DotsThree, Flag, Folder, Plus, Trash, X } from '@/components/icons'
import {
  Avatar,
  Badge,
  Button,
  Checkbox,
  Field,
  Input,
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  Progress,
  Select,
  Textarea,
  ToggleGroup,
  ToggleGroupItem,
  useThemeHost,
} from '@/components/view'
import { cn } from '@/lib/utils'

/* ──────────────────────────────────────
   A kanban board as a small app. Cards are dragged by the pointer, not by
   the browser's drag and drop, so every part of the move can be drawn: the
   card lifts and follows the hand, the others slide out of its way, the
   board scrolls when the card nears an edge, and on release the card settles
   into the gap. Pressing a card opens it in a panel beside the board.

   The timings follow transitions.dev: lift 180ms, neighbours 220ms, settle
   260ms, the panel 400ms in and 350ms out, all on one ease-out curve.
   ────────────────────────────────────── */

const muted = 'text-(--td-text-secondary)'
const faint = 'text-(--td-text-muted)'
const line = 'border-(--td-text-muted)/15'

const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'
const SLIDE_MS = 220
const SETTLE_MS = 260
/** How far the pointer travels before a press becomes a drag. */
const DRAG_AFTER = 4
/** How near an edge the pointer scrolls the board, and how fast at the edge. */
const EDGE = 56
const SCROLL_SPEED = 14
/** How far past a card's halfway line the dragged card goes before that card gives way. */
const GIVE = 6

const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

const COLUMNS = [
  { id: 'backlog', label: 'Backlog', limit: 8 },
  { id: 'todo', label: 'To do', limit: 5 },
  { id: 'doing', label: 'In progress', limit: 3 },
  { id: 'review', label: 'Review', limit: 2 },
  { id: 'done', label: 'Done' },
] as const
type ColumnId = (typeof COLUMNS)[number]['id']

const Priority = { Low: 'Low', Medium: 'Medium', High: 'High', Urgent: 'Urgent' } as const
type Priority = (typeof Priority)[keyof typeof Priority]
const PRIORITY_BADGE = { Low: 'outline', Medium: 'secondary', High: 'warning', Urgent: 'destructive' } as const
const PRIORITY_RANK: Record<Priority, number> = { Urgent: 0, High: 1, Medium: 2, Low: 3 }

interface Step {
  text: string
  done: boolean
}

interface Task {
  id: string
  epic: string
  title: string
  priority: Priority
  project: string
  owners: string[]
  since: string
  column: ColumnId
  notes: string
  steps: Step[]
}

const PEOPLE = ['Kim Ito', 'Sam Rivera', 'Ada Park', 'Noor Haddad']
const initials = (name: string) =>
  name
    .split(' ')
    .map((word) => word[0])
    .join('')

const step = (text: string, done = false): Step => ({ text, done })

const TASKS: Task[] = [
  { id: 'OPS-41', epic: 'Renewals', title: 'Flag accounts whose usage fell for two months', priority: Priority.Medium, project: 'Signals', owners: ['Ada Park'], since: '2 Mar', column: 'backlog', notes: 'Usage is in the warehouse already; the flag needs a threshold the sales leads agree on.', steps: [step('Agree the threshold'), step('Backfill six months')] },
  { id: 'WEB-17', epic: 'Pricing page', title: 'Show yearly prices by default in the Nordics', priority: Priority.Low, project: 'Site', owners: ['Kim Ito', 'Sam Rivera'], since: '1 Mar', column: 'backlog', notes: '', steps: [] },
  { id: 'OPS-38', epic: 'Forecast', title: 'Weight open deals by how long they have sat in stage', priority: Priority.High, project: 'Signals', owners: ['Noor Haddad'], since: '27 Feb', column: 'backlog', notes: 'A deal past twice the median stage time should count for half.', steps: [step('Median time per stage', true), step('Apply the weight'), step('Compare with last quarter')] },
  { id: 'APP-63', epic: 'Inbox', title: 'Group replies from one company into a thread', priority: Priority.Medium, project: 'Workspace', owners: ['Sam Rivera'], since: '3 Mar', column: 'todo', notes: '', steps: [step('Match on domain'), step('Collapse older replies')] },
  { id: 'APP-58', epic: 'Lists', title: 'Let a saved list be shared with one team only', priority: Priority.High, project: 'Workspace', owners: ['Ada Park', 'Kim Ito'], since: '26 Feb', column: 'todo', notes: 'Enterprise asked for this twice in February.', steps: [step('Team picker', true), step('Permission check'), step('Audit entry')] },
  { id: 'WEB-15', epic: 'Docs', title: 'Rewrite the import guide around the new wizard', priority: Priority.Low, project: 'Site', owners: ['Kim Ito'], since: '24 Feb', column: 'todo', notes: '', steps: [] },
  { id: 'APP-55', epic: 'Leads table', title: 'Keep column widths between visits', priority: Priority.Medium, project: 'Workspace', owners: ['Sam Rivera'], since: '20 Feb', column: 'doing', notes: 'Stored per person and per list.', steps: [step('Save on release', true), step('Restore on open', true), step('Reset to default')] },
  { id: 'OPS-33', epic: 'Billing', title: 'Credit notes are missing from the monthly export', priority: Priority.Urgent, project: 'Finance', owners: ['Noor Haddad', 'Ada Park'], since: '5 Mar', column: 'doing', notes: 'Finance closes the month on the 10th; the export has to be right before then.', steps: [step('Reproduce with March data', true), step('Include credit notes'), step('Rerun February')] },
  { id: 'APP-51', epic: 'Onboarding', title: 'Checklist that follows a new workspace for its first week', priority: Priority.Medium, project: 'Workspace', owners: ['Kim Ito'], since: '18 Feb', column: 'review', notes: '', steps: [step('Copy', true), step('Dismiss for good', true)] },
  { id: 'WEB-12', epic: 'Emails', title: 'Receipts that read well in dark mode', priority: Priority.Low, project: 'Site', owners: ['Kim Ito'], since: '12 Feb', column: 'done', notes: '', steps: [step('Test in three clients', true)] },
  { id: 'OPS-29', epic: 'Platform', title: 'Move the nightly jobs to the Frankfurt region', priority: Priority.High, project: 'Finance', owners: ['Noor Haddad'], since: '10 Feb', column: 'done', notes: '', steps: [] },
]

/** Where a dragged card would land: a column, and how many cards stand above it. */
interface Slot {
  column: ColumnId
  index: number
}

/** A drag in progress. `settling` is the moment between release and rest. */
interface Drag {
  id: string
  width: number
  height: number
  slot: Slot
  settling: boolean
}

function CardFace({ task, done }: { task: Task; done: boolean }) {
  const ticked = task.steps.filter((item) => item.done).length
  return (
    <>
      <div className="flex items-center gap-1.5">
        <span className={`flex min-w-0 flex-1 items-center gap-1 ${faint}`}>
          <span className="shrink-0 tabular-nums">{task.id}</span>
          <CaretRight size={10} className="shrink-0" />
          <span className="truncate">{task.epic}</span>
        </span>
        <span className="flex shrink-0 -space-x-1.5">
          {task.owners.map((owner) => (
            <Avatar
              key={owner}
              fallback={initials(owner)}
              size="sm"
              className="size-5! text-[0.5625rem]! ring-2 ring-(--td-surface)"
            />
          ))}
        </span>
      </div>
      <div className="flex items-center gap-1.5">
        <Badge variant={PRIORITY_BADGE[task.priority]} className="h-[1.0625rem]! min-h-0! px-[0.375rem]! py-0! text-[0.6875rem]! leading-none!">
          {task.priority}
        </Badge>
        <span className={`flex h-[1.0625rem] items-center gap-[0.25rem] text-[0.6875rem] leading-none ${muted}`}>
          <Folder size={11} />
          {task.project}
        </span>
      </div>
      <div className={cn('leading-snug font-medium', done && `${muted} line-through`)}>{task.title}</div>
      <div className={`flex items-center gap-3 ${faint}`}>
        <span>Since {task.since}</span>
        {task.steps.length > 0 && (
          <span className="flex items-center gap-1 tabular-nums">
            <Check size={11} weight="bold" />
            {ticked}/{task.steps.length}
          </span>
        )}
      </div>
    </>
  )
}

const CARD =
  'flex flex-col gap-2 rounded-[min(var(--td-corner),0.625rem)] bg-(--td-surface) p-3 text-(length:--td-small) text-(--td-text) ring-1 ring-(--td-text-muted)/12'

/* ── The panel a pressed card opens in ── */

function TaskPanel({
  task,
  open,
  onClose,
  onChange,
  onDelete,
}: {
  task: Task | undefined
  open: boolean
  onClose: () => void
  onChange: (patch: Partial<Task>) => void
  onDelete: () => void
}) {
  const ticked = task?.steps.filter((item) => item.done).length ?? 0
  return (
    <aside
      aria-label="Card"
      inert={!open}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      className={cn(
        `absolute inset-y-0 right-0 z-20 flex w-[min(24rem,100%)] flex-col border-l ${line} bg-(--td-bg) shadow-[-12px_0_32px_-16px_rgb(0_0_0/0.25)] transition-[translate,opacity] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none`,
        open ? 'translate-x-0 opacity-100 duration-[400ms]' : 'translate-x-8 opacity-0 duration-[350ms]',
      )}
    >
      {task && (
        <>
          <header className={`flex h-12 shrink-0 items-center gap-2 border-b ${line} pr-2 pl-4`}>
            <span className={`flex min-w-0 flex-1 items-center gap-1 ${muted}`}>
              <span className="tabular-nums">{task.id}</span>
              <CaretRight size={10} />
              <span className="truncate">{task.epic}</span>
            </span>
            <Button variant="ghost" size="icon" className="size-7!" aria-label="Close" onClick={onClose}>
              <X size={14} />
            </Button>
          </header>
          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
            <Field label="Title">
              <Input value={task.title} onChange={(e) => onChange({ title: e.target.value })} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Status">
                <Select
                  value={task.column}
                  onValueChange={(column) => onChange({ column: column as ColumnId })}
                  options={COLUMNS.map((column) => ({ value: column.id, label: column.label }))}
                />
              </Field>
              <Field label="Owner">
                <Select
                  value={task.owners[0]}
                  onValueChange={(owner) => onChange({ owners: [owner] })}
                  options={PEOPLE.map((name) => ({ value: name, label: name }))}
                />
              </Field>
            </div>
            <Field label="Priority">
              <ToggleGroup
                type="single"
                value={task.priority}
                className="w-full"
                onValueChange={(value) => typeof value === 'string' && value && onChange({ priority: value as Priority })}
              >
                {Object.values(Priority).map((priority) => (
                  <ToggleGroupItem key={priority} value={priority} className="flex-1">
                    {priority}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </Field>
            <Field label="Notes">
              <Textarea
                rows={3}
                placeholder="What should whoever picks this up know?"
                value={task.notes}
                onChange={(e) => onChange({ notes: e.target.value })}
              />
            </Field>
            {task.steps.length > 0 && (
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center gap-3">
                  <span className={muted}>Steps</span>
                  <Progress value={ticked} max={task.steps.length} />
                  <span className={`shrink-0 tabular-nums ${faint}`}>
                    {ticked} of {task.steps.length}
                  </span>
                </div>
                {task.steps.map((item, at) => (
                  <Checkbox
                    key={item.text}
                    label={item.text}
                    checked={item.done}
                    onChange={(done) =>
                      onChange({ steps: task.steps.map((other, i) => (i === at ? { ...other, done } : other)) })
                    }
                  />
                ))}
              </div>
            )}
          </div>
          <footer className={`flex shrink-0 items-center justify-between gap-2 border-t ${line} px-4 py-2.5`}>
            <span className={faint}>
              In {task.project} since {task.since}
            </span>
            <Button variant="ghost" size="sm" onClick={onDelete}>
              <Trash size={13} />
              Delete
            </Button>
          </footer>
        </>
      )}
    </aside>
  )
}

/* ── The board ── */

export function KanbanBoard() {
  const [tasks, setTasks] = React.useState(TASKS)
  const [people, setPeople] = React.useState<ReadonlySet<string>>(new Set())
  const [drag, setDrag] = React.useState<Drag | null>(null)
  const [openId, setOpenId] = React.useState<string | null>(null)
  const [panelOpen, setPanelOpen] = React.useState(false)
  const [adding, setAdding] = React.useState<ColumnId | null>(null)
  const [draft, setDraft] = React.useState('')
  // Cards added by hand, so only they arrive with a motion of their own.
  const [fresh, setFresh] = React.useState<ReadonlySet<string>>(new Set())
  const nextNumber = React.useRef(70)

  const board = React.useRef<HTMLDivElement>(null)
  const ghost = React.useRef<HTMLDivElement>(null)
  const [setOrigin, host] = useThemeHost()
  // What the pointer handlers read: they outlive the render they were made in.
  const live = React.useRef({ tasks, drag, people })
  live.current = { tasks, drag, people }
  const pointer = React.useRef({ x: 0, y: 0, dx: 0, dy: 0 })
  const dragged = React.useRef(false)

  const shown = (task: Task) => people.size === 0 || task.owners.some((owner) => people.has(owner))
  const dragging = drag ? tasks.find((task) => task.id === drag.id) : undefined

  /* The others slide: each card's place is remembered after every render, and
     one that has moved starts from where it stood (or from where it had got
     to, mid-slide) and eases to its new place. */
  const places = React.useRef(new Map<string, { parent: Element | null; top: number }>())
  React.useLayoutEffect(() => {
    const root = board.current
    if (!root) return
    const next = new Map<string, { parent: Element | null; top: number }>()
    for (const el of root.querySelectorAll<HTMLElement>('[data-card]')) {
      const id = el.dataset.card ?? ''
      const now = { parent: el.parentElement, top: el.offsetTop }
      next.set(id, now)
      const before = places.current.get(id)
      if (!before || before.parent !== now.parent || still()) continue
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
    const root = board.current
    const current = live.current.drag
    if (!root || !current) return null
    const head = pointer.current.y - pointer.current.dy
    const foot = head + current.height
    const middle = pointer.current.x - pointer.current.dx + current.width / 2
    const lists = [...root.querySelectorAll<HTMLElement>('[data-list]')]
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
    const column = list.dataset.list as ColumnId
    const top = list.getBoundingClientRect().top - list.scrollTop
    // From where each card sits in the layout, not where a slide has it drawn.
    const cards = [...list.querySelectorAll<HTMLElement>('[data-card]')].filter(
      (el) => el.dataset.card !== current.id,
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
    if (ghost.current) ghost.current.style.translate = `${x - dx}px ${y - dy}px`
    const slot = slotAt()
    const current = live.current.drag
    if (slot && current && (slot.column !== current.slot.column || slot.index !== current.slot.index)) {
      setDrag({ ...current, slot })
    }
  }

  /** Near an edge, the board scrolls under the card; faster the nearer. */
  const scrollEdges = () => {
    const root = board.current
    if (!root) return
    const { x, y } = pointer.current
    const pull = (from: number, to: number, at: number) =>
      at < from + EDGE ? -(1 - Math.max(0, at - from) / EDGE) : at > to - EDGE ? 1 - Math.max(0, to - at) / EDGE : 0
    const frame = root.getBoundingClientRect()
    root.scrollLeft += pull(frame.left, frame.right, x) * SCROLL_SPEED
    const column = live.current.drag?.slot.column
    const list = root.querySelector<HTMLElement>(`[data-list="${column}"]`)
    if (list) {
      const box = list.getBoundingClientRect()
      list.scrollTop += pull(box.top, box.bottom, y) * SCROLL_SPEED
    }
  }

  const press = (e: React.PointerEvent<HTMLElement>, task: Task) => {
    // A touch scrolls the board; a card moves between columns from its panel.
    if (e.button !== 0 || e.pointerType === 'touch' || live.current.drag) return
    if ((e.target as HTMLElement).closest('button, input, a')) return
    const card = e.currentTarget
    const box = card.getBoundingClientRect()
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
      const list = card.closest<HTMLElement>('[data-list]')
      const siblings = [...(list?.querySelectorAll<HTMLElement>('[data-card]') ?? [])]
      const next: Drag = {
        id: task.id,
        width: box.width,
        height: box.height,
        slot: { column: task.column, index: siblings.indexOf(card) },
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
      const { tasks: all, people: only } = live.current
      const visible = (other: Task) => only.size === 0 || other.owners.some((owner) => only.has(owner))
      const rest = all.filter((other) => other.id !== current.id)
      const inColumn = rest.filter((other) => other.column === current.slot.column && visible(other))
      const before = inColumn[current.slot.index]
      const moved = { ...(all.find((other) => other.id === current.id) ?? task), column: current.slot.column }
      const at = before ? rest.indexOf(before) : -1
      setTasks(at === -1 ? [...rest, moved] : [...rest.slice(0, at), moved, ...rest.slice(at)])
      setDrag({ ...current, settling: true })
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }

  /* Settle: once the card stands in its place, the lifted copy eases onto it. */
  React.useLayoutEffect(() => {
    if (!drag?.settling) return
    const copy = ghost.current
    const home = board.current?.querySelector<HTMLElement>(`[data-card="${drag.id}"]`)
    if (!copy || !home || still()) {
      setDrag(null)
      return
    }
    const box = home.getBoundingClientRect()
    copy.dataset.settling = ''
    const flight = copy.animate([{ translate: copy.style.translate }, { translate: `${box.left}px ${box.top}px` }], {
      duration: SETTLE_MS,
      easing: EASE,
      fill: 'forwards',
    })
    flight.onfinish = () => setDrag(null)
    return () => flight.cancel()
  }, [drag?.settling, drag?.id])

  const change = (id: string, patch: Partial<Task>) =>
    setTasks((before) => {
      const task = before.find((other) => other.id === id)
      if (!task) return before
      // A card that changes column joins the end of the new one.
      if (patch.column && patch.column !== task.column) {
        return [...before.filter((other) => other.id !== id), { ...task, ...patch }]
      }
      return before.map((other) => (other.id === id ? { ...other, ...patch } : other))
    })
  const add = (column: ColumnId) => {
    const title = draft.trim()
    setDraft('')
    if (!title) return setAdding(null)
    const id = `APP-${nextNumber.current++}`
    setTasks((before) => [
      ...before,
      { id, epic: 'Unsorted', title, priority: Priority.Medium, project: 'Workspace', owners: [PEOPLE[0]], since: 'today', column, notes: '', steps: [] },
    ])
    setFresh((before) => new Set(before).add(id))
  }
  const sort = (column: ColumnId) =>
    setTasks((before) => {
      const ranked = before
        .filter((task) => task.column === column)
        .sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority])
      return [...before.filter((task) => task.column !== column), ...ranked]
    })

  const open = tasks.filter((task) => task.column !== 'done').length

  return (
    <section
      ref={setOrigin}
      className="relative flex h-[42rem] flex-col overflow-hidden rounded-[min(var(--td-corner),0.875rem)] bg-(--td-bg) text-(length:--td-small) text-(--td-text) ring-1 ring-(--td-text-muted)/25"
    >
      <header className={`flex h-12 shrink-0 items-center gap-3 border-b ${line} px-4`}>
        <Flag size={16} className={`shrink-0 ${faint}`} />
        <strong className="whitespace-nowrap">Product board</strong>
        <span className={`truncate ${faint}`}>{open} open</span>
        <div role="group" aria-label="Show only" className="ml-auto flex items-center gap-1">
          {PEOPLE.map((name) => {
            const on = people.has(name)
            return (
              <button
                key={name}
                type="button"
                aria-pressed={on}
                title={name}
                aria-label={`Only ${name}`}
                onClick={() =>
                  setPeople((before) => {
                    const next = new Set(before)
                    if (on) next.delete(name)
                    else next.add(name)
                    return next
                  })
                }
                className={cn(
                  'cursor-pointer rounded-full border-0 bg-transparent p-0.5 outline-none transition-[opacity,scale] duration-150 focus-visible:ring-2 focus-visible:ring-(--td-accent) active:scale-95',
                  on && 'ring-[1.5px] ring-(--td-text)',
                  people.size > 0 && !on && 'opacity-45 hover:opacity-100',
                )}
              >
                <Avatar fallback={initials(name)} size="sm" className="size-6! text-[0.625rem]!" />
              </button>
            )
          })}
        </div>
      </header>

      <div ref={board} className="flex min-h-0 flex-1 gap-2.5 overflow-x-auto p-2.5">
        {COLUMNS.map((column) => {
          const all = tasks.filter((task) => task.column === column.id)
          const inAir = drag !== null && !drag.settling
          // The dragged card leaves its column while it is in the air.
          const cards = all.filter((task) => shown(task) && !(drag && !drag.settling && task.id === drag.id))
          const gapAt = drag && !drag.settling && drag.slot.column === column.id ? drag.slot.index : -1
          const limit = 'limit' in column ? column.limit : undefined
          // What the column would hold if the card were let go now.
          const count = all.filter((task) => !(inAir && task.id === drag?.id)).length + (gapAt === -1 ? 0 : 1)
          const over = limit !== undefined && count > limit
          const gap = (
            <div
              key="gap"
              aria-hidden
              className="shrink-0 rounded-[min(var(--td-corner),0.625rem)] bg-(--td-text)/6"
              style={{ height: drag?.height }}
            />
          )
          return (
            <div
              key={column.id}
              className={cn(
                'flex w-64 shrink-0 flex-col rounded-[min(var(--td-corner),0.75rem)] bg-(--td-text)/4 transition-colors duration-200',
                gapAt !== -1 && 'bg-(--td-text)/6',
              )}
            >
              <div className="flex h-10 shrink-0 items-center gap-2 pr-1.5 pl-3">
                <span className="font-medium">{column.label}</span>
                <span className={`tabular-nums transition-colors ${over ? 'font-medium text-(--td-warning)' : faint}`}>
                  {count}
                  {limit !== undefined && `/${limit}`}
                </span>
                <Menu>
                  <MenuTrigger
                    render={
                      <Button
                        variant="ghost"
                        size="icon"
                        className={`ml-auto size-6! ${faint}`}
                        aria-label={`Actions for ${column.label}`}
                      />
                    }
                  >
                    <DotsThree size={15} weight="bold" />
                  </MenuTrigger>
                  <MenuContent align="end">
                    <MenuItem onClick={() => sort(column.id)}>Sort by priority</MenuItem>
                    <MenuSeparator />
                    <MenuItem
                      tone="danger"
                      icon={<Trash size={14} />}
                      onClick={() => setTasks((before) => before.filter((task) => task.column !== column.id))}
                    >
                      Clear the column
                    </MenuItem>
                  </MenuContent>
                </Menu>
                <Button
                  variant="ghost"
                  size="icon"
                  className={`size-6! ${faint}`}
                  aria-label={`Add a card to ${column.label}`}
                  onClick={() => {
                    setAdding(column.id)
                    setDraft('')
                  }}
                >
                  <Plus size={13} />
                </Button>
              </div>

              <div
                data-list={column.id}
                className="relative flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto px-1.5 pb-1.5 [scrollbar-width:thin]"
              >
                {cards.flatMap((task, i) => [
                  i === gapAt ? gap : null,
                  <article
                    key={task.id}
                    data-card={task.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`${task.id}, ${task.title}`}
                    onPointerDown={(e) => press(e, task)}
                    onClick={() => {
                      // The click that ends a drag is not a press.
                      if (dragged.current) return
                      setOpenId(task.id)
                      setPanelOpen(true)
                    }}
                    onKeyDown={(e) => {
                      if (e.key !== 'Enter' && e.key !== ' ') return
                      e.preventDefault()
                      setOpenId(task.id)
                      setPanelOpen(true)
                    }}
                    className={cn(
                      CARD,
                      'pg-card shrink-0 cursor-grab touch-pan-y outline-none select-none focus-visible:ring-2 focus-visible:ring-(--td-accent)',
                      fresh.has(task.id) && 'pg-card-in',
                      panelOpen && openId === task.id && 'ring-[1.5px] ring-(--td-text)',
                      // In its place, unseen, while the lifted copy flies to it.
                      drag?.settling && drag.id === task.id && 'invisible',
                    )}
                  >
                    <CardFace task={task} done={column.id === 'done'} />
                  </article>,
                ])}
                {gapAt >= cards.length && gap}
                {adding === column.id && (
                  <form
                    className="shrink-0"
                    onSubmit={(e) => {
                      e.preventDefault()
                      add(column.id)
                    }}
                  >
                    <Input
                      autoFocus
                      aria-label={`New card in ${column.label}`}
                      placeholder="What needs doing?"
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      onBlur={() => {
                        add(column.id)
                        setAdding(null)
                      }}
                      onKeyDown={(e) => e.key === 'Escape' && setAdding(null)}
                      className="w-full"
                    />
                  </form>
                )}
                {cards.length === 0 && gapAt === -1 && adding !== column.id && (
                  <span className={`px-1.5 py-2 ${faint}`}>Nothing here yet.</span>
                )}
              </div>
            </div>
          )
        })}
      </div>

      <TaskPanel
        task={tasks.find((task) => task.id === openId)}
        open={panelOpen && tasks.some((task) => task.id === openId)}
        onClose={() => setPanelOpen(false)}
        onChange={(patch) => openId && change(openId, patch)}
        onDelete={() => {
          setPanelOpen(false)
          setTasks((before) => before.filter((task) => task.id !== openId))
        }}
      />

      {/* The card in the hand, drawn over everything in the theme it was lifted from. */}
      {drag &&
        dragging &&
        createPortal(
          <div
            ref={ghost}
            className="pg-card-ghost pointer-events-none fixed top-0 left-0 z-[200]"
            style={{
              width: drag.width,
              // Outside the app's box it would lose the spacing unit the card was laid out with.
              ['--spacing' as string]: 'var(--td-space, 0.25rem)',
              translate: `${pointer.current.x - pointer.current.dx}px ${pointer.current.y - pointer.current.dy}px`,
            }}
          >
            <div className={cn(CARD, 'pg-card-lift')} style={{ height: drag.height }}>
              <CardFace task={dragging} done={false} />
            </div>
          </div>,
          host ?? document.body,
        )}
    </section>
  )
}
