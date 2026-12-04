import * as React from 'react'
import {
  DataGrid,
  type DataGridColumn,
  type Filter,
  FilterBar,
  type FilterField,
  FilterKind,
  Nav,
  Shell,
  applyFilters,
} from '@/components/app'
import {
  Buildings,
  ChartBar,
  DotsThree,
  Flag,
  Globe,
  MagnifyingGlass,
  Tag,
  Trash,
  Tray,
  TrendDown,
  TrendUp,
  User,
  Users,
  X,
} from '@/components/icons'
import {
  Avatar,
  Badge,
  Button,
  Combobox,
  Empty,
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
  Separator,
} from '@/components/view'

/* ──────────────────────────────────────
   A CRM workspace, composed from the App UI components alone: the shell and
   its nav, a filter bar over a data grid, menus, a combobox, a popover, and a
   list beside a reading pane. It holds its own state and talks to nothing.
   ────────────────────────────────────── */

const muted = 'text-(--td-text-secondary)'
const faint = 'text-(--td-text-muted)'

interface Company {
  id: string
  name: string
  domain: string
  industry: string
  country: string
  employees: number
  /** Headcount growth over a year, in percent. */
  growth: number
  /** How well it matches the ideal customer, 0 to 100. */
  fit: number
  owner: string | null
  contacts: number
}

const COMPANIES: Company[] = [
  { id: 'c1', name: 'Northwind Freight', domain: 'northwind.example', industry: 'Logistics', country: 'Finland', employees: 240, growth: 18, fit: 94, owner: 'kim', contacts: 3 },
  { id: 'c2', name: 'Globex Energy', domain: 'globex.example', industry: 'Energy', country: 'Sweden', employees: 1200, growth: 4, fit: 71, owner: 'sam', contacts: 0 },
  { id: 'c3', name: 'Initech', domain: 'initech.example', industry: 'Software', country: 'Finland', employees: 48, growth: 62, fit: 88, owner: null, contacts: 0 },
  { id: 'c4', name: 'Contoso Retail', domain: 'contoso.example', industry: 'Retail', country: 'Denmark', employees: 510, growth: -6, fit: 52, owner: 'ada', contacts: 5 },
  { id: 'c5', name: 'Umbrella Health', domain: 'umbrella.example', industry: 'Health', country: 'Norway', employees: 75, growth: 11, fit: 67, owner: 'sam', contacts: 1 },
  { id: 'c6', name: 'Hooli', domain: 'hooli.example', industry: 'Software', country: 'Sweden', employees: 3200, growth: 9, fit: 97, owner: 'kim', contacts: 8 },
  { id: 'c7', name: 'Stark Cargo', domain: 'starkcargo.example', industry: 'Logistics', country: 'Norway', employees: 130, growth: 27, fit: 90, owner: null, contacts: 0 },
  { id: 'c8', name: 'Wayne Grid', domain: 'waynegrid.example', industry: 'Energy', country: 'Finland', employees: 860, growth: -2, fit: 58, owner: 'ada', contacts: 2 },
  { id: 'c9', name: 'Wonka Foods', domain: 'wonka.example', industry: 'Retail', country: 'Sweden', employees: 95, growth: 14, fit: 63, owner: null, contacts: 0 },
  { id: 'c10', name: 'Acme Robotics', domain: 'acmerobotics.example', industry: 'Software', country: 'Denmark', employees: 22, growth: 120, fit: 81, owner: 'kim', contacts: 1 },
  { id: 'c11', name: 'Polar Lines', domain: 'polarlines.example', industry: 'Logistics', country: 'Finland', employees: 410, growth: 7, fit: 86, owner: 'sam', contacts: 4 },
  { id: 'c12', name: 'Medix', domain: 'medix.example', industry: 'Health', country: 'Denmark', employees: 300, growth: 21, fit: 74, owner: null, contacts: 0 },
]

