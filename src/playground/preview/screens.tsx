import * as React from 'react'
import { GenUiView } from '@/components/genui/genui-view'
import {
  ArrowClockwise,
  CalendarBlank,
  Check,
  DotsThree,
  Flag,
  Plus,
  Target,
  Trash,
  Warning,
} from '@/components/icons'
import {
  Avatar,
  Badge,
  Button,
  Input,
  Menu,
  MenuContent,
  MenuGroup,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
  Progress,
  Slider,
  ToggleGroup,
  ToggleGroupItem,
} from '@/components/view'
import { cn } from '@/lib/utils'

/* ──────────────────────────────────────
   Small apps of the kind a model builds inside a product: a question worked
   out with a few controls, not a product's own screens. A scenario planner,
   a resource planner and a kanban board. Each holds its own state and talks
   to nothing.
   ────────────────────────────────────── */

const muted = 'text-(--td-text-secondary)'
const faint = 'text-(--td-text-muted)'
const line = 'border-(--td-text-muted)/15'
const heading = 'font-(family-name:--td-heading-font) font-(--td-heading-weight)'

/** The panel a small app stands in: a title, what acts on the whole, the app. */
function MiniApp({
  icon,
  title,
  note,
  actions,
  children,
  className,
}: {
  icon: React.ReactNode
  title: string
  note?: React.ReactNode
  actions?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <section
      className={cn(
        'flex flex-col overflow-hidden rounded-[min(var(--td-corner),0.875rem)] bg-(--td-bg) text-(length:--td-small) text-(--td-text) ring-1 ring-(--td-text-muted)/25',
        className,
      )}
    >
      <header className={`flex min-h-12 shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b ${line} px-4 py-2`}>
        <span className={`flex ${faint}`}>{icon}</span>
        <strong>{title}</strong>
        {note && <span className={faint}>{note}</span>}
        <div className="ml-auto flex items-center gap-2">{actions}</div>
      </header>
      {children}
    </section>
  )
}

function Figure({ label, value, note, tone }: { label: string; value: string; note?: string; tone?: 'danger' | 'success' }) {
  return (
    <div className="flex min-w-32 flex-1 flex-col gap-1 rounded-[min(var(--td-corner),0.75rem)] bg-(--td-text)/4 px-4 py-3">
      <span className={muted}>{label}</span>
      <span
        className={cn(
          `${heading} text-(length:--td-h3) leading-tight tabular-nums`,
          tone === 'danger' && 'text-(--td-danger)',
          tone === 'success' && 'text-(--td-success)',
        )}
      >
        {value}
      </span>
      {note && <span className={faint}>{note}</span>}
    </div>
  )
}

const initials = (name: string) =>
  name
    .split(' ')
    .map((word) => word[0])
    .slice(0, 2)
    .join('')

/* ── Scenario planner: a few assumptions, and what a year looks like under them ── */

interface Assumptions {
  /** New customers a month, as a share of the customers there are. */
  growth: number
  /** Customers lost a month, as a share. */
  churn: number
  /** What a customer pays a month, in euros. */
  price: number
  /** People hired each quarter. */
  hires: number
}

const SCENARIOS = {
  base: { label: 'Base', growth: 5, churn: 2, price: 90, hires: 2 },
  upside: { label: 'Upside', growth: 8, churn: 1.5, price: 95, hires: 3 },
  downside: { label: 'Downside', growth: 2.5, churn: 3, price: 85, hires: 1 },
} as const satisfies Record<string, Assumptions & { label: string }>
type ScenarioId = keyof typeof SCENARIOS

const START = { customers: 2000, team: 18, cash: 600 }
/** In thousands of euros a month. */
const COST = { person: 8.5, fixed: 35 }
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** Two years, month by month, in thousands of euros. */
function project(a: Assumptions) {
  let { customers, team, cash } = START
  const months = []
  for (let m = 0; m < 24; m++) {
    if (m > 0 && m % 3 === 0) team += a.hires
    customers *= 1 + (a.growth - a.churn) / 100
    const revenue = (customers * a.price) / 1000
    const costs = team * COST.person + COST.fixed
    cash += revenue - costs
    months.push({ revenue, costs, cash })
  }
  const year = months.slice(0, 12)
  const evenAt = months.findIndex((month) => month.revenue >= month.costs)
  const dryAt = months.findIndex((month) => month.cash < 0)
  return {
    rows: year.map((month, i) => ({
      Month: MONTHS[i],
      Revenue: Math.round(month.revenue),
      Costs: Math.round(month.costs),
    })),
    arr: year[11].revenue * 12,
    cash: year[11].cash,
    evenAt,
    dryAt,
  }
}

