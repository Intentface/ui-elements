import * as React from 'react'
import {
  Buildings,
  CaretDown,
  ChartBar,
  ChatCircleText,
  Clock,
  Copy,
  DotsThree,
  File,
  FileText,
  Flag,
  Folder,
  House,
  MapPin,
  PencilSimple,
  Plus,
  Table,
  Tag,
  Trash,
  Tray,
  User,
  Users,
  VideoCamera,
} from '@/components/icons'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardHero,
  CardMedia,
  CardTitle,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  Combobox,
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuGroup,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuSub,
  MenuSubTrigger,
  MenuTrigger,
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
  Progress,
} from '@/components/view'
import type { ComponentName } from '@/components/component-props'
import { dayKey, shiftDays } from '@shared/lib/genui/calendar'
import { Size } from '@shared/lib/genui/catalog'
import { InitialsAvatar } from '@/components/genui/row'
import { Agenda, type AgendaEvent, AgendaTone, eventTime } from './agenda'
import { DataGrid, type DataGridColumn } from './data-grid'
import { applyFilters, type Filter, type FilterField, FilterKind } from './filter'
import { FilterBar } from './filter-bar'
import { Kanban } from './kanban'
import { Nav, type NavNode, NavTree } from './nav'
import { Shell } from './shell'
import { TabStrip, useTabs } from './tab-strip'

/**
 * The reference's entries for the app components: each drawn with its own
 * state, as the control specimens are (genui/control-specimens.tsx).
 */
export const AppSpecimenGroup = {
  Menus: 'Menus',
  Structure: 'App structure',
  Records: 'Records',
  Widgets: 'Dashboard widgets',
} as const
export type AppSpecimenGroup = (typeof AppSpecimenGroup)[keyof typeof AppSpecimenGroup]

/**
 * Draws one part of a specimen made of several (a card of a row of cards),
 * so a host can bring the parts in one at a time.
 */
export type SpecimenPart = (part: React.ReactNode, index: number) => React.ReactNode

interface AppSpecimen {
  name: string
  group: AppSpecimenGroup
  /** `each`, where given, draws each of its parts: the specimen still lays them out. */
  render: (each?: SpecimenPart) => React.ReactNode
  /** The data it is drawn from, where it is drawn from data: shown as JSON. */
  data?: unknown
  /** The widgets it draws, whose props the reference lists. */
  components?: readonly ComponentName[]
}

const Row = ({ children }: { children: React.ReactNode }) => (
  <div className="flex flex-wrap items-center gap-3">{children}</div>
)
const muted = 'text-(--td-text-secondary) text-(length:--td-small)'
/** A window to stand a shell or a strip in. */
const Window = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <div
    className={`overflow-hidden rounded-[min(var(--td-corner),0.75rem)] ring-1 ring-(--td-text-muted)/25 ${className ?? ''}`}
  >
    {children}
  </div>
)

/* ── Menus ── */

function MenuSpecimen() {
  const [density, setDensity] = React.useState('comfortable')
  const [columns, setColumns] = React.useState({ owner: true, value: true, stage: false })
  return (
    <Row>
      <Menu>
        <MenuTrigger render={<Button variant="outline" />}>Actions</MenuTrigger>
        <MenuContent>
          <MenuItem icon={<PencilSimple size={14} />} hint="E">
            Rename
          </MenuItem>
          <MenuItem icon={<Copy size={14} />} hint="⌘D">
            Duplicate
          </MenuItem>
          <MenuSub>
            <MenuSubTrigger icon={<Tag size={14} />}>Move to stage</MenuSubTrigger>
            <MenuContent side="right" align="start">
              <MenuItem>Lead</MenuItem>
              <MenuItem>Qualified</MenuItem>
              <MenuItem>Proposal</MenuItem>
            </MenuContent>
          </MenuSub>
          <MenuSeparator />
          <MenuItem icon={<Trash size={14} />} tone="danger">
            Archive
          </MenuItem>
        </MenuContent>
      </Menu>
      <Menu>
        <MenuTrigger render={<Button variant="outline" />}>View</MenuTrigger>
        <MenuContent>
          <MenuGroup label="Columns">
            {(['owner', 'value', 'stage'] as const).map((id) => (
              <MenuCheckboxItem
                key={id}
                checked={columns[id]}
                onCheckedChange={(on) => setColumns((before) => ({ ...before, [id]: on }))}
              >
                {id[0].toUpperCase() + id.slice(1)}
              </MenuCheckboxItem>
            ))}
          </MenuGroup>
          <MenuSeparator />
          <MenuGroup label="Density">
            <MenuRadioGroup value={density} onValueChange={setDensity}>
              <MenuRadioItem value="compact">Compact</MenuRadioItem>
              <MenuRadioItem value="comfortable">Comfortable</MenuRadioItem>
            </MenuRadioGroup>
          </MenuGroup>
        </MenuContent>
      </Menu>
      <Menu>
        <MenuTrigger render={<Button variant="ghost" size="icon" aria-label="More" />}>
          <DotsThree size={16} weight="bold" />
        </MenuTrigger>
        <MenuContent align="end">
          <MenuItem>Open in a new tab</MenuItem>
          <MenuItem>Copy link</MenuItem>
          <MenuItem disabled>Export</MenuItem>
        </MenuContent>
      </Menu>
    </Row>
  )
}