const PEOPLE = [
  { value: 'kim', label: 'Kim Ito', description: 'Enterprise' },
  { value: 'sam', label: 'Sam Rivera', description: 'Mid-market' },
  { value: 'ada', label: 'Ada Park', description: 'Mid-market' },
  { value: 'noor', label: 'Noor Haddad', description: 'Partnerships' },
]
const person = (id: string | null) => PEOPLE.find((candidate) => candidate.value === id)
const initials = (name: string) =>
  name
    .split(' ')
    .map((word) => word[0])
    .slice(0, 2)
    .join('')

const options = (values: string[]) => [...new Set(values)].sort().map((value) => ({ value, label: value }))

const FIELDS: FilterField<Company>[] = [
  {
    id: 'industry',
    label: 'Industry',
    kind: FilterKind.Choice,
    icon: <Buildings size={14} />,
    options: options(COMPANIES.map((row) => row.industry)),
    value: (row) => row.industry,
  },
  {
    id: 'country',
    label: 'Country',
    kind: FilterKind.Choice,
    icon: <Globe size={14} />,
    options: options(COMPANIES.map((row) => row.country)),
    value: (row) => row.country,
  },
  {
    id: 'owner',
    label: 'Owner',
    kind: FilterKind.Choice,
    icon: <User size={14} />,
    options: PEOPLE.map(({ value, label }) => ({ value, label })),
    value: (row) => row.owner,
  },
  { id: 'name', label: 'Name', kind: FilterKind.Text, icon: <Tag size={14} />, value: (row) => row.name },
  {
    id: 'contacts',
    label: 'Has contacts',
    kind: FilterKind.Flag,
    icon: <Users size={14} />,
    value: (row) => row.contacts > 0,
  },
]

/** A saved list is a name and the filters that make it. */
const LISTS: { id: string; label: string; filters: Filter[] }[] = [
  {
    id: 'nordic-logistics',
    label: 'Nordic logistics',
    filters: [{ field: 'industry', value: ['Logistics'] }],
  },
  {
    id: 'no-contacts',
    label: 'Leads without contacts',
    filters: [{ field: 'contacts', value: false }],
  },
  {
    id: 'unowned-software',
    label: 'Unowned software',
    filters: [
      { field: 'industry', value: ['Software'] },
      { field: 'owner', value: PEOPLE.map((candidate) => candidate.value), not: true },
    ],
  },
]

function Growth({ value }: { value: number }) {
  const Mark = value < 0 ? TrendDown : TrendUp
  return (
    <span
      className={`inline-flex items-center gap-1 tabular-nums ${value < 0 ? 'text-(--td-danger)' : 'text-(--td-success)'}`}
    >
      <Mark size={12} />
      {Math.abs(value)}%
    </span>
  )
}

/* ── Leads: filters over a grid, a row open beside it ── */

function CompanyPanel({
  company,
  onAssign,
  onClose,
}: {
  company: Company
  onAssign: (owner: string | null) => void
  onClose: () => void
}) {
  const facts: [string, React.ReactNode][] = [
    ['Industry', company.industry],
    ['Country', company.country],
    ['Employees', company.employees.toLocaleString('en')],
    ['Growth', <Growth key="growth" value={company.growth} />],
    ['Contacts', company.contacts || 'None yet'],
  ]
  return (
    <aside className="flex w-72 shrink-0 flex-col gap-4 overflow-y-auto border-l border-(--td-text-muted)/15 p-4">
      <div className="flex items-start gap-3">
        <Avatar fallback={initials(company.name)} />
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold">{company.name}</div>
          <div className={`truncate ${faint}`}>{company.domain}</div>
        </div>
        <Button variant="ghost" size="icon" className="size-7!" aria-label="Close" onClick={onClose}>
          <X size={14} />
        </Button>
      </div>
      <div className="flex items-center gap-3">
        <Progress value={company.fit} />
        <span className="shrink-0 tabular-nums">Fit {company.fit}</span>
      </div>
      <Separator />
      <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
        {facts.map(([label, value]) => (
          <React.Fragment key={label}>
            <dt className={muted}>{label}</dt>
            <dd className="m-0 text-right">{value}</dd>
          </React.Fragment>
        ))}
      </dl>
      <Separator />
      <div className="flex flex-col gap-1.5">
        <span className={muted}>Owner</span>
        <Combobox
          aria-label="Owner"
          options={PEOPLE}
          value={company.owner}
          onValueChange={onAssign}
          placeholder="Unassigned"
          searchPlaceholder="Search people"
        />
      </div>
      <Button variant="outline" className="mt-auto">
        {company.contacts > 0 ? 'Open contacts' : 'Find contacts'}
      </Button>
    </aside>
  )
}