const k = (thousands: number) =>
  Math.abs(thousands) >= 1000 ? `€${(thousands / 1000).toFixed(2)}m` : `€${Math.round(thousands)}k`
const monthName = (index: number) => `${MONTHS[index % 12]}${index >= 12 ? ' next year' : ''}`

/** The chart is a view, as a model would write it: only its data changes. */
const SCENARIO_CHART = {
  v: 1,
  root: 'chart',
  elements: {
    chart: {
      type: 'Chart',
      props: { kind: 'line', x: 'Month', y: ['Revenue', 'Costs'], data: { $data: 'months' } },
    },
  },
}

export function ScenarioPlanner() {
  const [all, setAll] = React.useState<Record<ScenarioId, Assumptions>>(SCENARIOS)
  const [id, setId] = React.useState<ScenarioId>('base')
  const a = all[id]
  const set = (patch: Partial<Assumptions>) => setAll((before) => ({ ...before, [id]: { ...before[id], ...patch } }))
  const result = project(a)
  const data = React.useMemo(() => ({ months: result.rows }), [JSON.stringify(result.rows)])
  const preset = SCENARIOS[id]
  const edited = (['growth', 'churn', 'price', 'hires'] as const).some((key) => a[key] !== preset[key])

  return (
    <MiniApp
      icon={<Target size={16} />}
      title="Scenario planner"
      note="Next year, month by month"
      actions={
        <>
          {edited && (
            <Button variant="ghost" size="sm" onClick={() => set(preset)}>
              <ArrowClockwise size={13} />
              Reset
            </Button>
          )}
          <ToggleGroup
            type="single"
            value={id}
            onValueChange={(value) => typeof value === 'string' && value && setId(value as ScenarioId)}
          >
            {(Object.keys(SCENARIOS) as ScenarioId[]).map((key) => (
              <ToggleGroupItem key={key} value={key}>
                {SCENARIOS[key].label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </>
      }
    >
      <div className="grid @3xl:grid-cols-[19rem_minmax(0,1fr)]">
        <div className={`flex flex-col gap-3 border-b ${line} p-4 @3xl:border-r @3xl:border-b-0`}>
          <span className={muted}>Assumptions</span>
          <Slider
            label="New customers"
            max={12}
            step={0.5}
            value={a.growth}
            readout={(v) => `${v}%\u00a0a\u00a0month`}
            onChange={(growth) => set({ growth })}
          />
          <Slider
            label="Churn"
            max={6}
            step={0.25}
            value={a.churn}
            readout={(v) => `${v}%\u00a0a\u00a0month`}
            onChange={(churn) => set({ churn })}
          />
          <Slider
            label="Price"
            min={40}
            max={200}
            step={5}
            value={a.price}
            readout={(v) => `€${v}`}
            onChange={(price) => set({ price })}
          />
          <Slider
            label="Hires"
            max={6}
            value={a.hires}
            readout={(v) => `${v}\u00a0a\u00a0quarter`}
            onChange={(hires) => set({ hires })}
          />
          <p className={`m-0 mt-1 leading-relaxed ${faint}`}>
            Starts from {START.customers} customers, a team of {START.team} and {k(START.cash)} in the bank.
          </p>
        </div>

        <div className="flex min-w-0 flex-col gap-4 p-4">
          <div className="flex flex-wrap gap-3">
            <Figure label="ARR in December" value={k(result.arr)} />
            <Figure
              label="Breaks even"
              value={result.evenAt === -1 ? 'Not in two years' : monthName(result.evenAt)}
              tone={result.evenAt === -1 ? 'danger' : undefined}
            />
            <Figure
              label="Cash"
              value={result.dryAt === -1 ? k(result.cash) : `Out in ${monthName(result.dryAt)}`}
              note={result.dryAt === -1 ? 'In the bank in December' : undefined}
              tone={result.dryAt === -1 ? undefined : 'danger'}
            />
          </div>
          <GenUiView spec={SCENARIO_CHART} data={data} inheritTheme />
          <div className={`flex flex-col border-t ${line}`}>
            {(Object.keys(SCENARIOS) as ScenarioId[]).map((key) => {
              const other = project(all[key])
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={key === id}
                  onClick={() => setId(key)}
                  className={`grid cursor-pointer grid-cols-[1fr_repeat(3,minmax(0,7rem))] items-center gap-3 border-0 border-b ${line} bg-transparent px-2 py-2 text-left text-(length:--td-small) text-(--td-text) outline-none last:border-b-0 hover:bg-(--td-text)/4 focus-visible:bg-(--td-text)/6 aria-pressed:bg-(--td-text)/6`}
                >
                  <span className="font-medium">{SCENARIOS[key].label}</span>
                  <span className="text-right tabular-nums">{k(other.arr)}</span>
                  <span className={`text-right ${muted}`}>
                    {other.evenAt === -1 ? 'No break-even' : `Even ${other.evenAt >= 12 ? 'next' : 'in'} ${MONTHS[other.evenAt % 12]}`}
                  </span>
                  <span
                    className={`text-right tabular-nums ${other.dryAt === -1 ? muted : 'text-(--td-danger)'}`}
                  >
                    {other.dryAt === -1 ? `${k(other.cash)} left` : `Dry ${other.dryAt >= 12 ? 'next' : 'in'} ${MONTHS[other.dryAt % 12]}`}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </MiniApp>
  )
}

/* ── Resource planner: who is on what, week by week, against five days and a budget ── */

const PROJECTS = [
  { id: 'atlas', name: 'Atlas launch', budget: 60, color: 'var(--td-accent)' },
  { id: 'billing', name: 'Billing rework', budget: 40, color: 'var(--td-success)' },
  { id: 'audit', name: 'Security audit', budget: 18, color: 'var(--td-warning)' },
  { id: 'support', name: 'Support', budget: 24, color: 'color-mix(in srgb, var(--td-text) 45%, transparent)' },
] as const
type ProjectId = (typeof PROJECTS)[number]['id']
type Week = Partial<Record<ProjectId, number>>

const PEOPLE = [
  { id: 'kim', name: 'Kim Ito', role: 'Design' },
  { id: 'sam', name: 'Sam Rivera', role: 'Frontend' },
  { id: 'ada', name: 'Ada Park', role: 'Backend' },
  { id: 'noor', name: 'Noor Haddad', role: 'Backend' },
  { id: 'timo', name: 'Timo Niemi', role: 'QA' },
] as const
const WEEKS = ['3 Mar', '10 Mar', '17 Mar', '24 Mar', '31 Mar', '7 Apr']
const WEEK_DAYS = 5

const PLAN: Record<string, Week[]> = {
  kim: [{ atlas: 4 }, { atlas: 4, support: 1 }, { atlas: 3, billing: 2 }, { billing: 3 }, { billing: 2 }, {}],
  sam: [{ atlas: 5 }, { atlas: 5 }, { atlas: 4, support: 2 }, { atlas: 3, billing: 2 }, { billing: 4 }, { billing: 3 }],
  ada: [{ billing: 3, support: 1 }, { billing: 4 }, { billing: 4, audit: 2 }, { audit: 3, billing: 2 }, { audit: 2 }, { atlas: 2 }],
  noor: [{ atlas: 3 }, { atlas: 3, audit: 1 }, { audit: 3 }, { audit: 3, support: 1 }, { atlas: 4 }, { atlas: 3 }],
  timo: [{ support: 2 }, { support: 2, atlas: 1 }, { atlas: 3 }, { atlas: 4, support: 2 }, { atlas: 3, billing: 1 }, { billing: 2 }],
}

const days = (week: Week) => Object.values(week).reduce((sum, value) => sum + (value ?? 0), 0)
const dayText = (value: number) => `${value} ${value === 1 ? 'day' : 'days'}`

function WeekCell({
  week,
  label,
  focus,
  onChange,
}: {
  week: Week
  label: string
  focus: ProjectId | null
  onChange: (week: Week) => void
}) {
  const total = days(week)
  const over = total > WEEK_DAYS
  return (
    <Popover>
      <PopoverTrigger
        render={
          <button
            type="button"
            aria-label={`${label}: ${dayText(total)} planned`}
            className="flex h-11 min-w-0 cursor-pointer flex-col justify-center gap-1 rounded-[min(var(--td-corner),0.5rem)] border-0 bg-transparent px-1.5 text-(--td-text) outline-none hover:bg-(--td-text)/5 focus-visible:ring-2 focus-visible:ring-(--td-accent) data-popup-open:bg-(--td-text)/7"
          />
        }
      >
        <span className="flex h-2 overflow-hidden rounded-full bg-(--td-text)/8">
          {PROJECTS.map((project) => {
            const value = week[project.id] ?? 0
            return value > 0 ? (
              <span
                key={project.id}
                className="h-full transition-[width,opacity] duration-200"
                style={{
                  width: `${(value / Math.max(total, WEEK_DAYS)) * 100}%`,
                  background: project.color,
                  opacity: focus && focus !== project.id ? 0.2 : 1,
                }}
              />
            ) : null
          })}
        </span>
        <span className={`text-left text-[0.6875rem] leading-none tabular-nums ${over ? 'font-medium text-(--td-danger)' : faint}`}>
          {total === 0 ? 'Free' : `${total} / ${WEEK_DAYS}`}
        </span>
      </PopoverTrigger>
      <PopoverContent className="w-72">
        <PopoverTitle>{label}</PopoverTitle>
        <div className="flex flex-col gap-2">
          {PROJECTS.map((project) => (
            <Slider
              key={project.id}
              label={project.name}
              max={WEEK_DAYS}
              step={0.5}
              value={week[project.id] ?? 0}
              readout={(value) => `${value}d`}
              onChange={(value) => onChange({ ...week, [project.id]: value })}
            />
          ))}
          <div className="mt-1 flex items-center justify-between gap-2">
            <span className={over ? 'text-(--td-danger)' : muted}>
              {over ? `${dayText(total - WEEK_DAYS)} over the week` : `${dayText(WEEK_DAYS - total)} free`}
            </span>
            <Button variant="ghost" size="sm" disabled={total === 0} onClick={() => onChange({})}>
              Clear
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}

export function ResourcePlanner() {
  const [plan, setPlan] = React.useState(PLAN)
  const [focus, setFocus] = React.useState<ProjectId | null>(null)
  const weeks = Object.values(plan).flat()
  const planned = weeks.reduce((sum, week) => sum + days(week), 0)
  const capacity = PEOPLE.length * WEEKS.length * WEEK_DAYS
  const overbooked = weeks.filter((week) => days(week) > WEEK_DAYS).length
  const columns = { gridTemplateColumns: `minmax(9rem,1.4fr) repeat(${WEEKS.length}, minmax(4.25rem,1fr)) 3.5rem` }

  return (
    <MiniApp
      icon={<CalendarBlank size={16} />}
      title="Resource planner"
      note="Product team, six weeks"
      actions={
        overbooked > 0 ? (
          <span className="flex items-center gap-1.5 text-(--td-danger)">
            <Warning size={14} />
            {overbooked} {overbooked === 1 ? 'week' : 'weeks'} overbooked
          </span>
        ) : (
          <span className={`flex items-center gap-1.5 ${muted}`}>
            <Check size={14} className="text-(--td-success)" />
            Nobody is overbooked
          </span>
        )
      }
    >
      <div className="grid @4xl:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="min-w-0 overflow-x-auto p-4">
          <div className="min-w-[40rem]">
            <div className={`grid items-center gap-1 pb-2 ${faint}`} style={columns}>
              <span>{Math.round((planned / capacity) * 100)}% of the team's time is planned</span>
              {WEEKS.map((week) => (
                <span key={week} className="px-1.5">
                  {week}
                </span>
              ))}
              <span className="text-right">Load</span>
            </div>
            {PEOPLE.map((person) => {
              const row = plan[person.id]
              const load = row.reduce((sum, week) => sum + days(week), 0) / (WEEKS.length * WEEK_DAYS)
              return (
                <div key={person.id} className={`grid items-center gap-1 border-t ${line} py-1.5`} style={columns}>
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Avatar fallback={initials(person.name)} size="sm" className="size-7! text-[0.625rem]!" />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{person.name}</span>
                      <span className={`block truncate ${faint}`}>{person.role}</span>
                    </span>
                  </span>
                  {row.map((week, i) => (
                    <WeekCell
                      key={WEEKS[i]}
                      week={week}
                      focus={focus}
                      label={`${person.name}, week of ${WEEKS[i]}`}
                      onChange={(next) =>
                        setPlan((before) => ({
                          ...before,
                          [person.id]: before[person.id].map((old, at) => (at === i ? next : old)),
                        }))
                      }
                    />
                  ))}
                  <span className={`text-right tabular-nums ${load > 1 ? 'text-(--td-danger)' : muted}`}>
                    {Math.round(load * 100)}%
                  </span>
                </div>
              )
            })}
          </div>
        </div>

        <div className={`flex flex-col gap-1 border-t ${line} p-3 @4xl:border-t-0 @4xl:border-l`}>
          <span className={`px-2 py-1 ${muted}`}>Projects, against their budget</span>
          {PROJECTS.map((project) => {
            const used = weeks.reduce((sum, week) => sum + (week[project.id] ?? 0), 0)
            const over = used > project.budget
            return (
              <button
                key={project.id}
                type="button"
                aria-pressed={focus === project.id}
                onClick={() => setFocus(focus === project.id ? null : project.id)}
                className="flex cursor-pointer flex-col gap-1.5 rounded-[min(var(--td-corner),0.5rem)] border-0 bg-transparent px-2 py-2 text-left text-(length:--td-small) text-(--td-text) outline-none hover:bg-(--td-text)/5 focus-visible:ring-2 focus-visible:ring-(--td-accent) aria-pressed:bg-(--td-text)/7"
              >
                <span className="flex items-center gap-2">
                  <span className="size-2 shrink-0 rounded-full" style={{ background: project.color }} />
                  <span className="min-w-0 flex-1 truncate font-medium">{project.name}</span>
                  <span className={`tabular-nums ${over ? 'text-(--td-danger)' : muted}`}>
                    {used} / {project.budget}d
                  </span>
                </span>
                <Progress value={used} max={project.budget} />
              </button>
            )
          })}
          <p className={`m-0 px-2 pt-1 leading-relaxed ${faint}`}>
            Press a week to change it. Press a project to see only its days.
          </p>
        </div>
      </div>
    </MiniApp>
  )
}

/* ── Kanban: cards dragged between columns, added in place, kept under a limit ── */

const COLUMNS = [
  { id: 'todo', label: 'To do' },
  { id: 'doing', label: 'In progress', limit: 3 },
  { id: 'review', label: 'In review', limit: 2 },
  { id: 'done', label: 'Done' },
] as const
type ColumnId = (typeof COLUMNS)[number]['id']

const Kind = { Feature: 'Feature', Bug: 'Bug', Chore: 'Chore' } as const
type Kind = (typeof Kind)[keyof typeof Kind]
const KIND_BADGE = { Feature: 'secondary', Bug: 'destructive', Chore: 'outline' } as const

interface Task {
  id: string
  title: string
  kind: Kind
  owner: string
  points: number
  column: ColumnId
}

const OWNERS = ['Kim Ito', 'Sam Rivera', 'Ada Park']
const TASKS: Task[] = [
  { id: 't1', title: 'Invoice export misses credit notes', kind: Kind.Bug, owner: 'Ada Park', points: 2, column: 'todo' },
  { id: 't2', title: 'Seat picker on the upgrade page', kind: Kind.Feature, owner: 'Sam Rivera', points: 5, column: 'todo' },
  { id: 't3', title: 'Move the job queue to the new region', kind: Kind.Chore, owner: 'Ada Park', points: 3, column: 'todo' },
  { id: 't4', title: 'Empty states for the reports page', kind: Kind.Feature, owner: 'Kim Ito', points: 2, column: 'todo' },
  { id: 't5', title: 'Saved filters on the leads table', kind: Kind.Feature, owner: 'Sam Rivera', points: 5, column: 'doing' },
  { id: 't6', title: 'Sign-in loop behind a proxy', kind: Kind.Bug, owner: 'Ada Park', points: 3, column: 'doing' },
  { id: 't7', title: 'New onboarding checklist', kind: Kind.Feature, owner: 'Kim Ito', points: 3, column: 'doing' },
  { id: 't8', title: 'Rate limits on the public API', kind: Kind.Chore, owner: 'Ada Park', points: 3, column: 'review' },
  { id: 't9', title: 'Dark mode for emails', kind: Kind.Feature, owner: 'Kim Ito', points: 2, column: 'done' },
  { id: 't10', title: 'Upgrade the charting library', kind: Kind.Chore, owner: 'Sam Rivera', points: 1, column: 'done' },
]

/** Where a dragged card would land: in a column, before a card or at its end. */
interface Slot {
  column: ColumnId
  before: string | null
}

function DropLine() {
  return <div aria-hidden className="h-0.5 rounded-full bg-(--td-accent)" />
}

export function KanbanBoard() {
  const [tasks, setTasks] = React.useState(TASKS)
  const [owners, setOwners] = React.useState<ReadonlySet<string>>(new Set())
  const [dragging, setDragging] = React.useState<string | null>(null)
  const [slot, setSlot] = React.useState<Slot | null>(null)
  const [adding, setAdding] = React.useState<ColumnId | null>(null)
  const [draft, setDraft] = React.useState('')
  const nextId = React.useRef(TASKS.length + 1)

  const move = (id: string, to: Slot) =>
    setTasks((before) => {
      const task = before.find((candidate) => candidate.id === id)
      if (!task || to.before === id) return before
      const rest = before.filter((candidate) => candidate.id !== id)
      const moved = { ...task, column: to.column }
      const at = to.before === null ? -1 : rest.findIndex((candidate) => candidate.id === to.before)
      if (at === -1) return [...rest, moved]
      return [...rest.slice(0, at), moved, ...rest.slice(at)]
    })
  const drop = () => {
    if (dragging && slot) move(dragging, slot)
    setDragging(null)
    setSlot(null)
  }
  const add = (column: ColumnId) => {
    const title = draft.trim()
    if (title) {
      const id = `t${nextId.current++}`
      setTasks((before) => [...before, { id, title, kind: Kind.Feature, owner: OWNERS[0], points: 1, column }])
    }
    setDraft('')
    if (!title) setAdding(null)
  }
  const shown = (task: Task) => owners.size === 0 || owners.has(task.owner)
  const open = tasks.filter((task) => task.column !== 'done')

  return (
    <MiniApp
      icon={<Flag size={16} />}
      title="Sprint board"
      note={`${open.reduce((sum, task) => sum + task.points, 0)} points open`}
      actions={
        <div role="group" aria-label="Show only" className="flex items-center gap-1">
          {OWNERS.map((owner) => {
            const on = owners.has(owner)
            return (
              <button
                key={owner}
                type="button"
                aria-pressed={on}
                title={owner}
                aria-label={`Only ${owner}`}
                onClick={() =>
                  setOwners((before) => {
                    const next = new Set(before)
                    if (on) next.delete(owner)
                    else next.add(owner)
                    return next
                  })
                }
                className={cn(
                  'cursor-pointer rounded-full border-0 bg-transparent p-0.5 outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-(--td-accent)',
                  on && 'ring-[1.5px] ring-(--td-text)',
                  owners.size > 0 && !on && 'opacity-45 hover:opacity-100',
                )}
              >
                <Avatar fallback={initials(owner)} size="sm" className="size-6! text-[0.625rem]!" />
              </button>
            )
          })}
        </div>
      }
      className="h-[40rem]"
    >
      <div className="flex min-h-0 flex-1 gap-3 overflow-x-auto p-3">
        {COLUMNS.map((column) => {
          const cards = tasks.filter((task) => task.column === column.id)
          const limit = 'limit' in column ? column.limit : undefined
          const over = limit !== undefined && cards.length > limit
          const target = slot?.column === column.id && dragging !== null
          return (
            <div
              key={column.id}
              onDragOver={(e) => {
                if (!dragging) return
                e.preventDefault()
                // Over the column but no card: the end of it.
                if (e.target === e.currentTarget || !(e.target as HTMLElement).closest('[data-card]')) {
                  if (slot?.column !== column.id || slot.before !== null) setSlot({ column: column.id, before: null })
                }
              }}
              onDrop={(e) => {
                e.preventDefault()
                drop()
              }}
              className={cn(
                'flex min-w-52 flex-1 basis-0 flex-col rounded-[min(var(--td-corner),0.75rem)] bg-(--td-text)/4 transition-colors',
                target && 'bg-(--td-text)/7',
              )}
            >
              <div className="flex h-10 shrink-0 items-center gap-2 px-3">
                <span className="font-medium">{column.label}</span>
                <span className={`tabular-nums ${over ? 'font-medium text-(--td-warning)' : faint}`}>
                  {cards.length}
                  {limit !== undefined && ` / ${limit}`}
                </span>
                {over && <Warning size={13} className="text-(--td-warning)" />}
                <Button
                  variant="ghost"
                  size="icon"
                  className="ml-auto size-6!"
                  aria-label={`Add a card to ${column.label}`}
                  onClick={() => {
                    setAdding(column.id)
                    setDraft('')
                  }}
                >
                  <Plus size={13} />
                </Button>
              </div>

              <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-2 pb-2">
                {cards.filter(shown).map((task) => (
                  <React.Fragment key={task.id}>
                    {target && slot.before === task.id && dragging !== task.id && <DropLine />}
                    <article
                      data-card=""
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.effectAllowed = 'move'
                        e.dataTransfer.setData('text/plain', task.id)
                        setDragging(task.id)
                      }}
                      onDragEnd={() => {
                        setDragging(null)
                        setSlot(null)
                      }}
                      onDragOver={(e) => {
                        if (!dragging) return
                        e.preventDefault()
                        const box = e.currentTarget.getBoundingClientRect()
                        const after = e.clientY > box.top + box.height / 2
                        const visible = cards.filter(shown)
                        const next = visible[visible.indexOf(task) + 1]
                        const before = after ? (next?.id ?? null) : task.id
                        if (slot?.column !== column.id || slot.before !== before) setSlot({ column: column.id, before })
                      }}
                      className={cn(
                        'group/card flex cursor-grab flex-col gap-2.5 rounded-[min(var(--td-corner),0.625rem)] bg-(--td-surface) p-3 shadow-[0_1px_2px_rgb(0_0_0/0.06)] ring-1 ring-(--td-text-muted)/15 transition-opacity active:cursor-grabbing',
                        dragging === task.id && 'opacity-35',
                      )}
                    >
                      <div className="flex items-start gap-2">
                        <span className={cn('min-w-0 flex-1 leading-snug', column.id === 'done' && `${muted} line-through`)}>
                          {task.title}
                        </span>
                        <Menu>
                          <MenuTrigger
                            render={
                              <Button
                                variant="ghost"
                                size="icon"
                                className="-mt-1 -mr-1 size-6! opacity-0 group-focus-within/card:opacity-100 group-hover/card:opacity-100 data-popup-open:opacity-100 [@media(hover:none)]:opacity-100"
                                aria-label={`Actions for ${task.title}`}
                              />
                            }
                          >
                            <DotsThree size={15} weight="bold" />
                          </MenuTrigger>
                          <MenuContent align="end">
                            <MenuGroup label="Move to">
                              {COLUMNS.filter((other) => other.id !== column.id).map((other) => (
                                <MenuItem key={other.id} onClick={() => move(task.id, { column: other.id, before: null })}>
                                  {other.label}
                                </MenuItem>
                              ))}
                            </MenuGroup>
                            <MenuGroup label="Assign to">
                              {OWNERS.filter((owner) => owner !== task.owner).map((owner) => (
                                <MenuItem
                                  key={owner}
                                  onClick={() =>
                                    setTasks((before) =>
                                      before.map((other) => (other.id === task.id ? { ...other, owner } : other)),
                                    )
                                  }
                                >
                                  {owner}
                                </MenuItem>
                              ))}
                            </MenuGroup>
                            <MenuSeparator />
                            <MenuItem
                              tone="danger"
                              icon={<Trash size={14} />}
                              onClick={() => setTasks((before) => before.filter((other) => other.id !== task.id))}
                            >
                              Delete
                            </MenuItem>
                          </MenuContent>
                        </Menu>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={KIND_BADGE[task.kind]}>{task.kind}</Badge>
                        <span className={`ml-auto tabular-nums ${faint}`}>{task.points} pt</span>
                        <Avatar fallback={initials(task.owner)} size="sm" className="size-5! text-[0.5625rem]!" />
                      </div>
                    </article>
                  </React.Fragment>
                ))}
                {target && slot.before === null && <DropLine />}
                {adding === column.id && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      add(column.id)
                    }}
                  >
                    <Input
                      autoFocus
                      aria-label={`New card in ${column.label}`}
                      placeholder="What needs doing? Enter adds it"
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
                {cards.length === 0 && adding !== column.id && !target && (
                  <span className={`px-1 py-2 ${faint}`}>Nothing here. Drag a card in.</span>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </MiniApp>
  )
}
