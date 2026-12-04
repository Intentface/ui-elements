import * as React from 'react'
import { GenUiView } from '@/components/genui/genui-view'
import {
  ArrowClockwise,
  CalendarBlank,
  Check,
  Target,
  Warning,
} from '@/components/icons'
import {
  Avatar,
  Button,
  Count,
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
   and a resource planner (the kanban board is kanban.tsx). Each holds its own state and talks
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

/**
 * A headline number. Each of its lines is one line whatever it says, so a
 * value changing under a slider never changes the size of the card.
 */
function Figure({ label, value, note, tone }: { label: string; value: string; note?: string; tone?: 'danger' | 'success' }) {
  return (
    <div className="flex min-w-[11rem] flex-1 flex-col gap-1 rounded-[min(var(--td-corner),0.75rem)] bg-(--td-text)/4 px-4 py-3 whitespace-nowrap">
      <span className={muted}>{label}</span>
      <span
        className={cn(
          `${heading} text-(length:--td-h3) leading-tight tabular-nums transition-colors duration-300`,
          tone === 'danger' && 'text-(--td-danger)',
          tone === 'success' && 'text-(--td-success)',
        )}
      >
        <Count>{value}</Count>
      </span>
      {note && <Count className={faint}>{note}</Count>}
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
    monthly: year[11].revenue,
    cash: year[11].cash,
    evenAt,
    dryAt,
  }
}

const k = (thousands: number) =>
  Math.abs(thousands) >= 1000 ? `€${(thousands / 1000).toFixed(2)}m` : `€${Math.round(thousands)}k`
/** Which of the two years a month of the projection falls in. */
const yearOf = (index: number) => (index >= 12 ? 'Next year' : 'This year')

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

/** What the planner is drawn from: where the company starts, what it costs, and the three scenarios. */
export const SCENARIO_DATA = { start: START, costs: COST, scenarios: SCENARIOS }

export function ScenarioPlanner() {
  const [all, setAll] = React.useState<Record<ScenarioId, Assumptions>>(SCENARIOS)
  const [id, setId] = React.useState<ScenarioId>('base')
  const a = all[id]
  const set = (patch: Partial<Assumptions>) => setAll((before) => ({ ...before, [id]: { ...before[id], ...patch } }))
  const result = project(a)
  const months = React.useMemo(() => ({ months: result.rows }), [JSON.stringify(result.rows)])
  // The chart is the costly part to draw: it comes a moment after the slider
  // and the figures when the hand moves faster than it can be drawn.
  const data = React.useDeferredValue(months)
  const preset = SCENARIOS[id]
  const edited = (['growth', 'churn', 'price', 'hires'] as const).some((key) => a[key] !== preset[key])

  return (
    <MiniApp
      icon={<Target size={16} />}
      title="Scenario planner"
      note="Next year, month by month"
      actions={
        <>
          {/* Always there, so the header is the same size edited or not. */}
          <Button variant="ghost" size="sm" className={edited ? undefined : 'invisible'} onClick={() => set(preset)}>
            <ArrowClockwise size={13} />
            Reset
          </Button>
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
            <Figure label="ARR in December" value={k(result.arr)} note={`${k(result.monthly)} a month`} />
            <Figure
              label="Breaks even"
              value={result.evenAt === -1 ? 'Not yet' : MONTHS[result.evenAt % 12]}
              note={result.evenAt === -1 ? 'Not within two years' : yearOf(result.evenAt)}
              tone={result.evenAt === -1 ? 'danger' : undefined}
            />
            <Figure
              label="Cash"
              value={result.dryAt === -1 ? k(result.cash) : `Out in ${MONTHS[result.dryAt % 12]}`}
              note={result.dryAt === -1 ? 'Left in December' : yearOf(result.dryAt)}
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
                  className={`grid cursor-pointer grid-cols-[1fr_repeat(3,minmax(0,7rem))] items-center gap-3 border-0 border-b ${line} bg-transparent px-2 py-2 text-left text-(length:--td-small) whitespace-nowrap text-(--td-text) outline-none last:border-b-0 hover:bg-(--td-text)/4 focus-visible:bg-(--td-text)/6 aria-pressed:bg-(--td-text)/6`}
                >
                  <span className="font-medium">{SCENARIOS[key].label}</span>
                  <span className="text-right tabular-nums">
                    <Count>{k(other.arr)}</Count>
                  </span>
                  <span className={`text-right ${muted}`}>
                    <Count>
                      {other.evenAt === -1 ? 'No break-even' : `Even ${other.evenAt >= 12 ? 'next' : 'in'} ${MONTHS[other.evenAt % 12]}`}
                    </Count>
                  </span>
                  <span
                    className={`text-right tabular-nums transition-colors duration-300 ${other.dryAt === -1 ? muted : 'text-(--td-danger)'}`}
                  >
                    <Count>
                      {other.dryAt === -1 ? `${k(other.cash)} left` : `Dry ${other.dryAt >= 12 ? 'next' : 'in'} ${MONTHS[other.dryAt % 12]}`}
                    </Count>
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

/** What the planner is drawn from: the team, the projects and their budgets, and who is on what each week. */
export const RESOURCE_DATA = { weeks: WEEKS, people: PEOPLE, projects: PROJECTS, plan: PLAN }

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
              <Count>{`${Math.round((planned / capacity) * 100)}% of the team's time is planned`}</Count>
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
                    <Count>{`${Math.round(load * 100)}%`}</Count>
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
                    <Count>{`${used} / ${project.budget}d`}</Count>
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