function Leads({
  companies,
  setCompanies,
  filters,
  setFilters,
}: {
  companies: Company[]
  setCompanies: React.Dispatch<React.SetStateAction<Company[]>>
  filters: Filter[]
  setFilters: (filters: Filter[]) => void
}) {
  const [picked, setPicked] = React.useState<string[]>([])
  const [openId, setOpenId] = React.useState<string | null>(null)
  const shown = applyFilters(companies, filters, FIELDS)
  // A row a filter has hidden is no longer open beside the grid.
  const open = shown.find((row) => row.id === openId)
  // Rows a filter has hidden are no longer part of the selection.
  const chosen = picked.filter((id) => shown.some((row) => row.id === id))

  const assign = (ids: string[], owner: string | null) =>
    setCompanies((before) => before.map((row) => (ids.includes(row.id) ? { ...row, owner } : row)))
  const archive = (ids: string[]) => {
    setCompanies((before) => before.filter((row) => !ids.includes(row.id)))
    setPicked((before) => before.filter((id) => !ids.includes(id)))
  }

  const columns = React.useMemo<DataGridColumn<Company>[]>(
    () => [
      {
        id: 'name',
        header: 'Company',
        value: (row) => row.name,
        width: 230,
        cell: (row) => (
          <span className="flex items-center gap-2.5">
            <Avatar fallback={initials(row.name)} size="sm" className="size-6! text-[0.625rem]!" />
            <span className="min-w-0 truncate font-medium">{row.name}</span>
          </span>
        ),
      },
      {
        id: 'industry',
        header: 'Industry',
        value: (row) => row.industry,
        width: 130,
        cell: (row) => <Badge variant="secondary">{row.industry}</Badge>,
      },
      { id: 'country', header: 'Country', value: (row) => row.country, width: 110 },
      {
        id: 'employees',
        header: 'Employees',
        value: (row) => row.employees,
        align: 'end',
        width: 110,
        cell: (row) => row.employees.toLocaleString('en'),
      },
      {
        id: 'growth',
        header: 'Growth',
        value: (row) => row.growth,
        align: 'end',
        width: 100,
        cell: (row) => <Growth value={row.growth} />,
      },
      {
        id: 'fit',
        header: 'Fit',
        value: (row) => row.fit,
        width: 130,
        cell: (row) => (
          <span className="flex items-center gap-2">
            <Progress value={row.fit} className="w-14" />
            <span className="tabular-nums">{row.fit}</span>
          </span>
        ),
      },
      {
        id: 'owner',
        header: 'Owner',
        value: (row) => person(row.owner)?.label ?? '',
        width: 130,
        cell: (row) => person(row.owner)?.label ?? <span className={faint}>Unassigned</span>,
      },
      {
        id: 'contacts',
        header: 'Contacts',
        value: (row) => row.contacts,
        width: 130,
        cell: (row) =>
          row.contacts > 0 ? (
            `${row.contacts} ${row.contacts === 1 ? 'contact' : 'contacts'}`
          ) : (
            <Button variant="link" size="sm">
              Find contacts
            </Button>
          ),
      },
      {
        id: 'actions',
        header: '',
        width: 52,
        resizable: false,
        cell: (row) => (
          <Menu>
            <MenuTrigger
              render={
                <Button variant="ghost" size="icon" className="size-7!" aria-label={`Actions for ${row.name}`} />
              }
            >
              <DotsThree size={16} weight="bold" />
            </MenuTrigger>
            <MenuContent align="end">
              <MenuItem onClick={() => setOpenId(row.id)}>Open</MenuItem>
              <MenuItem onClick={() => assign([row.id], 'kim')}>Assign to me</MenuItem>
              <MenuSeparator />
              <MenuItem tone="danger" icon={<Trash size={14} />} onClick={() => archive([row.id])}>
                Archive
              </MenuItem>
            </MenuContent>
          </Menu>
        ),
      },
    ],
    // The cells' handlers reach state through setters only, which never change.
    [],
  )

  return (
    <>
      <div className="border-b border-(--td-text-muted)/15 px-3 py-2">
        <FilterBar fields={FIELDS} value={filters} onChange={setFilters}>
          <span className={faint}>
            {shown.length} of {companies.length} companies
          </span>
        </FilterBar>
      </div>
      <div className="flex min-h-0 flex-1">
        <DataGrid
          aria-label="Companies"
          className="min-h-0 flex-1"
          rows={shown}
          columns={columns}
          getRowId={(row) => row.id}
          selectable
          selection={chosen}
          onSelectionChange={setPicked}
          defaultSort={{ id: 'fit', desc: true }}
          activeRowId={openId}
          onRowClick={(row) => setOpenId(row.id === openId ? null : row.id)}
          empty={
            <Empty title="No companies match" description="Remove a filter to see more.">
              <Button variant="outline" size="sm" onClick={() => setFilters([])}>
                Clear filters
              </Button>
            </Empty>
          }
        />
        {open && (
          <CompanyPanel
            company={open}
            onAssign={(owner) => assign([open.id], owner)}
            onClose={() => setOpenId(null)}
          />
        )}
      </div>
      {chosen.length > 0 && (
        <div className="flex items-center gap-2 border-t border-(--td-text-muted)/15 px-3 py-2">
          <span className="mr-auto">
            {chosen.length} {chosen.length === 1 ? 'company' : 'companies'} selected
          </span>
          <Menu>
            <MenuTrigger render={<Button variant="outline" size="sm" />}>Assign</MenuTrigger>
            <MenuContent side="top" align="end">
              <MenuGroup label="Assign to">
                {PEOPLE.map((candidate) => (
                  <MenuItem key={candidate.value} onClick={() => assign(chosen, candidate.value)}>
                    {candidate.label}
                  </MenuItem>
                ))}
              </MenuGroup>
              <MenuSeparator />
              <MenuItem onClick={() => assign(chosen, null)}>Unassign</MenuItem>
            </MenuContent>
          </Menu>
          <Button variant="outline" size="sm" onClick={() => archive(chosen)}>
            Archive
          </Button>
          <Button size="sm" onClick={() => setPicked([])}>
            Add all to list
          </Button>
        </div>
      )}
    </>
  )
}