const PEOPLE = [
  { value: 'kim', label: 'Kim Ito', description: 'Enterprise', icon: <User size={14} /> },
  { value: 'sam', label: 'Sam Rivera', description: 'Mid-market', icon: <User size={14} /> },
  { value: 'ada', label: 'Ada Park', description: 'Mid-market', icon: <User size={14} /> },
  { value: 'noor', label: 'Noor Haddad', description: 'Partnerships', icon: <User size={14} /> },
  { value: 'lev', label: 'Lev Okafor', description: 'Enterprise', icon: <User size={14} /> },
]
const INDUSTRIES = ['Software', 'Logistics', 'Retail', 'Energy', 'Health', 'Finance'].map((label) => ({
  value: label.toLowerCase(),
  label,
}))

function ComboboxSpecimen() {
  const [owner, setOwner] = React.useState<string | null>('kim')
  const [industries, setIndustries] = React.useState<string[]>(['software'])
  return (
    <div className="grid max-w-xl grid-cols-1 gap-3 @md:grid-cols-2">
      <Combobox
        aria-label="Owner"
        options={PEOPLE}
        value={owner}
        onValueChange={setOwner}
        placeholder="Assign an owner"
        searchPlaceholder="Search people"
      />
      <Combobox
        multiple
        aria-label="Industries"
        options={INDUSTRIES}
        value={industries}
        onValueChange={setIndustries}
        placeholder="Any industry"
        searchPlaceholder="Search industries"
      />
    </div>
  )
}

function PopoverSpecimen() {
  return (
    <Row>
      <Popover>
        <PopoverTrigger render={<Button variant="outline" />}>3 participants</PopoverTrigger>
        <PopoverContent>
          <PopoverTitle>In this thread</PopoverTitle>
          <div className="flex flex-col gap-2">
            {PEOPLE.slice(0, 3).map((person) => (
              <div key={person.value} className="flex items-center gap-2">
                <User size={14} />
                <span className="flex-1">{person.label}</span>
                <span className={muted}>{person.description}</span>
              </div>
            ))}
          </div>
        </PopoverContent>
      </Popover>
    </Row>
  )
}

/* ── App structure ── */

const SPECIMEN_NAV = (
  <Nav aria-label="Main" guide="indent" defaultExpanded={['lists']}>
    <Nav.List guide="none">
      <Nav.Item value="home" icon={<House />}>
        Home
      </Nav.Item>
      <Nav.Item value="inbox" icon={<Tray />} count={12} active>
        Inbox
      </Nav.Item>
      <Nav.Item value="reports" icon={<ChartBar />}>
        Reports
      </Nav.Item>
      <Nav.Section>Workspace</Nav.Section>
      <Nav.Group value="lists">
        <Nav.Trigger icon={<Users />}>Lists</Nav.Trigger>
        <Nav.List guide="rail">
          <Nav.Item value="nordics">Nordic logistics</Nav.Item>
          <Nav.Item value="renewals">Renewals in Q3</Nav.Item>
          <Nav.Item value="dormant" disabled>
            Dormant accounts
          </Nav.Item>
        </Nav.List>
      </Nav.Group>
      <Nav.Group value="chats">
        <Nav.Trigger icon={<ChatCircleText />}>Chats</Nav.Trigger>
        <Nav.List>
          <Nav.Item value="chat-1">Leads without contacts</Nav.Item>
        </Nav.List>
      </Nav.Group>
    </Nav.List>
  </Nav>
)

