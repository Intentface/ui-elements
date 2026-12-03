// @vitest-environment jsdom
import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  Agenda,
  type AgendaEvent,
  applyFilters,
  DataGrid,
  type DataGridColumn,
  describeFilter,
  emptyFilter,
  type Filter,
  FilterBar,
  type FilterField,
  FilterKind,
  Nav,
  NavTree,
  Shell,
  TabStrip,
} from '@/components/app'
import {
  Badge,
  Button,
  Card,
  CardFooter,
  CardHero,
  CardMedia,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
  ToggleGroup,
  ToggleGroupItem,
} from '@/components/view'
import { getViewComponentCSS } from '@shared/lib/view-theme'

;(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true

const h = React.createElement
let container: HTMLDivElement
let root: Root

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

const render = (node: React.ReactNode) => act(() => root.render(node))
const click = (element: Element | null | undefined) =>
  act(() => {
    element?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  })

interface Account {
  id: string
  name: string
  industry: string
  seats: number
  renewing: boolean
}

const ACCOUNTS: Account[] = [
  { id: 'a', name: 'Northwind', industry: 'Logistics', seats: 240, renewing: true },
  { id: 'b', name: 'Globex', industry: 'Energy', seats: 9, renewing: false },
  { id: 'c', name: 'Initech', industry: 'Software', seats: 48, renewing: true },
]

const FIELDS: FilterField<Account>[] = [
  {
    id: 'industry',
    label: 'Industry',
    kind: FilterKind.Choice,
    options: [
      { value: 'Logistics', label: 'Logistics' },
      { value: 'Energy', label: 'Energy' },
      { value: 'Software', label: 'Software' },
    ],
    value: (row) => row.industry,
  },
  { id: 'name', label: 'Name', kind: FilterKind.Text, value: (row) => row.name },
  { id: 'renewing', label: 'Renewing', kind: FilterKind.Flag, value: (row) => row.renewing },
]

const names = (rows: Account[]) => rows.map((row) => row.name)

describe('filters', () => {
  it('narrows by a choice, by text and by a flag, and inverts with `not`', () => {
    expect(names(applyFilters(ACCOUNTS, [{ field: 'industry', value: ['Energy', 'Software'] }], FIELDS))).toEqual([
      'Globex',
      'Initech',
    ])
    expect(names(applyFilters(ACCOUNTS, [{ field: 'name', value: ' NORTH ' }], FIELDS))).toEqual(['Northwind'])
    expect(names(applyFilters(ACCOUNTS, [{ field: 'renewing', value: true, not: true }], FIELDS))).toEqual(['Globex'])
    expect(
      names(
        applyFilters(
          ACCOUNTS,
          [
            { field: 'renewing', value: true },
            { field: 'industry', value: ['Logistics'], not: true },
          ],
          FIELDS,
        ),
      ),
    ).toEqual(['Initech'])
  })

  it('lets everything through a filter that is not set yet, or names no field', () => {
    const unset = FIELDS.slice(0, 2).map(emptyFilter)
    expect(applyFilters(ACCOUNTS, [...unset, { field: 'gone', value: ['x'] }], FIELDS)).toHaveLength(3)
  })

  it('reads a filter in words', () => {
    expect(describeFilter({ field: 'industry', value: ['Energy'] }, FIELDS[0])).toEqual({ operator: 'is', value: 'Energy' })
    expect(describeFilter({ field: 'industry', value: ['Energy', 'Software'], not: true }, FIELDS[0])).toEqual({
      operator: 'is none of',
      value: 'Energy, Software',
    })
    expect(describeFilter({ field: 'renewing', value: false }, FIELDS[2])).toEqual({ operator: 'is', value: 'No' })
    expect(describeFilter({ field: 'name', value: 'nor', not: true }, FIELDS[1]).operator).toBe('does not contain')
  })
})

describe('FilterBar', () => {
  it('draws a chip per filter; its operator flips and its cross removes it', () => {
    const onChange = vi.fn<(filters: Filter[]) => void>()
    const value: Filter[] = [
      { field: 'industry', value: ['Energy'] },
      { field: 'renewing', value: true },
    ]
    render(h(FilterBar<Account>, { fields: FIELDS, value, onChange }))
    const chips = container.querySelectorAll('.td-filter-chip')
    expect(chips).toHaveLength(2)
    expect(chips[0].getAttribute('aria-label')).toBe('Industry is Energy')

    click(chips[0].querySelector('.td-filter-operator'))
    expect(onChange).toHaveBeenLastCalledWith([{ field: 'industry', value: ['Energy'], not: true }, value[1]])

    click(chips[1].querySelector('.td-filter-remove'))
    expect(onChange).toHaveBeenLastCalledWith([value[0]])
  })
})

const COLUMNS: DataGridColumn<Account>[] = [
  { id: 'name', header: 'Account', value: (row) => row.name },
  { id: 'seats', header: 'Seats', value: (row) => row.seats, align: 'end' },
  { id: 'open', header: '', cell: (row) => h('button', { type: 'button' }, `Open ${row.name}`) },
]

const firstColumn = () => [...container.querySelectorAll('tbody tr td:nth-child(2)')].map((cell) => cell.textContent)

describe('DataGrid', () => {
  it('sorts numbers by size when a header is pressed, then the other way', () => {
    render(h(DataGrid<Account>, { rows: ACCOUNTS, columns: COLUMNS, getRowId: (row) => row.id, selectable: true }))
    expect(firstColumn()).toEqual(['Northwind', 'Globex', 'Initech'])
    const seats = [...container.querySelectorAll('.td-grid-sort')].find((button) => button.textContent === 'Seats')
    click(seats)
    const once = firstColumn()
    click(seats)
    expect([once, firstColumn()]).toContainEqual(['Globex', 'Initech', 'Northwind'])
    expect([once, firstColumn()]).toContainEqual(['Northwind', 'Initech', 'Globex'])
    // A column with no value has nothing to sort by.
    expect(container.querySelectorAll('.td-grid-sort')).toHaveLength(2)
  })

  it('reports the picked rows by id, one at a time and all at once', () => {
    const onSelectionChange = vi.fn<(ids: string[]) => void>()
    function Held() {
      const [picked, setPicked] = React.useState<string[]>(['a'])
      return h(DataGrid<Account>, {
        rows: ACCOUNTS,
        columns: COLUMNS,
        getRowId: (row) => row.id,
        selectable: true,
        selection: picked,
        onSelectionChange: (ids) => {
          onSelectionChange(ids)
          setPicked(ids)
        },
      })
    }
    render(h(Held))
    const all = () => container.querySelector('thead [role="checkbox"]')
    expect(all()?.getAttribute('aria-checked')).toBe('mixed')
    expect(container.querySelectorAll('tbody tr[data-selected]')).toHaveLength(1)

    click(container.querySelectorAll('tbody [role="checkbox"]')[1])
    expect(onSelectionChange).toHaveBeenLastCalledWith(['a', 'b'])

    click(all())
    expect(onSelectionChange).toHaveBeenLastCalledWith(['a', 'b', 'c'])
    expect(all()?.getAttribute('aria-checked')).toBe('true')

    click(all())
    expect(onSelectionChange).toHaveBeenLastCalledWith([])
  })

  it('opens a row on a press, but not when the press was on a control in it', () => {
    const onRowClick = vi.fn<(row: Account) => void>()
    render(
      h(DataGrid<Account>, {
        rows: ACCOUNTS,
        columns: COLUMNS,
        getRowId: (row) => row.id,
        onRowClick,
        activeRowId: 'b',
      }),
    )
    expect(container.querySelector('tr[data-active] td')?.textContent).toBe('Globex')
    click(container.querySelector('tbody tr td'))
    expect(onRowClick).toHaveBeenCalledWith(ACCOUNTS[0])
    click(container.querySelector('tbody tr button'))
    expect(onRowClick).toHaveBeenCalledTimes(1)
  })

  it('says so when there are no rows', () => {
    render(h(DataGrid<Account>, { rows: [], columns: COLUMNS, getRowId: (row) => row.id, empty: 'No accounts match.' }))
    expect(container.querySelector('.td-grid-empty')?.textContent).toBe('No accounts match.')
  })
})

describe('Nav', () => {
  it('draws a tree from data, with the open file marked and folders that close', () => {
    const onValueChange = vi.fn<(id: string) => void>()
    render(
      h(NavTree, {
        'aria-label': 'Files',
        nodes: [
          { id: 'docs', label: 'Docs', children: [{ id: 'a', label: 'A.md' }, { id: 'b', label: 'B.md' }] },
          { id: 'c', label: 'C.md' },
        ],
        value: 'b',
        onValueChange,
        defaultExpanded: ['docs'],
      }),
    )
    expect(container.querySelector('nav')?.getAttribute('aria-label')).toBe('Files')
    expect(container.querySelector('[data-active]')?.textContent).toBe('B.md')
    expect(container.querySelector('[aria-current="page"]')?.textContent).toBe('B.md')
    // The nested list hangs from a rail with branches; the top one from nothing.
    const lists = container.querySelectorAll('[data-nav-list]')
    expect(lists[0].hasAttribute('data-rail')).toBe(false)
    expect(lists[1].hasAttribute('data-branches')).toBe(true)

    click([...container.querySelectorAll('[data-nav-item]')].find((row) => row.textContent === 'C.md'))
    expect(onValueChange).toHaveBeenCalledWith('c')
  })

  it('draws a row with its icon, its label and its count', () => {
    render(h(Nav, { 'aria-label': 'Main' }, h(Nav.List, null, h(Nav.Item, { value: 'inbox', icon: h('svg'), count: 12 }, 'Inbox'))))
    const row = container.querySelector('.td-nav-row')
    expect(row?.querySelector('.td-nav-label')?.textContent).toBe('Inbox')
    expect(row?.querySelector('.td-nav-count')?.textContent).toBe('12')
    expect(row?.querySelector('.td-nav-icon svg')).not.toBeNull()
  })
})

describe('Shell', () => {
  it('collapses and expands from its triggers', () => {
    render(
      h(
        Shell,
        null,
        h(Shell.Sidebar, null, h(Shell.SidebarHeader, null, 'Acme')),
        h(Shell.Viewport, null, h(Shell.Page, null, h(Shell.Header, null, 'Inbox'))),
      ),
    )
    const shell = container.querySelector('.td-shell')
    expect(shell?.getAttribute('data-state')).toBe('expanded')
    click(container.querySelector('.td-shell-sidebar .td-shell-trigger'))
    expect(shell?.getAttribute('data-state')).toBe('collapsed')
    click(container.querySelector('.td-shell-header .td-shell-trigger'))
    expect(shell?.getAttribute('data-state')).toBe('expanded')
  })
})

describe('TabStrip', () => {
  it('shows the open tab, and closing it opens its neighbour', () => {
    render(
      h(
        TabStrip,
        { defaultItems: ['one', 'two'], defaultValue: 'one', selectOnClose: 'adjacent' },
        h(TabStrip.List, {
          'aria-label': 'Documents',
          children: (id: string) => h(TabStrip.Tab, { value: id, closable: true }, id),
        }),
        h(TabStrip.Viewport, { children: (id: string) => `Body of ${id}` }),
      ),
    )
    expect(container.querySelector('.td-tabstrip-viewport')?.textContent).toBe('Body of one')
    click(container.querySelector('[data-tabs-trigger][data-selected] .td-tabstrip-close'))
    expect(container.querySelectorAll('[data-tabs-trigger]')).toHaveLength(1)
    expect(container.querySelector('.td-tabstrip-viewport')?.textContent).toBe('Body of two')
  })
})

const WEEK: AgendaEvent[] = [
  // 2026-03-12 is a Thursday.
  { id: 'late', title: 'Retro', start: '2026-03-12T16:00', end: '2026-03-12T16:30', place: 'Room 2', people: ['Ana Lima'] },
  { id: 'early', title: 'Standup', start: '2026-03-12T09:00', tone: 'accent' },
  { id: 'fri', title: 'Demo', start: '2026-03-13' },
]

describe('Agenda', () => {
  it("draws the picked day's events in order, under the week's days", () => {
    render(h(Agenda, { events: WEEK, defaultDate: '2026-03-12', noun: ['meeting', 'meetings'] }))
    expect(container.querySelector('.td-agenda-title')?.textContent).toBe('Thursday')
    expect(container.querySelector('.td-agenda-sub')?.textContent).toContain('2 meetings')
    const days = [...container.querySelectorAll('.td-agenda-day')]
    expect(days.map((day) => day.querySelector('.td-agenda-daynum')?.textContent)).toEqual(['9', '10', '11', '12', '13'])
    expect(days[3].getAttribute('aria-pressed')).toBe('true')
    expect(container.querySelector('.td-agenda-week > .td-toggle-indicator')).not.toBeNull()
    const rows = [...container.querySelectorAll('.td-agenda-event')]
    expect(rows.map((row) => row.querySelector('.td-agenda-event-title')?.textContent)).toEqual(['Standup', 'Retro'])
    expect(rows[0].getAttribute('data-tone')).toBe('accent')
    expect(rows[1].querySelector('.td-agenda-event-meta')?.textContent).toContain('Room 2')
    expect(rows[1].querySelector('.td-avatar-group')?.getAttribute('aria-label')).toBe('Ana Lima')
  })

  it('steps to another day and another week, and reports a pressed event', () => {
    const onDateChange = vi.fn()
    const onEventPress = vi.fn()
    render(h(Agenda, { events: WEEK, defaultDate: '2026-03-12', onDateChange, onEventPress }))
    click(container.querySelectorAll('.td-agenda-day')[4])
    expect(onDateChange).toHaveBeenLastCalledWith('2026-03-13')
    expect(container.querySelector('.td-agenda-event-meta')?.textContent).toBe('All day')
    click(container.querySelector('button.td-agenda-event'))
    expect(onEventPress).toHaveBeenCalledWith(WEEK[2])
    click(container.querySelector('[aria-label="Next week"]'))
    expect(onDateChange).toHaveBeenLastCalledWith('2026-03-20')
    expect(container.querySelector('.td-agenda-empty')).not.toBeNull()
  })

  it('shows a weekend day by drawing its whole week', () => {
    render(h(Agenda, { events: [], date: '2026-03-14' }))
    expect(container.querySelectorAll('.td-agenda-day')).toHaveLength(7)
  })
})

describe('Card', () => {
  it('takes a picture across its head and a hero tile that reads a day', () => {
    render(
      h(
        Card,
        null,
        h(CardMedia, { ratio: 'banner', children: h('img', { alt: 'Map' }) }),
        h(CardHero, { date: '2026-03-12T14:00' }),
        h(CardFooter, null, h(Button, null, 'Join call')),
      ),
    )
    expect(container.querySelector('.td-card-media')?.getAttribute('data-ratio')).toBe('banner')
    expect(container.querySelector('.td-card-media + .td-card-hero .td-card-hero-value')?.textContent).toBe('12')
    expect(container.querySelector('.td-card-footer .td-btn')?.textContent).toBe('Join call')
  })

  it('takes an icon in its hero tile when it has no day', () => {
    render(h(Card, null, h(CardHero, null, h('svg', { 'data-icon': '' }))))
    expect(container.querySelector('.td-card-hero > svg')).not.toBeNull()
  })
})

describe('ToggleGroup', () => {
  it('slides one face under the pick when one of several is picked', () => {
    const group = (value: string) =>
      h(ToggleGroup, {
        type: 'single',
        value,
        children: [
          h(ToggleGroupItem, { key: 'a', value: 'a', children: 'A' }),
          h(ToggleGroupItem, { key: 'b', value: 'b', children: 'B' }),
        ],
      })
    render(group('a'))
    const indicator = container.querySelector<HTMLElement>('.td-toggle-group[data-slide] > .td-toggle-indicator')
    expect(indicator?.hidden).toBe(false)
    expect(indicator?.style.getPropertyValue('--td-tab-width')).toBe('0px')
    render(group(''))
    return Promise.resolve().then(() => expect(indicator?.hidden).toBe(true))
  })

  it('has no sliding face where several may be picked', () => {
    render(h(ToggleGroup, { type: 'multiple', value: ['a'], children: h(ToggleGroupItem, { value: 'a', children: 'A' }) }))
    expect(container.querySelector('.td-toggle-indicator')).toBeNull()
  })
})

describe('the ink of a label', () => {
  it('gives the words of a button one box of their own, and leaves its icon alone', () => {
    const count = 3
    render(h(Button, null, h('svg', { 'data-icon': '' }), count, ' selected'))
    const button = container.querySelector('.td-btn')
    expect(button?.querySelectorAll('.td-ink')).toHaveLength(1)
    expect(button?.querySelector('.td-ink')?.textContent).toBe('3 selected')
    expect(button?.querySelector(':scope > svg')).not.toBeNull()
  })

  it('does the same for a badge', () => {
    render(h(Badge, null, 'New'))
    expect(container.querySelector('.td-badge > .td-ink')?.textContent).toBe('New')
  })

  it('trims the box to the capitals and the baseline, and clips a long label sideways only', () => {
    const css = getViewComponentCSS()
    expect(css).toMatch(/\.td-ink \{ text-box: trim-both cap alphabetic; \}/)
    expect(css).toMatch(/\.td-chip-text \{[^}]*overflow-x: clip; overflow-y: visible;[^}]*text-box: trim-both cap alphabetic;/)
  })
})