/* ── Inbox: a list beside a reading pane ── */

interface Message {
  id: string
  from: string
  company: string
  subject: string
  time: string
  unread: boolean
  body: string[]
  people: string[]
}

const MESSAGES: Message[] = [
  {
    id: 'm1',
    from: 'Elsa Lind',
    company: 'Northwind Freight',
    subject: 'Security review before the order form',
    time: '09:12',
    unread: true,
    body: [
      'Thanks for the call yesterday. Before we sign the order form, our security team needs the review document and the list of sub-processors.',
      'If we have both this week, we can keep the March start date.',
    ],
    people: ['Elsa Lind', 'Kim Ito', 'Noor Haddad'],
  },
  {
    id: 'm2',
    from: 'Jonas Berg',
    company: 'Hooli',
    subject: 'Seats for the Stockholm team',
    time: 'Yesterday',
    unread: true,
    body: ['We are adding forty people in Stockholm in Q3. Can the current plan stretch, or do we need the next tier?'],
    people: ['Jonas Berg', 'Kim Ito'],
  },
  {
    id: 'm3',
    from: 'Mette Holm',
    company: 'Contoso Retail',
    subject: 'Re: Renewal terms',
    time: 'Mon',
    unread: false,
    body: ['The two-year term works for us if the price holds. Send the paper when it is ready.'],
    people: ['Mette Holm', 'Ada Park'],
  },
  {
    id: 'm4',
    from: 'Aino Salo',
    company: 'Polar Lines',
    subject: 'Intro to our operations lead',
    time: 'Fri',
    unread: false,
    body: ['Copying in Timo, who runs operations. He is the right person for the routing questions.'],
    people: ['Aino Salo', 'Timo Niemi', 'Sam Rivera'],
  },
]