const FILES: NavNode[] = [
  {
    id: 'accounts',
    label: 'Accounts',
    icon: <Folder />,
    children: [
      { id: 'northwind', label: 'Northwind.md', icon: <FileText /> },
      {
        id: 'contracts',
        label: 'Contracts',
        icon: <Folder />,
        children: [
          { id: 'msa', label: 'MSA 2026.pdf', icon: <File /> },
          { id: 'order', label: 'Order form.pdf', icon: <File /> },
        ],
      },
      { id: 'globex', label: 'Globex.md', icon: <FileText /> },
    ],
  },
  { id: 'pipeline', label: 'Pipeline.db', icon: <Table />, count: 214 },
  { id: 'notes', label: 'Call notes.md', icon: <FileText /> },
]

function FileListSpecimen() {
  const [open, setOpen] = React.useState<string | null>('msa')
  return (
    <div className="max-w-64 py-2">
      <NavTree
        aria-label="Files"
        nodes={FILES}
        value={open}
        onValueChange={setOpen}
        defaultExpanded={['accounts', 'contracts']}
      />
    </div>
  )
}

const DOCS: Record<string, { name: string; body: string }> = {
  brief: { name: 'Account brief', body: 'Northwind renews in March. Two seats are unused.' },
  notes: { name: 'Call notes', body: 'Kim asked for the security review before the order form.' },
  pricing: { name: 'Pricing options', body: 'Three tiers; the middle one fits their seat count.' },
}

/** `open()` adds a tab and selects it in one move. */
function NewTab({ onCreate }: { onCreate: (id: string) => void }) {
  const open = useTabs((tabs) => tabs.open)
  const [count, setCount] = React.useState(0)
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="New document"
      className="size-7!"
      onClick={() => {
        const id = `draft-${count + 1}`
        setCount(count + 1)
        onCreate(id)
        open(id)
      }}
    >
      <Plus size={14} />
    </Button>
  )
}

function TabStripSpecimen() {
  const [docs, setDocs] = React.useState(DOCS)
  return (
    <TabStrip defaultItems={Object.keys(DOCS)} defaultValue="brief" selectOnClose="adjacent">
      <TabStrip.Bar>
        <TabStrip.List aria-label="Open documents">
          {(id) => (
            <TabStrip.Tab value={id} icon={<FileText size={14} />} closable>
              {docs[id]?.name ?? id}
            </TabStrip.Tab>
          )}
        </TabStrip.List>
        <NewTab
          onCreate={(id) =>
            setDocs((before) => ({ ...before, [id]: { name: 'Untitled', body: 'An empty document.' } }))
          }
        />
      </TabStrip.Bar>
      <TabStrip.Viewport className="min-h-16 pt-3">
        {(id) => <p className="m-0">{docs[id]?.body}</p>}
      </TabStrip.Viewport>
    </TabStrip>
  )
}

/** Hover a tab to glance at it; press it to make it the page. */
function TabPeekSpecimen() {
  const [page, setPage] = React.useState('brief')
  const [floating, setFloating] = React.useState<string | null>(null)
  return (
    <TabStrip
      peek
      defaultItems={Object.keys(DOCS)}
      value={floating}
      onValueChange={(value, details) => {
        if (details.reason === 'trigger-press' && value !== null) {
          setPage(value)
          setFloating(null)
          return
        }
        // Floating the page that is already open would show it twice.
        setFloating(value === page ? null : value)
      }}
    >
      <TabStrip.Bar>
        <TabStrip.List aria-label="Pages">
          {(id) => (
            <TabStrip.Tab value={id} icon={<FileText size={14} />} current={id === page}>
              {DOCS[id]?.name ?? id}
            </TabStrip.Tab>
          )}
        </TabStrip.List>
      </TabStrip.Bar>
      <p className="m-0 min-h-16 pt-3">{DOCS[page]?.body}</p>
      <TabStrip.Preview>
        {(id) => (
          <div className="flex flex-col gap-1">
            <strong>{DOCS[id]?.name}</strong>
            <span className={muted}>{DOCS[id]?.body}</span>
          </div>
        )}
      </TabStrip.Preview>
    </TabStrip>
  )
}

