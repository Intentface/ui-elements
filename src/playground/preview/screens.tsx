import * as React from 'react'
import { Nav, Shell } from '@/components/app'
import {
  Bell,
  Buildings,
  ChartBar,
  Check,
  CheckCircle,
  DotsThree,
  Funnel,
  GearSix,
  House,
  Lock,
  MagnifyingGlass,
  Plus,
  Target,
  Trash,
  Users,
  Wallet,
  Warning,
} from '@/components/icons'
import {
  Avatar,
  Badge,
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Empty,
  Field,
  Input,
  Menu,
  MenuContent,
  MenuGroup,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  Pagination,
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
  Progress,
  RadioGroup,
  RadioGroupItem,
  Select,
  Separator,
  Slider,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
  ToggleGroup,
  ToggleGroupItem,
} from '@/components/view'
import { cn } from '@/lib/utils'

/* ──────────────────────────────────────
   Three more App UI screens, each a whole window as the CRM workspace is:
   a pipeline to filter and act on, a workspace's settings, and an upgrade in
   steps. They hold their own state and talk to nothing.
   ────────────────────────────────────── */

const muted = 'text-(--td-text-secondary)'
const faint = 'text-(--td-text-muted)'
const line = 'border-(--td-text-muted)/15'

/** The window a screen stands in: the theme's page, cut to a corner. */
function Window({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'h-[42rem] overflow-hidden rounded-[min(var(--td-corner),0.75rem)] ring-1 ring-(--td-text-muted)/25',
        className,
      )}
    >
      {children}
    </div>
  )
}

const initials = (name: string) =>
  name
    .split(' ')
    .map((word) => word[0])
    .slice(0, 2)
    .join('')

/* ── Pipeline: figures that follow the filters, a table to pick from, an action to confirm ── */

const Stage = { Lead: 'Lead', Qualified: 'Qualified', Proposal: 'Proposal' } as const
type Stage = (typeof Stage)[keyof typeof Stage]

/** How likely a deal at each stage is to close: what the forecast weighs by. */
const ODDS: Record<Stage, number> = { Lead: 0.2, Qualified: 0.5, Proposal: 0.8 }

interface Deal {
  id: string
  account: string
  owner: string
  stage: Stage
  /** In thousands of euros. */
  value: number
  health: number
  closes: string
}

const DEALS: Deal[] = [
  { id: 'd1', account: 'Northwind Freight', owner: 'Kim Ito', stage: Stage.Proposal, value: 84, health: 38, closes: '14 Mar' },
  { id: 'd2', account: 'Globex Energy', owner: 'Sam Rivera', stage: Stage.Proposal, value: 62, health: 44, closes: '21 Mar' },
  { id: 'd3', account: 'Initech', owner: 'Kim Ito', stage: Stage.Qualified, value: 38, health: 81, closes: '2 Apr' },
  { id: 'd4', account: 'Contoso Retail', owner: 'Ada Park', stage: Stage.Lead, value: 12, health: 67, closes: '18 Apr' },
  { id: 'd5', account: 'Umbrella Health', owner: 'Sam Rivera', stage: Stage.Qualified, value: 55, health: 72, closes: '9 Apr' },
  { id: 'd6', account: 'Hooli', owner: 'Ada Park', stage: Stage.Lead, value: 20, health: 90, closes: '30 Apr' },
  { id: 'd7', account: 'Stark Cargo', owner: 'Kim Ito', stage: Stage.Proposal, value: 120, health: 86, closes: '28 Mar' },
  { id: 'd8', account: 'Wayne Grid', owner: 'Sam Rivera', stage: Stage.Lead, value: 9, health: 31, closes: '6 May' },
  { id: 'd9', account: 'Wonka Foods', owner: 'Ada Park', stage: Stage.Qualified, value: 47, health: 64, closes: '11 Apr' },
  { id: 'd10', account: 'Polar Lines', owner: 'Kim Ito', stage: Stage.Qualified, value: 73, health: 77, closes: '4 Apr' },
  { id: 'd11', account: 'Medix', owner: 'Ada Park', stage: Stage.Proposal, value: 41, health: 58, closes: '25 Mar' },
]
const OWNERS = [...new Set(DEALS.map((deal) => deal.owner))]
const AT_RISK_BELOW = 50
const PAGE_SIZE = 6
const euros = (thousands: number) => `€${Math.round(thousands)}k`

function Figure({ label, value, note }: { label: string; value: string; note?: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1 rounded-[min(var(--td-corner),0.75rem)] bg-(--td-text)/4 px-4 py-3">
      <span className={muted}>{label}</span>
      <span className="font-(family-name:--td-heading-font) text-(length:--td-h3) leading-tight font-(--td-heading-weight) tabular-nums">
        {value}
      </span>
      {note && <span className={faint}>{note}</span>}
    </div>
  )
}