function Inbox({ read, onRead }: { read: ReadonlySet<string>; onRead: (id: string) => void }) {
  const [openId, setOpenId] = React.useState(MESSAGES[0].id)
  const open = MESSAGES.find((message) => message.id === openId) ?? MESSAGES[0]
  return (
    <div className="flex min-h-0 flex-1">
      <div className="flex w-80 shrink-0 flex-col overflow-y-auto border-r border-(--td-text-muted)/15 p-1.5">
        {MESSAGES.map((message) => {
          const unread = message.unread && !read.has(message.id)
          return (
            <button
              key={message.id}
              type="button"
              aria-current={message.id === open.id ? 'true' : undefined}
              onClick={() => {
                setOpenId(message.id)
                onRead(message.id)
              }}
              className="flex cursor-pointer flex-col gap-0.5 rounded-[min(var(--td-corner),0.5rem)] border-0 bg-transparent px-2.5 py-2 text-left text-(length:--td-small) text-(--td-text) outline-none hover:bg-(--td-text)/5 focus-visible:bg-(--td-text)/8 aria-[current=true]:bg-(--td-text)/8"
            >
              <span className="flex w-full items-center gap-2">
                <span className={`min-w-0 flex-1 truncate ${unread ? 'font-semibold' : ''}`}>{message.from}</span>
                {unread && <span className="size-1.5 shrink-0 rounded-full bg-(--td-accent)" />}
                <span className={`shrink-0 ${faint}`}>{message.time}</span>
              </span>
              <span className="w-full truncate">{message.subject}</span>
              <span className={`w-full truncate ${faint}`}>{message.body[0]}</span>
            </button>
          )
        })}
      </div>
      <article className="flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto p-5">
        <header className="flex items-start gap-3">
          <Avatar fallback={initials(open.from)} />
          <div className="min-w-0 flex-1">
            <h2 className="m-0 truncate text-(length:--td-body) font-semibold">{open.subject}</h2>
            <div className={muted}>
              {open.from}, {open.company}
            </div>
          </div>
          <Popover>
            <PopoverTrigger render={<Button variant="outline" size="sm" />}>
              <Users size={14} />
              {open.people.length}
            </PopoverTrigger>
            <PopoverContent align="end">
              <PopoverTitle>In this thread</PopoverTitle>
              <div className="flex flex-col gap-2">
                {open.people.map((name) => (
                  <div key={name} className="flex items-center gap-2">
                    <Avatar fallback={initials(name)} size="sm" className="size-5! text-[0.5625rem]!" />
                    {name}
                  </div>
                ))}
              </div>
            </PopoverContent>
          </Popover>
        </header>
        <div className="flex max-w-prose flex-col gap-3 leading-relaxed">
          {open.body.map((paragraph) => (
            <p key={paragraph} className="m-0">
              {paragraph}
            </p>
          ))}
        </div>
        <div className="mt-auto flex gap-2">
          <Button size="sm">Reply</Button>
          <Button variant="outline" size="sm">
            Forward
          </Button>
        </div>
      </article>
    </div>
  )
}

/* ── The workspace ── */

const View = { Leads: 'leads', Inbox: 'inbox' } as const
type View = (typeof View)[keyof typeof View]