function ShellSpecimen() {
  return (
    <Window className="h-88">
      <Shell>
        <Shell.Sidebar>
          <Shell.SidebarHeader>
            <Buildings size={16} />
            Acme CRM
          </Shell.SidebarHeader>
          {SPECIMEN_NAV}
        </Shell.Sidebar>
        <Shell.Viewport>
          <Shell.Page>
            <Shell.Header>
              <strong>Inbox</strong>
            </Shell.Header>
            <div className={`flex flex-col gap-2 p-4 ${muted}`}>
              <p className="m-0">
                Collapse the sidebar with the button in its header, then rest the pointer on the
                left edge to float it back out.
              </p>
              <p className="m-0">Drag the page's left edge to resize it, or focus it and use the arrow keys.</p>
            </div>
          </Shell.Page>
        </Shell.Viewport>
      </Shell>
    </Window>
  )
}

/* ── Records ── */

interface Account {
  id: string
  name: string
  industry: string
  owner: string
  seats: number
  fit: number
  renewing: boolean
}

const ACCOUNTS: Account[] = [
  { id: 'a1', name: 'Northwind', industry: 'Logistics', owner: 'Kim Ito', seats: 240, fit: 92, renewing: true },
  { id: 'a2', name: 'Globex', industry: 'Energy', owner: 'Sam Rivera', seats: 120, fit: 74, renewing: false },
  { id: 'a3', name: 'Initech', industry: 'Software', owner: 'Kim Ito', seats: 48, fit: 61, renewing: true },
  { id: 'a4', name: 'Contoso', industry: 'Retail', owner: 'Ada Park', seats: 510, fit: 88, renewing: false },
  { id: 'a5', name: 'Umbrella', industry: 'Health', owner: 'Sam Rivera', seats: 75, fit: 43, renewing: false },
  { id: 'a6', name: 'Hooli', industry: 'Software', owner: 'Ada Park', seats: 1200, fit: 97, renewing: true },
]

const ACCOUNT_COLUMNS: DataGridColumn<Account>[] = [
  { id: 'name', header: 'Account', value: (row) => row.name, width: 180 },
  {
    id: 'industry',
    header: 'Industry',
    value: (row) => row.industry,
    cell: (row) => <Badge variant="secondary">{row.industry}</Badge>,
    width: 140,
  },
  { id: 'owner', header: 'Owner', value: (row) => row.owner },
  { id: 'seats', header: 'Seats', value: (row) => row.seats, align: 'end', width: 100 },
  {
    id: 'fit',
    header: 'Fit',
    value: (row) => row.fit,
    cell: (row) => (
      <span className="flex items-center gap-2">
        <Progress value={row.fit} className="w-16" />
        <span className="tabular-nums">{row.fit}</span>
      </span>
    ),
    width: 140,
  },
]

const unique = (values: string[]) =>
  [...new Set(values)].sort().map((value) => ({ value, label: value }))

const ACCOUNT_FIELDS: FilterField<Account>[] = [
  {
    id: 'industry',
    label: 'Industry',
    kind: FilterKind.Choice,
    icon: <Buildings size={14} />,
    options: unique(ACCOUNTS.map((row) => row.industry)),
    value: (row) => row.industry,
  },
  {
    id: 'owner',
    label: 'Owner',
    kind: FilterKind.Choice,
    icon: <User size={14} />,
    options: unique(ACCOUNTS.map((row) => row.owner)),
    value: (row) => row.owner,
  },
  { id: 'name', label: 'Name', kind: FilterKind.Text, icon: <Tag size={14} />, value: (row) => row.name },
  {
    id: 'renewing',
    label: 'Renewing this quarter',
    kind: FilterKind.Flag,
    icon: <Flag size={14} />,
    value: (row) => row.renewing,
  },
]

function FilterBarSpecimen() {
  const [filters, setFilters] = React.useState<Filter[]>([
    { field: 'industry', value: ['Software'] },
    { field: 'renewing', value: true },
  ])
  const shown = applyFilters(ACCOUNTS, filters, ACCOUNT_FIELDS)
  return (
    <FilterBar fields={ACCOUNT_FIELDS} value={filters} onChange={setFilters}>
      <span className={muted}>
        {shown.length} of {ACCOUNTS.length} accounts
      </span>
    </FilterBar>
  )
}