describe('floating surfaces', () => {
  it('open in a host that mirrors the theme scope they were opened from', async () => {
    render(
      h(
        'div',
        { 'data-td-scope': 'x', 'data-dark': 'true', style: { '--td-bg': 'rgb(1, 2, 3)' } as React.CSSProperties },
        h(Menu, { defaultOpen: true }, h(MenuTrigger, { render: h(Button) }, 'Actions'), h(MenuContent, null, h(MenuItem, null, 'Rename'))),
      ),
    )
    await act(async () => {})
    const host = document.querySelector('[data-td-portal]')
    expect(host?.parentElement).toBe(document.body)
    expect(host?.getAttribute('data-dark')).toBe('true')
    expect((host as HTMLElement).style.getPropertyValue('--td-bg')).toBe('rgb(1, 2, 3)')
    expect(host?.querySelector('.td-menu')?.textContent).toBe('Rename')

    act(() => root.unmount())
    expect(document.querySelector('[data-td-portal]')).toBeNull()
    root = createRoot(container)
  })
})

describe('the app CSS', () => {
  const css = getViewComponentCSS()
  const app = css.slice(css.indexOf('── Floating surfaces ──'), css.indexOf('── Accordion ──'))

  it('styles every part the components draw', () => {
    for (const name of ['td-float', 'td-menu-item', 'td-combobox', 'td-shell-sidebar', 'td-nav-row', 'td-tabstrip-tab', 'td-grid', 'td-filter-chip', 'td-agenda-event']) {
      expect(app, name).toContain(`.${name}`)
    }
  })

  it('takes every colour from a token', () => {
    // A hex colour may only be a token's fallback: var(--td-x, #hex).
    expect(app.match(/(?<!var\(--td-[a-z-]+, )#[0-9a-f]{3,8}\b/gi) ?? []).toEqual([])
    expect(app).not.toMatch(/:\s*(white|black)\b/)
  })

  it('spaces by the theme unit, never a rem literal', () => {
    const rules = app.replaceAll('var(--td-space, 0.25rem)', 'SPACE')
    const literal = rules.match(/(?:padding|gap|margin)(?:-[a-z]+)?:\s*[^;]*\d(?:rem|px)[^;]*;/g) ?? []
    // Fixed where it is a size and not spacing: a scroller's bleed for a
    // ring, half an icon (where a rail hangs), a close button's own width.
    const sizes = ['3px', '0.4375rem', '1.25rem']
    expect(literal.filter((rule) => !sizes.some((size) => rule.includes(size)))).toEqual([])
  })
})