/** `narrow`: a phone's width, where the sidebar starts folded and floats out over the page. */
/** What the workspace is drawn from: its records, its people, its saved lists and its inbox. */
export const CRM_DATA = { companies: COMPANIES, people: PEOPLE, lists: LISTS, messages: MESSAGES }

export function CrmWorkspace({ narrow = false }: { narrow?: boolean }) {
  const [view, setView] = React.useState<View>(View.Leads)
  const [list, setList] = React.useState<string | null>(null)
  const [companies, setCompanies] = React.useState(COMPANIES)
  const [filters, setFilters] = React.useState<Filter[]>([{ field: 'country', value: ['Finland', 'Sweden'] }])
  const [read, setRead] = React.useState<ReadonlySet<string>>(new Set())
  const unread = MESSAGES.filter((message) => message.unread && !read.has(message.id)).length
  const title = view === View.Inbox ? 'Inbox' : (LISTS.find((saved) => saved.id === list)?.label ?? 'All leads')

  return (
    <div className="h-[42rem] overflow-hidden rounded-[min(var(--td-corner),0.75rem)] ring-1 ring-(--td-text-muted)/25">
      <Shell defaultOpen={!narrow}>
        <Shell.Sidebar>
          <Shell.SidebarHeader>
            <Buildings size={16} />
            Acme CRM
          </Shell.SidebarHeader>
          <Nav aria-label="Main" defaultExpanded={['lists']}>
            <Nav.List>
              <Nav.Item
                value="leads"
                icon={<MagnifyingGlass />}
                active={view === View.Leads && list === null}
                onClick={() => {
                  setView(View.Leads)
                  setList(null)
                  setFilters([])
                }}
              >
                Leads
              </Nav.Item>
              <Nav.Item
                value="inbox"
                icon={<Tray />}
                count={unread || undefined}
                active={view === View.Inbox}
                onClick={() => setView(View.Inbox)}
              >
                Inbox
              </Nav.Item>
              <Nav.Item value="reports" icon={<ChartBar />} disabled>
                Reports
              </Nav.Item>
              <Nav.Section>Workspace</Nav.Section>
              <Nav.Group value="lists">
                <Nav.Trigger icon={<Flag />}>Lists</Nav.Trigger>
                <Nav.List guide="rail">
                  {LISTS.map((saved) => (
                    <Nav.Item
                      key={saved.id}
                      value={saved.id}
                      active={view === View.Leads && list === saved.id}
                      onClick={() => {
                        setView(View.Leads)
                        setList(saved.id)
                        setFilters(saved.filters)
                      }}
                    >
                      {saved.label}
                    </Nav.Item>
                  ))}
                </Nav.List>
              </Nav.Group>
            </Nav.List>
          </Nav>
          <div className="flex items-center gap-2 p-3">
            <Avatar fallback="KI" size="sm" className="size-6! text-[0.625rem]!" />
            <span className="min-w-0 flex-1 truncate">Kim Ito</span>
          </div>
        </Shell.Sidebar>
        <Shell.Viewport>
          <Shell.Page>
            <Shell.Header>
              <strong className="min-w-0 flex-1 truncate">{title}</strong>
              {view === View.Leads && (
                <Menu>
                  <MenuTrigger render={<Button variant="outline" size="sm" />}>Export</MenuTrigger>
                  <MenuContent align="end">
                    <MenuItem hint=".csv">Spreadsheet</MenuItem>
                    <MenuItem hint=".json">Data</MenuItem>
                  </MenuContent>
                </Menu>
              )}
            </Shell.Header>
            {view === View.Leads ? (
              <Leads
                companies={companies}
                setCompanies={setCompanies}
                filters={filters}
                setFilters={(next) => {
                  setFilters(next)
                  // An edited list is no longer the saved one.
                  setList(null)
                }}
              />
            ) : (
              <Inbox read={read} onRead={(id) => setRead((before) => new Set(before).add(id))} />
            )}
          </Shell.Page>
        </Shell.Viewport>
      </Shell>
    </div>
  )
}