function DataGridSpecimen() {
  const [picked, setPicked] = React.useState<string[]>(['a1'])
  const [open, setOpen] = React.useState<string | null>(null)
  return (
    <div className="flex flex-col gap-3">
      <DataGrid
        aria-label="Accounts"
        rows={ACCOUNTS}
        columns={ACCOUNT_COLUMNS}
        getRowId={(row) => row.id}
        selectable
        selection={picked}
        onSelectionChange={setPicked}
        defaultSort={{ id: 'fit', desc: true }}
        activeRowId={open}
        onRowClick={(row) => setOpen(row.id === open ? null : row.id)}
        maxHeight="16rem"
      />
      <span className={muted}>
        {picked.length} selected
        {open ? `, ${ACCOUNTS.find((row) => row.id === open)?.name} open` : ''}. Drag a column's edge
        to resize it; press a row to open it.
      </span>
    </div>
  )
}

/** This week's Monday, so the agenda always opens on a week with things in it. */
const monday = () => {
  const now = new Date()
  return shiftDays(now, -((now.getDay() + 6) % 7))
}
const at = (day: number, time?: string) => {
  const key = dayKey(shiftDays(monday(), day))
  return time ? `${key}T${time}` : key
}

interface Meeting extends AgendaEvent {
  address?: string
  call?: boolean
}

const MEETINGS: Meeting[] = [
  { id: 'plan', title: 'Sprint planning', start: at(0, '10:00'), end: at(0, '11:00'), place: 'Room 1', tone: AgendaTone.Accent, people: ['Ana Lima', 'Ben Cho', 'Kai Ross'] },
  { id: 'lunch', title: 'Lunch with Northwind', start: at(1, '12:00'), end: at(1, '13:00'), place: 'Café', address: 'Harbour Café, 12 Quay Rd', tone: AgendaTone.Warning, people: ['Maya Stone'] },
  { id: 'offsite', title: 'Design offsite', start: at(2), place: 'Studio 4', address: 'Studio 4, 210 Market St', tone: AgendaTone.Secondary, people: ['Ana Lima', 'Kai Ross', 'Noor Haddad', 'Sam Rivera', 'Ivy Chen'] },
  { id: 'standup', title: 'Standup', start: at(3, '09:00'), end: at(3, '09:15'), place: 'Zoom', call: true, tone: AgendaTone.Accent },
  { id: 'review', title: 'Product review', start: at(3, '11:30'), end: at(3, '12:30'), place: 'Room 2', address: 'Studio 4, 210 Market St', tone: AgendaTone.Secondary, people: ['Ana Lima', 'Ben Cho', 'Kai Ross', 'Noor Haddad', 'Sam Rivera'] },
  { id: 'maya', title: '1:1 with Maya', start: at(3, '16:00'), end: at(3, '16:30'), place: 'Café', address: 'Harbour Café, 12 Quay Rd', tone: AgendaTone.Success, people: ['Maya Stone'] },
  { id: 'demo', title: 'Launch review', start: at(4, '14:00'), end: at(4, '15:00'), place: 'Google Meet', call: true, address: 'Studio 4, 210 Market St', tone: AgendaTone.Danger, people: ['Ana Lima', 'Ben Cho', 'Kai Ross', 'Noor Haddad', 'Sam Rivera'] },
]

/** A map as a drawing, in the theme's inks: streets, two blocks, a pin. */
const MapArt = () => (
  <svg viewBox="0 0 300 100" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Map">
    <rect x="-10" y="58" width="130" height="60" rx="6" fill="var(--td-success)" opacity="0.18" />
    <rect x="212" y="-10" width="110" height="52" rx="6" fill="var(--td-accent)" opacity="0.14" />
    <g stroke="var(--td-bg)" strokeLinecap="round" fill="none">
      <path d="M-10 46 L310 30" strokeWidth="9" />
      <path d="M96 -10 L128 110" strokeWidth="6" />
      <path d="M204 -10 L188 110" strokeWidth="6" />
      <path d="M-10 84 L310 74" strokeWidth="4" />
    </g>
    <circle cx="150" cy="38" r="12" fill="var(--td-danger)" opacity="0.25" />
    <circle cx="150" cy="38" r="5.5" fill="var(--td-danger)" stroke="var(--td-bg)" strokeWidth="2" />
  </svg>
)

/**
 * One event in full, composed from the card's own parts: a picture, a hero
 * tile with the day, the title, facts, the people behind a toggle, and the
 * buttons at its foot. There is no event component; this is a Card.
 */