export function PipelineScreen() {
  const [deals, setDeals] = React.useState(DEALS)
  const [query, setQuery] = React.useState('')
  const [stages, setStages] = React.useState<string[]>(Object.values(Stage))
  const [owner, setOwner] = React.useState('all')
  const [riskOnly, setRiskOnly] = React.useState(false)
  const [minValue, setMinValue] = React.useState(0)
  const [page, setPage] = React.useState(1)
  const [picked, setPicked] = React.useState<ReadonlySet<string>>(new Set())
  const [confirming, setConfirming] = React.useState(false)

  const shown = deals.filter(
    (deal) =>
      deal.account.toLowerCase().includes(query.trim().toLowerCase()) &&
      stages.includes(deal.stage) &&
      (owner === 'all' || deal.owner === owner) &&
      (!riskOnly || deal.health < AT_RISK_BELOW) &&
      deal.value >= minValue,
  )
  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE))
  const current = Math.min(page, pages)
  const rows = shown.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)
  const chosen = shown.filter((deal) => picked.has(deal.id))
  const more = (riskOnly ? 1 : 0) + (minValue > 0 ? 1 : 0)
  const filtered = more > 0 || query !== '' || owner !== 'all' || stages.length < 3

  const open = shown.reduce((sum, deal) => sum + deal.value, 0)
  const weighted = shown.reduce((sum, deal) => sum + deal.value * ODDS[deal.stage], 0)
  const atRisk = shown.filter((deal) => deal.health < AT_RISK_BELOW)

  // Any filter change starts again from the first page.
  const filter =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value)
      setPage(1)
    }
  const pick = (ids: string[], on: boolean) =>
    setPicked((before) => {
      const next = new Set(before)
      for (const id of ids) {
        if (on) next.add(id)
        else next.delete(id)
      }
      return next
    })
  const reset = () => {
    setQuery('')
    setStages(Object.values(Stage))
    setOwner('all')
    setRiskOnly(false)
    setMinValue(0)
    setPage(1)
  }
  const move = (stage: Stage) => {
    const ids = new Set(chosen.map((deal) => deal.id))
    setDeals((before) => before.map((deal) => (ids.has(deal.id) ? { ...deal, stage } : deal)))
    setPicked(new Set())
  }

  return (
    <Window>
      <Shell>
        <Shell.Sidebar>
          <Shell.SidebarHeader>
            <Buildings size={16} />
            Acme Sales
          </Shell.SidebarHeader>
          <Nav aria-label="Main">
            <Nav.List>
              <Nav.Item value="home" icon={<House />}>
                Overview
              </Nav.Item>
              <Nav.Item value="pipeline" icon={<ChartBar />} active>
                Pipeline
              </Nav.Item>
              <Nav.Item value="forecast" icon={<Target />}>
                Forecast
              </Nav.Item>
              <Nav.Section>Teams</Nav.Section>
              <Nav.Item value="enterprise" icon={<Users />} count={5}>
                Enterprise
              </Nav.Item>
              <Nav.Item value="mid" icon={<Users />} count={6}>
                Mid-market
              </Nav.Item>
            </Nav.List>
          </Nav>
        </Shell.Sidebar>
        <Shell.Viewport>
          <Shell.Page>
            <Shell.Header>
              <strong className="min-w-0 flex-1 truncate">Pipeline</strong>
              <span className={faint}>Q1, closing by May</span>
              <Button size="sm">
                <Plus size={14} />
                New deal
              </Button>
            </Shell.Header>

            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
              <div className="flex flex-wrap gap-3">
                <Figure label="Open" value={euros(open)} note={`${shown.length} deals`} />
                <Figure label="Weighted forecast" value={euros(weighted)} note="By stage odds" />
                <Figure
                  label="At risk"
                  value={String(atRisk.length)}
                  note={atRisk.length > 0 ? `${euros(atRisk.reduce((sum, deal) => sum + deal.value, 0))} of the open value` : 'Nothing to chase'}
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-44 flex-1">
                  <MagnifyingGlass
                    size={15}
                    className={`pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 ${faint}`}
                  />
                  <Input
                    aria-label="Search accounts"
                    placeholder="Search accounts"
                    value={query}
                    onChange={(e) => filter(setQuery)(e.target.value)}
                    className="w-full pl-9!"
                  />
                </div>
                <ToggleGroup
                  type="multiple"
                  value={stages}
                  onValueChange={(value) => filter(setStages)(value as string[])}
                >
                  {Object.values(Stage).map((stage) => (
                    <ToggleGroupItem key={stage} value={stage}>
                      {stage}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
                <div className="w-40">
                  <Select
                    value={owner}
                    onValueChange={filter(setOwner)}
                    options={[
                      { value: 'all', label: 'Every owner' },
                      ...OWNERS.map((name) => ({ value: name, label: name })),
                    ]}
                  />
                </div>
                <Popover>
                  <PopoverTrigger render={<Button variant="outline" />}>
                    <Funnel size={14} />
                    More
                    {more > 0 && <Badge>{more}</Badge>}
                  </PopoverTrigger>
                  <PopoverContent align="end" className="w-72">
                    <PopoverTitle>More filters</PopoverTitle>
                    <div className="flex flex-col gap-4">
                      <Slider
                        label="Worth at least"
                        max={100}
                        step={5}
                        value={minValue}
                        readout={euros}
                        onChange={filter(setMinValue)}
                      />
                      <Switch label="At risk only" checked={riskOnly} onChange={filter(setRiskOnly)} />
                    </div>
                  </PopoverContent>
                </Popover>
                {filtered && (
                  <Button variant="ghost" onClick={reset}>
                    Reset
                  </Button>
                )}
              </div>

              {rows.length === 0 ? (
                <Empty title="No deals match" description="Loosen a filter to see more.">
                  <Button variant="outline" size="sm" onClick={reset}>
                    Clear filters
                  </Button>
                </Empty>
              ) : (
                // The shell's small type, as everything else on the page.
                <Table className="[&_td]:text-(length:--td-small)! [&_th]:text-(length:--td-small)!">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10">
                        <Checkbox
                          checked={rows.every((deal) => picked.has(deal.id))}
                          onChange={(on) => pick(rows.map((deal) => deal.id), on)}
                        />
                      </TableHead>
                      <TableHead>Account</TableHead>
                      <TableHead>Owner</TableHead>
                      <TableHead>Stage</TableHead>
                      <TableHead>Health</TableHead>
                      <TableHead>Closes</TableHead>
                      <TableHead className="text-right!">Value</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((deal) => (
                      <TableRow key={deal.id}>
                        <TableCell>
                          <Checkbox checked={picked.has(deal.id)} onChange={(on) => pick([deal.id], on)} />
                        </TableCell>
                        <TableCell>
                          <span className="flex items-center gap-2.5">
                            <Avatar
                              fallback={initials(deal.account)}
                              size="sm"
                              className="size-6! text-[0.625rem]!"
                            />
                            <span className="truncate font-medium">{deal.account}</span>
                            {deal.health < AT_RISK_BELOW && <Badge variant="warning">At risk</Badge>}
                          </span>
                        </TableCell>
                        <TableCell className={muted}>{deal.owner}</TableCell>
                        <TableCell>
                          <Badge variant="secondary">{deal.stage}</Badge>
                        </TableCell>
                        <TableCell>
                          <span className="flex items-center gap-2">
                            <Progress value={deal.health} className="w-14" />
                            <span className="tabular-nums">{deal.health}</span>
                          </span>
                        </TableCell>
                        <TableCell className={muted}>{deal.closes}</TableCell>
                        <TableCell className="text-right! tabular-nums">{euros(deal.value)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>

            <div className={`flex flex-wrap items-center gap-2 border-t ${line} px-4 py-2`}>
              {chosen.length === 0 ? (
                <span className={`mr-auto ${faint}`}>
                  {shown.length} of {deals.length} deals
                </span>
              ) : (
                <>
                  <span className="mr-auto">
                    {chosen.length} selected, {euros(chosen.reduce((sum, deal) => sum + deal.value, 0))}
                  </span>
                  <Menu>
                    <MenuTrigger render={<Button variant="outline" size="sm" />}>Move to</MenuTrigger>
                    <MenuContent side="top" align="end">
                      <MenuGroup label="Stage">
                        {Object.values(Stage).map((stage) => (
                          <MenuItem key={stage} onClick={() => move(stage)}>
                            {stage}
                          </MenuItem>
                        ))}
                      </MenuGroup>
                      <MenuSeparator />
                      <MenuItem tone="danger" icon={<Trash size={14} />} onClick={() => setConfirming(true)}>
                        Archive
                      </MenuItem>
                    </MenuContent>
                  </Menu>
                  <Button variant="destructive" size="sm" onClick={() => setConfirming(true)}>
                    Archive
                  </Button>
                </>
              )}
              <Pagination page={current} totalPages={pages} onPageChange={setPage} />
            </div>
          </Shell.Page>
        </Shell.Viewport>
      </Shell>

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Archive {chosen.length} {chosen.length === 1 ? 'deal' : 'deals'}?
            </DialogTitle>
            <DialogDescription>
              {chosen.map((deal) => deal.account).join(', ')} will leave every open list. You can restore them
              from the archive.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                const ids = new Set(chosen.map((deal) => deal.id))
                setDeals((before) => before.filter((deal) => !ids.has(deal.id)))
                setPicked(new Set())
                setConfirming(false)
              }}
            >
              Archive
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Window>
  )
}

/* ── Settings: sections in a sidebar, a row per setting, changes held until saved ── */

const SETTINGS = {
  name: 'Sales workspace',
  about: 'Pipeline, renewals and forecasts for the EMEA team.',
  region: 'eu',
  weekStart: 'mon',
  digest: true,
  mentions: true,
  risk: false,
  cadence: 'weekly',
  threshold: 60,
  twoFactor: true,
  session: '30',
}
type Settings = typeof SETTINGS
type Set = <K extends keyof Settings>(key: K, value: Settings[K]) => void

const Role = { Owner: 'owner', Admin: 'admin', Member: 'member' } as const
type Role = (typeof Role)[keyof typeof Role]
const ROLES = [
  { value: Role.Owner, label: 'Owner' },
  { value: Role.Admin, label: 'Admin' },
  { value: Role.Member, label: 'Member' },
]

interface Member {
  email: string
  name: string
  role: Role
  pending?: boolean
}
const MEMBERS: Member[] = [
  { email: 'kim@acme.example', name: 'Kim Ito', role: Role.Owner },
  { email: 'sam@acme.example', name: 'Sam Rivera', role: Role.Admin },
  { email: 'ada@acme.example', name: 'Ada Park', role: Role.Member },
  { email: 'noor@acme.example', name: 'Noor Haddad', role: Role.Member },
]

/** One setting: what it is on the left, its control on the right. */
function Setting({
  title,
  description,
  children,
  stacked,
}: {
  title: string
  description?: string
  children: React.ReactNode
  /** The control takes a row of its own under the words. */
  stacked?: boolean
}) {
  return (
    <div
      className={cn(
        `flex gap-x-8 gap-y-3 border-b ${line} py-4 last:border-b-0`,
        stacked ? 'flex-col' : 'flex-wrap items-center justify-between',
      )}
    >
      <div className="max-w-sm min-w-48 flex-1">
        <div className="font-medium">{title}</div>
        {description && <div className={`mt-0.5 ${muted}`}>{description}</div>}
      </div>
      <div className={stacked ? undefined : 'w-64 max-w-full'}>{children}</div>
    </div>
  )
}

/** A switch's row: the control hugs the right edge. */
function Toggle({
  title,
  description,
  checked,
  onChange,
}: {
  title: string
  description: string
  checked: boolean
  onChange: (on: boolean) => void
}) {
  return (
    <div className={`flex items-center justify-between gap-8 border-b ${line} py-4 last:border-b-0`}>
      <div className="min-w-0">
        <div className="font-medium">{title}</div>
        <div className={`mt-0.5 ${muted}`}>{description}</div>
      </div>
      <Switch checked={checked} onChange={onChange} />
    </div>
  )
}

function General({ draft, set, nameError }: { draft: Settings; set: Set; nameError?: string }) {
  const [deleting, setDeleting] = React.useState(false)
  const [typed, setTyped] = React.useState('')
  return (
    <>
      <Setting title="Name" description="What people see when they are invited.">
        <Field error={nameError}>
          <Input aria-label="Name" value={draft.name} onChange={(e) => set('name', e.target.value)} />
        </Field>
      </Setting>
      <Setting title="About" description="One or two lines, shown on the workspace's front page." stacked>
        <Textarea aria-label="About" rows={3} value={draft.about} onChange={(e) => set('about', e.target.value)} />
      </Setting>
      <Setting title="Data region" description="Where records are kept. Moving takes about a day.">
        <Select
          value={draft.region}
          onValueChange={(value) => set('region', value)}
          options={[
            { value: 'eu', label: 'Europe (Frankfurt)' },
            { value: 'us', label: 'United States (Virginia)' },
            { value: 'ap', label: 'Asia Pacific (Singapore)' },
          ]}
        />
      </Setting>
      <Setting title="Week starts on" description="For calendars and weekly figures.">
        <ToggleGroup
          type="single"
          value={draft.weekStart}
          className="w-full"
          onValueChange={(value) => typeof value === 'string' && value && set('weekStart', value)}
        >
          <ToggleGroupItem value="mon" className="flex-1">
            Monday
          </ToggleGroupItem>
          <ToggleGroupItem value="sun" className="flex-1">
            Sunday
          </ToggleGroupItem>
        </ToggleGroup>
      </Setting>
      <Setting title="Delete workspace" description="Every list, record and member goes with it. This cannot be undone.">
        <Button variant="destructive" onClick={() => setDeleting(true)}>
          Delete workspace…
        </Button>
      </Setting>

      <Dialog
        open={deleting}
        onOpenChange={(open) => {
          setDeleting(open)
          setTyped('')
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete {draft.name}?</DialogTitle>
            <DialogDescription>Type the workspace's name to confirm.</DialogDescription>
          </DialogHeader>
          <Input
            aria-label="Workspace name"
            placeholder={draft.name}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleting(false)}>
              Cancel
            </Button>
            <Button variant="destructive" disabled={typed !== draft.name} onClick={() => setDeleting(false)}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

function Notifications({ draft, set }: { draft: Settings; set: Set }) {
  return (
    <>
      <Toggle
        title="Pipeline digest"
        description="What moved, what closed and what stalled."
        checked={draft.digest}
        onChange={(on) => set('digest', on)}
      />
      <Toggle
        title="Mentions"
        description="When someone names you in a note or a thread."
        checked={draft.mentions}
        onChange={(on) => set('mentions', on)}
      />
      <Toggle
        title="Accounts at risk"
        description="When an account's health drops under the line below."
        checked={draft.risk}
        onChange={(on) => set('risk', on)}
      />
      <Setting title="Digest arrives" description="In your own time zone, at 08:00.">
        <RadioGroup value={draft.cadence} onValueChange={(value) => set('cadence', value)}>
          <RadioGroupItem value="daily" label="Every morning" />
          <RadioGroupItem value="weekly" label="Mondays" />
          <RadioGroupItem value="monthly" label="First of the month" />
        </RadioGroup>
      </Setting>
      <Setting title="At risk below" description="An account's health, from 0 to 100." stacked>
        <Slider label="Health" value={draft.threshold} step={5} onChange={(value) => set('threshold', value)} />
      </Setting>
    </>
  )
}

function Security({ draft, set }: { draft: Settings; set: Set }) {
  return (
    <>
      <Toggle
        title="Two-step sign-in"
        description="Everyone confirms with a code or a key after their password."
        checked={draft.twoFactor}
        onChange={(on) => set('twoFactor', on)}
      />
      <Setting title="Sign out after" description="Of no activity, on every device.">
        <Select
          value={draft.session}
          onValueChange={(value) => set('session', value)}
          options={[
            { value: '7', label: '7 days' },
            { value: '30', label: '30 days' },
            { value: '90', label: '90 days' },
          ]}
        />
      </Setting>
    </>
  )
}

function Members() {
  const [members, setMembers] = React.useState(MEMBERS)
  const [email, setEmail] = React.useState('')
  const [role, setRole] = React.useState<Role>(Role.Member)
  const valid = /^\S+@\S+\.\S+$/.test(email) && !members.some((member) => member.email === email)
  const invite = () => {
    if (!valid) return
    setMembers((before) => [...before, { email, name: email.split('@')[0], role, pending: true }])
    setEmail('')
  }
  return (
    <>
      <form
        className={`flex flex-wrap items-center gap-2 border-b ${line} py-4`}
        onSubmit={(e) => {
          e.preventDefault()
          invite()
        }}
      >
        <Input
          type="email"
          aria-label="Email to invite"
          placeholder="name@company.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="min-w-48 flex-1"
        />
        <div className="w-32">
          <Select value={role} onValueChange={(value) => setRole(value as Role)} options={ROLES.slice(1)} />
        </div>
        <Button type="submit" disabled={!valid}>
          Invite
        </Button>
      </form>
      {members.map((member) => (
        <div key={member.email} className={`flex items-center gap-3 border-b ${line} py-3 last:border-b-0`}>
          <Avatar fallback={initials(member.name).toUpperCase()} size="sm" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 font-medium">
              <span className="truncate">{member.name}</span>
              {member.pending && <Badge variant="secondary">Invited</Badge>}
            </div>
            <div className={`truncate ${muted}`}>{member.email}</div>
          </div>
          <div className="w-32">
            <Select
              value={member.role}
              disabled={member.role === Role.Owner}
              onValueChange={(value) =>
                setMembers((before) =>
                  before.map((other) => (other.email === member.email ? { ...other, role: value as Role } : other)),
                )
              }
              options={member.role === Role.Owner ? ROLES : ROLES.slice(1)}
            />
          </div>
          <Menu>
            <MenuTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-7!"
                  disabled={member.role === Role.Owner}
                  aria-label={`Actions for ${member.name}`}
                />
              }
            >
              <DotsThree size={16} weight="bold" />
            </MenuTrigger>
            <MenuContent align="end">
              {member.pending && <MenuItem>Send the invitation again</MenuItem>}
              <MenuItem
                tone="danger"
                icon={<Trash size={14} />}
                onClick={() => setMembers((before) => before.filter((other) => other.email !== member.email))}
              >
                Remove
              </MenuItem>
            </MenuContent>
          </Menu>
        </div>
      ))}
    </>
  )
}

const SECTIONS = [
  { id: 'general', label: 'General', note: 'What the workspace is called and where it lives.', icon: <GearSix /> },
  { id: 'members', label: 'Members', note: 'Who can open the workspace, and what they can change.', icon: <Users /> },
  { id: 'notifications', label: 'Notifications', note: 'What reaches your inbox, and how often.', icon: <Bell /> },
  { id: 'security', label: 'Security', note: 'How people sign in.', icon: <Lock /> },
] as const
type SectionId = (typeof SECTIONS)[number]['id']

export function SettingsScreen() {
  const [section, setSection] = React.useState<SectionId>('general')
  const [saved, setSaved] = React.useState<Settings>(SETTINGS)
  const [draft, setDraft] = React.useState<Settings>(SETTINGS)
  const [justSaved, setJustSaved] = React.useState(false)
  const set: Set = (key, value) => {
    setDraft((before) => ({ ...before, [key]: value }))
    setJustSaved(false)
  }
  const dirty = (Object.keys(draft) as (keyof Settings)[]).some((key) => draft[key] !== saved[key])
  const nameError = draft.name.trim() === '' ? 'A workspace needs a name.' : undefined
  const open = SECTIONS.find((candidate) => candidate.id === section) ?? SECTIONS[0]

  return (
    <Window>
      <Shell>
        <Shell.Sidebar>
          <Shell.SidebarHeader>
            <GearSix size={16} />
            Settings
          </Shell.SidebarHeader>
          <Nav aria-label="Settings">
            <Nav.List>
              <Nav.Section>Workspace</Nav.Section>
              {SECTIONS.map((item) => (
                <Nav.Item
                  key={item.id}
                  value={item.id}
                  icon={item.icon}
                  active={item.id === section}
                  onClick={() => setSection(item.id)}
                >
                  {item.label}
                </Nav.Item>
              ))}
              <Nav.Item value="billing" icon={<Wallet />} disabled>
                Billing
              </Nav.Item>
            </Nav.List>
          </Nav>
        </Shell.Sidebar>
        <Shell.Viewport>
          <Shell.Page>
            <Shell.Header>
              <strong className="min-w-0 flex-1 truncate">{open.label}</strong>
              {justSaved && !dirty && (
                <span className={`flex items-center gap-1.5 ${muted}`}>
                  <CheckCircle size={15} weight="fill" className="text-(--td-success)" />
                  Saved
                </span>
              )}
              {dirty && (
                <>
                  <span className={`flex items-center gap-1.5 ${muted}`}>
                    <Warning size={14} className="text-(--td-warning)" />
                    Unsaved changes
                  </span>
                  <Button variant="ghost" size="sm" onClick={() => setDraft(saved)}>
                    Discard
                  </Button>
                  <Button
                    size="sm"
                    disabled={nameError !== undefined}
                    onClick={() => {
                      setSaved(draft)
                      setJustSaved(true)
                    }}
                  >
                    Save
                  </Button>
                </>
              )}
            </Shell.Header>
            <div className="min-h-0 flex-1 overflow-y-auto">
              <div className="mx-auto max-w-2xl px-6 py-6">
                <h2 className="m-0 font-(family-name:--td-heading-font) text-(length:--td-h3) leading-tight font-(--td-heading-weight)">
                  {open.label}
                </h2>
                <p className={`mt-1 mb-2 ${muted}`}>{open.note}</p>
                {section === 'general' && <General draft={draft} set={set} nameError={nameError} />}
                {section === 'members' && <Members />}
                {section === 'notifications' && <Notifications draft={draft} set={set} />}
                {section === 'security' && <Security draft={draft} set={set} />}
              </div>
            </div>
          </Shell.Page>
        </Shell.Viewport>
      </Shell>
    </Window>
  )
}

/* ── Upgrade: steps on the left, the order adding up on the right ── */

const PLANS = [
  { id: 'team', name: 'Team', price: 12, blurb: 'For one team working in the open.', has: ['Shared views', 'Comments and mentions', '90 days of history'] },
  { id: 'business', name: 'Business', price: 24, blurb: 'For a company with rules to keep.', has: ['Roles and permissions', 'Audit log', 'Single sign-on'] },
] as const
type PlanId = (typeof PLANS)[number]['id']
const STEPS = ['Plan', 'Details', 'Review'] as const
const YEARLY_OFF = 0.2

function Stepper({ step }: { step: number }) {
  return (
    <ol className="m-0 flex list-none items-center gap-2 p-0">
      {STEPS.map((label, i) => (
        <li key={label} className="flex items-center gap-2" aria-current={i === step ? 'step' : undefined}>
          {i > 0 && <span className={`h-px w-6 ${i <= step ? 'bg-(--td-text)' : 'bg-(--td-text-muted)/30'}`} />}
          <span
            className={cn(
              'grid size-5 place-items-center rounded-full text-[0.6875rem] font-medium tabular-nums',
              i < step && 'bg-(--td-text) text-(--td-bg)',
              i === step && 'ring-[1.5px] ring-(--td-text)',
              i > step && `ring-1 ring-(--td-text-muted)/40 ${faint}`,
            )}
          >
            {i < step ? <Check size={11} weight="bold" /> : i + 1}
          </span>
          <span className={i === step ? 'font-medium' : muted}>{label}</span>
        </li>
      ))}
    </ol>
  )
}

export function UpgradeScreen() {
  const [step, setStep] = React.useState(0)
  const [plan, setPlan] = React.useState<PlanId>('team')
  const [seats, setSeats] = React.useState(8)
  const [billing, setBilling] = React.useState('yearly')
  const [company, setCompany] = React.useState('Acme Oy')
  const [email, setEmail] = React.useState('')
  const [touched, setTouched] = React.useState(false)
  const [agreed, setAgreed] = React.useState(false)
  const [done, setDone] = React.useState(false)

  const chosen = PLANS.find((candidate) => candidate.id === plan) ?? PLANS[0]
  const yearly = billing === 'yearly'
  const list = chosen.price * seats
  const off = yearly ? list * YEARLY_OFF : 0
  const monthly = list - off
  const emailError = /^\S+@\S+\.\S+$/.test(email) ? undefined : 'Enter the address invoices go to.'
  const blocked = (step === 1 && emailError !== undefined) || (step === 2 && !agreed)
  const money = (amount: number) => `€${amount.toFixed(0)}`

  if (done) {
    return (
      <Window className="grid place-items-center bg-(--td-bg) text-(length:--td-small)">
        <Empty
          icon={<CheckCircle size={36} weight="fill" className="text-(--td-success)" />}
          title={`${chosen.name} is yours`}
          description={`${seats} seats, ${money(monthly)} a month. A receipt is on its way to ${email}.`}
        >
          <Button
            variant="outline"
            onClick={() => {
              setDone(false)
              setStep(0)
              setAgreed(false)
            }}
          >
            Start over
          </Button>
        </Empty>
      </Window>
    )
  }

  return (
    <Window className="flex bg-(--td-bg) text-(length:--td-small) text-(--td-text)">
      <div className="flex min-w-0 flex-1 flex-col">
        <header className={`flex h-12 shrink-0 items-center justify-between gap-4 border-b ${line} px-6`}>
          <strong>Upgrade the workspace</strong>
          <Stepper step={step} />
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto flex max-w-xl flex-col gap-5 px-6 py-7">
            {step === 0 && (
              <>
                <div role="radiogroup" aria-label="Plan" className="grid gap-3 @2xl:grid-cols-2">
                  {PLANS.map((candidate) => {
                    const on = candidate.id === plan
                    return (
                      <button
                        key={candidate.id}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => setPlan(candidate.id)}
                        className={cn(
                          'flex cursor-pointer flex-col gap-3 rounded-[min(var(--td-corner),0.875rem)] border-0 bg-transparent p-4 text-left text-(length:--td-small) text-(--td-text) outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-(--td-accent)',
                          on
                            ? 'bg-(--td-text)/4 ring-[1.5px] ring-(--td-text)'
                            : 'ring-1 ring-(--td-text-muted)/30 hover:ring-(--td-text-muted)/60',
                        )}
                      >
                        <span className="flex items-center justify-between gap-2">
                          <span className="font-(family-name:--td-heading-font) text-(length:--td-body) font-(--td-heading-weight)">
                            {candidate.name}
                          </span>
                          <span
                            className={cn(
                              'grid size-4 place-items-center rounded-full',
                              on ? 'bg-(--td-text) text-(--td-bg)' : 'ring-1 ring-(--td-text-muted)/50',
                            )}
                          >
                            {on && <Check size={10} weight="bold" />}
                          </span>
                        </span>
                        <span>
                          <span className="font-(family-name:--td-heading-font) text-(length:--td-h3) font-(--td-heading-weight) tabular-nums">
                            €{candidate.price}
                          </span>{' '}
                          <span className={muted}>a seat, monthly</span>
                        </span>
                        <span className={muted}>{candidate.blurb}</span>
                        <span className="flex flex-col gap-1.5">
                          {candidate.has.map((feature) => (
                            <span key={feature} className="flex items-center gap-2">
                              <Check size={12} weight="bold" className="text-(--td-success)" />
                              {feature}
                            </span>
                          ))}
                        </span>
                      </button>
                    )
                  })}
                </div>
                <Slider label="Seats" min={1} max={50} value={seats} readout={(n) => `${n}`} onChange={setSeats} />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-medium">Billing</div>
                    <div className={muted}>Paying for the year takes 20% off.</div>
                  </div>
                  <ToggleGroup
                    type="single"
                    value={billing}
                    onValueChange={(value) => typeof value === 'string' && value && setBilling(value)}
                  >
                    <ToggleGroupItem value="monthly">Monthly</ToggleGroupItem>
                    <ToggleGroupItem value="yearly">Yearly</ToggleGroupItem>
                  </ToggleGroup>
                </div>
              </>
            )}
            {step === 1 && (
              <>
                <Field label="Company">
                  <Input value={company} onChange={(e) => setCompany(e.target.value)} />
                </Field>
                <Field label="Billing email" error={touched ? emailError : undefined}>
                  <Input
                    type="email"
                    placeholder="finance@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    onBlur={() => setTouched(true)}
                  />
                </Field>
                <div className="grid gap-4 @2xl:grid-cols-2">
                  <Field label="Country">
                    <Select
                      defaultValue="fi"
                      options={[
                        { value: 'fi', label: 'Finland' },
                        { value: 'se', label: 'Sweden' },
                        { value: 'de', label: 'Germany' },
                      ]}
                    />
                  </Field>
                  <Field label="Purchase order" description="Optional. Printed on the invoice.">
                    <Input placeholder="PO-0000" />
                  </Field>
                </div>
              </>
            )}
            {step === 2 && (
              <>
                <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-8 gap-y-2.5">
                  {(
                    [
                      ['Plan', `${chosen.name}, ${seats} seats`],
                      ['Billed', yearly ? 'Yearly' : 'Monthly'],
                      ['Company', company],
                      ['Invoices to', email],
                    ] as const
                  ).map(([label, value]) => (
                    <React.Fragment key={label}>
                      <dt className={muted}>{label}</dt>
                      <dd className="m-0">{value}</dd>
                    </React.Fragment>
                  ))}
                </dl>
                <Separator />
                <Checkbox label="I can buy this for my company" checked={agreed} onChange={setAgreed} />
              </>
            )}
          </div>
        </div>

        <footer className={`flex shrink-0 items-center justify-between border-t ${line} px-6 py-3`}>
          <Button variant="ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>
            Back
          </Button>
          <Button
            disabled={blocked}
            onClick={() => {
              if (step === STEPS.length - 1) setDone(true)
              else setStep(step + 1)
            }}
          >
            {step === STEPS.length - 1 ? `Pay ${money(yearly ? monthly * 12 : monthly)}` : 'Continue'}
          </Button>
        </footer>
      </div>

      <aside className={`hidden w-72 shrink-0 flex-col gap-4 border-l ${line} bg-(--td-text)/4 p-6 @3xl:flex`}>
        <span className={muted}>Your order</span>
        <div>
          <div className="font-(family-name:--td-heading-font) text-(length:--td-body) font-(--td-heading-weight)">
            {chosen.name}
          </div>
          <div className={muted}>{chosen.blurb}</div>
        </div>
        <Separator />
        <dl className="m-0 grid grid-cols-[1fr_auto] gap-y-2 tabular-nums">
          <dt className={muted}>
            {seats} seats × €{chosen.price}
          </dt>
          <dd className="m-0 text-right">{money(list)}</dd>
          {yearly && (
            <>
              <dt className={muted}>Yearly, 20% off</dt>
              <dd className="m-0 text-right text-(--td-success)">−{money(off)}</dd>
            </>
          )}
        </dl>
        <Separator />
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-medium">A month</span>
          <span className="font-(family-name:--td-heading-font) text-(length:--td-h2) leading-none font-(--td-heading-weight) tabular-nums">
            {money(monthly)}
          </span>
        </div>
        <span className={faint}>
          {yearly ? `${money(monthly * 12)} billed once a year.` : 'Billed every month. Cancel any time.'}
        </span>
      </aside>
    </Window>
  )
}
