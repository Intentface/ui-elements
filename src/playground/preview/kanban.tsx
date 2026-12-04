import * as React from 'react'
import { Kanban } from '@/components/app'
import { CaretRight, Check, DotsThree, Flag, Folder, Plus, Trash, X } from '@/components/icons'
import {
  Avatar,
  Badge,
  Button,
  Checkbox,
  Count,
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
} from '@/components/view'
import { cn } from '@/lib/utils'

/* ──────────────────────────────────────
   A kanban board as a small app: the library's `Kanban` moves the cards;
   this app says what a card shows, filters by owner, adds and sorts cards,
   and opens a pressed card in a panel beside the board (400ms in, 350ms
   out, on the board's ease-out curve).
   ────────────────────────────────────── */

const muted = 'text-(--td-text-secondary)'
const faint = 'text-(--td-text-muted)'
const line = 'border-(--td-text-muted)/15'
/** A gap in the theme's own unit: the card is also drawn outside the app's box, in the hand. */
const gap = (n: number) => ({ gap: `calc(var(--td-space) * ${n})` })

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

function CardFace({ task, done }: { task: Task; done: boolean }) {
  const ticked = task.steps.filter((item) => item.done).length
  return (
    <>
      <div className="flex items-center" style={gap(1.5)}>
        <span className={`flex min-w-0 flex-1 items-center ${faint}`} style={gap(1)}>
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
              className="size-5! text-[0.5625rem]! ring-2 ring-(--td-kanban-card)"
            />
          ))}
        </span>
      </div>
      <div className="flex items-center" style={gap(1.5)}>
        <Badge variant={PRIORITY_BADGE[task.priority]} className="h-[1.0625rem]! min-h-0! px-[0.375rem]! py-0! text-[0.6875rem]! leading-none!">
          {task.priority}
        </Badge>
        <span className={`flex h-[1.0625rem] items-center gap-[0.25rem] text-[0.6875rem] leading-none ${muted}`}>
          <Folder size={11} />
          {task.project}
        </span>
      </div>
      <div className={cn('leading-snug font-medium', done && `${muted} line-through`)}>{task.title}</div>
      <div className={`flex items-center ${faint}`} style={gap(3)}>
        <span>Since {task.since}</span>
        {task.steps.length > 0 && (
          <span className="flex items-center tabular-nums" style={gap(1)}>
            <Check size={11} weight="bold" />
            {ticked}/{task.steps.length}
          </span>
        )}
      </div>
    </>
  )
}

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

/** What the board is drawn from: its columns and its cards. */
export const KANBAN_DATA = { columns: COLUMNS, cards: TASKS }

/* ── The board ── */

export function KanbanBoard() {
  const [tasks, setTasks] = React.useState(TASKS)
  const [people, setPeople] = React.useState<ReadonlySet<string>>(new Set())
  const [openId, setOpenId] = React.useState<string | null>(null)
  const [panelOpen, setPanelOpen] = React.useState(false)
  const [adding, setAdding] = React.useState<ColumnId | null>(null)
  const [draft, setDraft] = React.useState('')
  const nextNumber = React.useRef(70)

  const shown = (task: Task) => people.size === 0 || task.owners.some((owner) => people.has(owner))
  const openTask = (task: Task) => {
    setOpenId(task.id)
    setPanelOpen(true)
  }
  const move = (id: string, column: string, before: string | null) =>
    setTasks((all) => {
      const task = all.find((other) => other.id === id)
      if (!task) return all
      const rest = all.filter((other) => other.id !== id)
      const moved = { ...task, column: column as ColumnId }
      const at = before === null ? -1 : rest.findIndex((other) => other.id === before)
      return at === -1 ? [...rest, moved] : [...rest.slice(0, at), moved, ...rest.slice(at)]
    })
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
    <section className="relative flex h-[42rem] flex-col overflow-hidden rounded-[min(var(--td-corner),0.875rem)] bg-(--td-bg) text-(length:--td-small) text-(--td-text) ring-1 ring-(--td-text-muted)/25">
      <header className={`flex h-12 shrink-0 items-center gap-3 border-b ${line} px-4`}>
        <Flag size={16} className={`shrink-0 ${faint}`} />
        <strong className="whitespace-nowrap">Product board</strong>
        <Count className={`truncate ${faint}`}>{`${open} open`}</Count>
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

      <Kanban
        className="flex-1"
        columns={COLUMNS}
        items={tasks}
        itemKey={(task) => task.id}
        columnOf={(task) => task.column}
        shown={shown}
        cardLabel={(task) => `${task.id}, ${task.title}`}
        card={(task, column) => <CardFace task={task} done={column.id === 'done'} />}
        onMove={move}
        onOpen={openTask}
        activeKey={panelOpen ? openId : null}
        actions={(column) => (
          <>
            <Menu>
              <MenuTrigger
                render={<Button variant="ghost" size="icon" aria-label={`Actions for ${column.label}`} />}
              >
                <DotsThree size={15} weight="bold" />
              </MenuTrigger>
              <MenuContent align="end">
                <MenuItem onClick={() => sort(column.id as ColumnId)}>Sort by priority</MenuItem>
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
              aria-label={`Add a card to ${column.label}`}
              onClick={() => {
                setAdding(column.id as ColumnId)
                setDraft('')
              }}
            >
              <Plus size={13} />
            </Button>
          </>
        )}
        footer={(column) =>
          adding === column.id && (
            <form
              className="shrink-0"
              onSubmit={(e) => {
                e.preventDefault()
                add(column.id as ColumnId)
              }}
            >
              <Input
                autoFocus
                aria-label={`New card in ${column.label}`}
                placeholder="What needs doing?"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={() => {
                  add(column.id as ColumnId)
                  setAdding(null)
                }}
                onKeyDown={(e) => e.key === 'Escape' && setAdding(null)}
                className="w-full"
              />
            </form>
          )
        }
      />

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
    </section>
  )
}