const MeetingCard = ({ meeting }: { meeting: Meeting }) => (
  <Card>
    {meeting.address && (
      <CardMedia ratio="banner">
        <MapArt />
      </CardMedia>
    )}
    <CardHero date={meeting.start} />
    <CardHeader>
      <CardTitle>{meeting.title}</CardTitle>
    </CardHeader>
    <CardContent className={`flex flex-col gap-3 ${muted}`}>
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        <li className="flex items-center gap-2">
          <Clock size={14} className="shrink-0 text-(--td-text-muted)" />
          {[eventTime(meeting), meeting.place].filter(Boolean).join(' · ')}
        </li>
        {meeting.address && (
          <li className="flex items-center gap-2">
            <MapPin size={14} className="shrink-0 text-(--td-text-muted)" />
            <span className="min-w-0 flex-1">{meeting.address}</span>
            <Button variant="link">Directions</Button>
          </li>
        )}
      </ul>
      {meeting.people && (
        <Collapsible className="border-t border-(--td-text-muted)/20 pt-3">
          <CollapsibleTrigger className="group flex w-full cursor-pointer items-center justify-between border-0 bg-transparent p-0 text-(length:--td-small) text-(--td-text)">
            <span className="font-medium">Attendees</span>
            <span className="flex items-center gap-1.5 text-(--td-text-secondary)">
              {meeting.people.length} going
              <CaretDown size={12} className="transition-[rotate] duration-(--duration-fast) group-aria-expanded:rotate-180" />
            </span>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <ul className="m-0 flex list-none flex-col gap-2 p-0 pt-3 text-(--td-text)">
              {meeting.people.map((name, i) => (
                <li key={name} className="flex items-center gap-2">
                  <InitialsAvatar name={name} size={Size.Small} decorative />
                  <span className="flex-1">{name}</span>
                  {i === 0 && <span className="text-(--td-text-muted)">Organizer</span>}
                </li>
              ))}
            </ul>
          </CollapsibleContent>
        </Collapsible>
      )}
    </CardContent>
    <CardFooter>
      {meeting.call ? (
        <Button className="flex-1">
          <VideoCamera size={16} />
          Join call
        </Button>
      ) : (
        <Button className="flex-1">Accept</Button>
      )}
      <Button variant="secondary">Decline</Button>
    </CardFooter>
  </Card>
)

function AgendaSpecimen() {
  return (
    <div className="flex flex-col gap-3">
      <Card className="max-w-sm">
        <CardContent>
          <Agenda
            events={MEETINGS}
            defaultDate={at(3)}
            noun={['meeting', 'meetings']}
            detail={(event) => <MeetingCard meeting={event as Meeting} />}
          />
        </CardContent>
      </Card>
      <p className={muted}>Press a meeting to open it; the strip steps through the week.</p>
    </div>
  )
}

const CARD_MEETINGS = [MEETINGS[6], MEETINGS[3]]

function CardSpecimen({ each = (part) => part }: { each?: SpecimenPart }) {
  return (
    // Each up to a card's width, and narrower where the column is: a phone.
    <div className="flex min-w-0 flex-wrap items-start gap-4">
      {CARD_MEETINGS.map((meeting, i) => (
        <div key={meeting.id} className="min-w-0 max-w-80 flex-[1_1_16rem]">
          {each(<MeetingCard meeting={meeting} />, i)}
        </div>
      ))}
    </div>
  )
}

/* ── Kanban: a small board, its cards moved by the pointer ── */

const STAGES = [
  { id: 'todo', label: 'To do', limit: 3 },
  { id: 'doing', label: 'Doing', limit: 2 },
  { id: 'done', label: 'Done' },
]

interface Story {
  id: string
  title: string
  stage: string
  owner: string
  tone: 'secondary' | 'warning' | 'destructive' | 'outline'
  label: string
}

const STORIES: Story[] = [
  { id: 'S-12', title: 'Import contacts from a spreadsheet', stage: 'todo', owner: 'Ana Lima', tone: 'secondary', label: 'Import' },
  { id: 'S-14', title: 'Merge duplicate companies', stage: 'todo', owner: 'Ben Cho', tone: 'outline', label: 'Data' },
  { id: 'S-09', title: 'Renewal reminders a month ahead', stage: 'doing', owner: 'Kai Ross', tone: 'warning', label: 'Renewals' },
  { id: 'S-07', title: 'Invoices missing their VAT number', stage: 'doing', owner: 'Noor Haddad', tone: 'destructive', label: 'Billing' },
  { id: 'S-03', title: 'Owner shown on every deal', stage: 'done', owner: 'Ana Lima', tone: 'secondary', label: 'Deals' },
]

function KanbanSpecimen() {
  const [stories, setStories] = React.useState(STORIES)
  const [open, setOpen] = React.useState<string | null>(null)
  return (
    <Kanban
      columns={STAGES}
      items={stories}
      itemKey={(story) => story.id}
      columnOf={(story) => story.stage}
      cardLabel={(story) => `${story.id}, ${story.title}`}
      onOpen={(story) => setOpen(open === story.id ? null : story.id)}
      activeKey={open}
      onMove={(id, stage, before) =>
        setStories((all) => {
          const story = all.find((other) => other.id === id)
          if (!story) return all
          const rest = all.filter((other) => other.id !== id)
          const at = before === null ? -1 : rest.findIndex((other) => other.id === before)
          const moved = { ...story, stage }
          return at === -1 ? [...rest, moved] : [...rest.slice(0, at), moved, ...rest.slice(at)]
        })
      }
      card={(story, column) => (
        <>
          <div className="flex items-center justify-between gap-2">
            <span className="text-(--td-text-muted) tabular-nums">{story.id}</span>
            <InitialsAvatar name={story.owner} size={Size.Small} />
          </div>
          <span className={column.id === 'done' ? 'text-(--td-text-secondary) line-through' : 'font-medium'}>
            {story.title}
          </span>
          <span>
            <Badge variant={story.tone}>{story.label}</Badge>
          </span>
        </>
      )}
    />
  )
}

export const APP_SPECIMENS: AppSpecimen[] = [
  {
    name: 'Menu',
    components: ['Menu', 'MenuTrigger', 'MenuContent', 'MenuItem', 'MenuCheckboxItem', 'MenuRadioGroup', 'MenuRadioItem', 'MenuGroup', 'MenuSeparator', 'MenuSub', 'MenuSubTrigger'],
    group: AppSpecimenGroup.Menus, render: () => <MenuSpecimen /> },
  {
    name: 'Combobox',
    components: ['Combobox'],
    group: AppSpecimenGroup.Menus, render: () => <ComboboxSpecimen /> },
  {
    name: 'Popover',
    components: ['Popover', 'PopoverTrigger', 'PopoverContent', 'PopoverTitle', 'PopoverClose'],
    group: AppSpecimenGroup.Menus, render: () => <PopoverSpecimen /> },
  {
    name: 'Shell',
    components: ['Shell', 'Shell.Sidebar', 'Shell.SidebarHeader', 'Shell.Trigger', 'Shell.Viewport', 'Shell.Page', 'Shell.Header'],
    group: AppSpecimenGroup.Structure, render: () => <ShellSpecimen /> },
  {
    name: 'Nav',
    components: ['Nav', 'Nav.List', 'Nav.Item', 'Nav.Group', 'Nav.Trigger', 'Nav.Section', 'Nav.Action'],
    group: AppSpecimenGroup.Structure,
    render: () => <div className="max-w-64 py-2">{SPECIMEN_NAV}</div>,
  },
  {
    name: 'FileList',
    components: ['NavTree'],
    group: AppSpecimenGroup.Structure, render: () => <FileListSpecimen /> },
  {
    name: 'TabStrip',
    components: ['TabStrip', 'TabStrip.Bar', 'TabStrip.List', 'TabStrip.Tab', 'TabStrip.Viewport'],
    group: AppSpecimenGroup.Structure, render: () => <TabStripSpecimen />, data: DOCS },
  {
    name: 'TabPeek',
    components: ['TabStrip.Preview'],
    group: AppSpecimenGroup.Structure, render: () => <TabPeekSpecimen /> },
  {
    name: 'FilterBar',
    components: ['FilterBar'],
    group: AppSpecimenGroup.Records, render: () => <FilterBarSpecimen />, data: ACCOUNTS },
  {
    name: 'DataGrid',
    components: ['DataGrid'],
    group: AppSpecimenGroup.Records, render: () => <DataGridSpecimen />, data: ACCOUNTS },
  {
    name: 'Kanban',
    components: ['Kanban'],
    group: AppSpecimenGroup.Records,
    render: () => <KanbanSpecimen />,
    data: { columns: STAGES, items: STORIES },
  },
  {
    name: 'Agenda',
    components: ['Agenda'],
    group: AppSpecimenGroup.Widgets, render: () => <AgendaSpecimen />, data: MEETINGS },
  { name: 'Card', group: AppSpecimenGroup.Widgets, render: (each) => <CardSpecimen each={each} /> },
]
